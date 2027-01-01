//go:build windows

package main

import (
	"encoding/json"
	"os"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Frameless window: the native title bar is removed by answering
// WM_NCCALCSIZE with "the whole window is client area". The window keeps
// WS_THICKFRAME/WS_CAPTION, so Windows 11 still gives it rounded corners,
// a shadow, Snap and Aero-shake. Dragging/resizing is started from the web UI.

var (
	pSetWindowLongPtr   = user32.NewProc("SetWindowLongPtrW")
	pCallWindowProc     = user32.NewProc("CallWindowProcW")
	pIsZoomed           = user32.NewProc("IsZoomed")
	pShowWindow         = user32.NewProc("ShowWindow")
	pPostMessage        = user32.NewProc("PostMessageW")
	pReleaseCapture     = user32.NewProc("ReleaseCapture")
	pGetSysMetricsDpi   = user32.NewProc("GetSystemMetricsForDpi")
	pDwmExtendFrame     = dwmapi.NewProc("DwmExtendFrameIntoClientArea")
	origWndProc         uintptr
	framelessHwnd       uintptr
)

const (
	wmNCCalcSize     = 0x0083
	wmNCActivate     = 0x0086
	wmNCLButtonDown  = 0x00A1
	wmClose          = 0x0010
	wmSysCommand     = 0x0112
	scMinimize       = 0xF020
	scMaximize       = 0xF030
	scRestore        = 0xF120
	gwlpWndProc      = ^uintptr(3) // -4
	swpFrameChanged  = 0x0020
	swpNoMove        = 0x0002
	swpNoSize        = 0x0001
	swpNoZOrder      = 0x0004
	swpNoActivate    = 0x0010
	htCaption        = 2
)

var hitCodes = map[string]uintptr{
	"left": 10, "right": 11, "top": 12, "topleft": 13, "topright": 14,
	"bottom": 15, "bottomleft": 16, "bottomright": 17,
}

type nccalcsizeParams struct {
	rgrc  [3]rect
	lppos uintptr
}

func isZoomed(hwnd uintptr) bool { r, _, _ := pIsZoomed.Call(hwnd); return r != 0 }

func sysMetric(idx int, dpi uintptr) int32 {
	if pGetSysMetricsDpi.Find() != nil {
		return 8
	}
	r, _, _ := pGetSysMetricsDpi.Call(uintptr(idx), dpi)
	return int32(r)
}

func framelessProc(hwnd, msg, wp, lp uintptr) uintptr {
	switch msg {
	case wmNCCalcSize:
		if wp != 0 {
			if isZoomed(hwnd) {
				// a maximised window overhangs the screen by its frame; pull it back in
				dpi := uintptr(96)
				if pGetDpiForWindow.Find() == nil {
					if d, _, _ := pGetDpiForWindow.Call(hwnd); d != 0 {
						dpi = d
					}
				}
				pad := sysMetric(92, dpi) // SM_CXPADDEDBORDER
				fx := sysMetric(32, dpi) + pad
				fy := sysMetric(33, dpi) + pad
				p := (*nccalcsizeParams)(unsafe.Pointer(lp))
				p.rgrc[0].L += fx
				p.rgrc[0].T += fy
				p.rgrc[0].R -= fx
				p.rgrc[0].B -= fy
			}
			return 0
		}
	case wmNCActivate:
		// stop Windows repainting a caption we don't have
		r, _, _ := pCallWindowProc.Call(origWndProc, hwnd, msg, wp, ^uintptr(0))
		return r
	}
	r, _, _ := pCallWindowProc.Call(origWndProc, hwnd, msg, wp, lp)
	return r
}

func makeFrameless(hwnd uintptr) {
	framelessHwnd = hwnd
	if pDwmExtendFrame.Find() == nil {
		m := [4]int32{1, 1, 1, 1} // keeps the DWM shadow
		pDwmExtendFrame.Call(hwnd, uintptr(unsafe.Pointer(&m)))
	}
	cb := windows.NewCallback(framelessProc)
	origWndProc, _, _ = pSetWindowLongPtr.Call(hwnd, gwlpWndProc, cb)
	pSetWindowPos.Call(hwnd, 0, 0, 0, 0, 0, swpFrameChanged|swpNoMove|swpNoSize|swpNoZOrder|swpNoActivate)
}

// windowAction is called from the web UI.
func windowAction(hwnd uintptr, action string) bool {
	switch action {
	case "drag":
		pReleaseCapture.Call()
		pPostMessage.Call(hwnd, wmNCLButtonDown, htCaption, 0)
	case "min":
		pPostMessage.Call(hwnd, wmSysCommand, scMinimize, 0)
	case "max":
		if isZoomed(hwnd) {
			pPostMessage.Call(hwnd, wmSysCommand, scRestore, 0)
		} else {
			pPostMessage.Call(hwnd, wmSysCommand, scMaximize, 0)
		}
	case "close":
		pPostMessage.Call(hwnd, wmClose, 0, 0)
	default:
		if len(action) > 7 && action[:7] == "resize-" {
			if ht, ok := hitCodes[action[7:]]; ok && !isZoomed(hwnd) {
				pReleaseCapture.Call()
				pPostMessage.Call(hwnd, wmNCLButtonDown, ht, 0)
			}
		}
	}
	return isZoomed(hwnd)
}

type startupConfig struct {
	NativeTitleBar bool   `json:"nativeTitleBar"`
	Material       string `json:"material"`
}

// readStartupConfig reads the few settings needed before the window is built.
func readStartupConfig() startupConfig {
	var c startupConfig
	if b, err := os.ReadFile(configPath()); err == nil {
		json.Unmarshal(b, &c)
	}
	return c
}

func isGlass(m string) bool { return m == "mica" || m == "acrylic" || m == "tabbed" }

// setMaterial switches the Windows 11 backdrop (Mica / Acrylic) behind a
// transparent WebView. Only has a visible effect when the WebView was created
// transparent, i.e. the app started with a glass material selected.
func setMaterial(hwnd uintptr, m string, frameless bool) {
	backdrop := uint32(1) // none
	switch m {
	case "mica":
		backdrop = 2
	case "acrylic":
		backdrop = 3
	case "tabbed":
		backdrop = 4
	}
	if pDwmSetAttr.Find() == nil {
		pDwmSetAttr.Call(hwnd, 38, uintptr(unsafe.Pointer(&backdrop)), 4) // DWMWA_SYSTEMBACKDROP_TYPE
	}
	if pDwmExtendFrame.Find() == nil {
		mg := [4]int32{0, 0, 0, 0}
		if isGlass(m) {
			mg = [4]int32{-1, -1, -1, -1}
		} else if frameless {
			mg = [4]int32{1, 1, 1, 1}
		}
		pDwmExtendFrame.Call(hwnd, uintptr(unsafe.Pointer(&mg)))
	}
}
