//go:build windows

package main

import (
	"context"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"time"
	"unicode/utf16"
	"unsafe"

	"github.com/UserExistsError/conpty"
	webview2 "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

//go:embed web/dist/index.html
var indexHTML string

const appName = "NothingTerminal"

// ---------------------------------------------------------------- sessions

type session struct {
	id    int
	pty   *conpty.ConPty
	input chan string
	mu    sync.Mutex
	buf   []byte
	done  bool
}

type app struct {
	w        webview2.WebView
	mu       sync.Mutex
	sessions map[int]*session
	nextID   int
}

type shellInfo struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Cmd  string `json:"cmd"`
}

func findExe(names ...string) string {
	for _, n := range names {
		if filepath.IsAbs(n) {
			if _, err := os.Stat(n); err == nil {
				return n
			}
			continue
		}
		if p, err := exec.LookPath(n); err == nil {
			return p
		}
	}
	return ""
}

func detectShells() []shellInfo {
	var out []shellInfo
	pf := os.Getenv("ProgramFiles")
	sys := os.Getenv("SystemRoot")
	if p := findExe("pwsh.exe", filepath.Join(pf, "PowerShell", "7", "pwsh.exe")); p != "" {
		out = append(out, shellInfo{"pwsh", "PowerShell 7", `"` + p + `" -NoLogo`})
	}
	if p := findExe("powershell.exe", filepath.Join(sys, "System32", "WindowsPowerShell", "v1.0", "powershell.exe")); p != "" {
		out = append(out, shellInfo{"powershell", "Windows PowerShell", `"` + p + `" -NoLogo`})
	}
	if p := findExe("cmd.exe", filepath.Join(sys, "System32", "cmd.exe")); p != "" {
		out = append(out, shellInfo{"cmd", "Command Prompt", `"` + p + `"`})
	}
	if p := findExe(filepath.Join(pf, "Git", "bin", "bash.exe")); p != "" {
		out = append(out, shellInfo{"gitbash", "Git Bash", `"` + p + `" --login -i`})
	}
	if p := findExe(filepath.Join(sys, "System32", "wsl.exe")); p != "" {
		out = append(out, shellInfo{"wsl", "WSL", `"` + p + `" ~`})
	}
	return out
}

func (a *app) shellCmd(id string) (string, string, string) {
	shells := detectShells()
	for _, s := range shells {
		if s.ID == id {
			return s.Cmd, s.Name, s.ID
		}
	}
	if len(shells) > 0 {
		return shells[0].Cmd, shells[0].Name, shells[0].ID
	}
	return "cmd.exe", "Command Prompt", "cmd"
}

// psInit builds the PSReadLine setup that powers autocompletion in PowerShell.
//   mode: "off" | "inline" (ghost text) | "list" (drop-down list)
//   tabMenu: Tab opens a selectable menu of completions instead of cycling
// Every step is guarded, so older PSReadLine versions (e.g. 2.0 in Windows
// PowerShell 5.1) simply get whatever they support.
func psInit(mode string, tabMenu bool) string {
	var b strings.Builder
	b.WriteString("Import-Module PSReadLine -ErrorAction SilentlyContinue;")
	b.WriteString("$__m = Get-Module PSReadLine;")
	b.WriteString("if ($__m) {")
	if tabMenu {
		b.WriteString("try { Set-PSReadLineKeyHandler -Chord Tab -Function MenuComplete } catch {};")
		b.WriteString("try { Set-PSReadLineKeyHandler -Chord Ctrl+Spacebar -Function MenuComplete } catch {};")
	}
	if mode == "off" {
		b.WriteString("if ($__m.Version -ge [version]'2.1.0') { try { Set-PSReadLineOption -PredictionSource None } catch {} };")
	} else {
		view := "InlineView"
		if mode == "list" {
			view = "ListView"
		}
		b.WriteString("if ($__m.Version -ge [version]'2.1.0') {")
		b.WriteString("try { Set-PSReadLineOption -PredictionSource History } catch {};")
		b.WriteString("try { Set-PSReadLineOption -PredictionSource HistoryAndPlugin } catch {};")
		b.WriteString("try { Set-PSReadLineOption -PredictionViewStyle " + view + " } catch {};")
		b.WriteString("try { Set-PSReadLineOption -Colors @{ InlinePrediction = \"$([char]27)[38;5;245m\"; ListPrediction = \"$([char]27)[38;2;215;25;33m\" } } catch {};")
		b.WriteString("try { Set-PSReadLineKeyHandler -Chord Ctrl+f -Function ForwardWord } catch {};")
		b.WriteString("}")
	}
	b.WriteString("};Remove-Variable __m -ErrorAction SilentlyContinue")
	return b.String()
}

func encodePS(script string) string {
	u := utf16.Encode([]rune(script))
	buf := make([]byte, len(u)*2)
	for i, c := range u {
		buf[2*i] = byte(c)
		buf[2*i+1] = byte(c >> 8)
	}
	return base64.StdEncoding.EncodeToString(buf)
}

func clamp(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

var envPct = regexp.MustCompile(`%[A-Za-z0-9_()]+%`)

// resolveDir expands ~ and %VARS% in a start directory; falls back to home.
func resolveDir(dir string) string {
	home, _ := os.UserHomeDir()
	dir = strings.TrimSpace(strings.Trim(dir, `"`))
	if dir == "" {
		return home
	}
	if dir == "~" || strings.HasPrefix(dir, `~\`) || strings.HasPrefix(dir, "~/") {
		dir = home + dir[1:]
	}
	dir = envPct.ReplaceAllStringFunc(dir, func(m string) string {
		if v := os.Getenv(m[1 : len(m)-1]); v != "" {
			return v
		}
		return m
	})
	if st, err := os.Stat(dir); err == nil && st.IsDir() {
		return dir
	}
	return home
}

func (a *app) spawn(shellID string, cols, rows int, acMode string, tabMenu bool, cwd string) (map[string]interface{}, error) {
	cmd, name, id := a.shellCmd(shellID)
	if (id == "pwsh" || id == "powershell") && (acMode != "off" || tabMenu) {
		cmd += " -NoExit -EncodedCommand " + encodePS(psInit(acMode, tabMenu))
	}
	home := resolveDir(cwd)
	env := append(os.Environ(), "TERM_PROGRAM=NothingTerminal", "COLORTERM=truecolor")
	p, err := conpty.Start(cmd,
		conpty.ConPtyDimensions(clamp(cols, 2, 1000), clamp(rows, 2, 1000)),
		conpty.ConPtyWorkDir(home),
		conpty.ConPtyEnv(env))
	if err != nil {
		return nil, err
	}
	a.mu.Lock()
	a.nextID++
	s := &session{id: a.nextID, pty: p, input: make(chan string, 256)}
	a.sessions[s.id] = s
	a.mu.Unlock()

	// writer
	go func() {
		for data := range s.input {
			if _, err := p.Write([]byte(data)); err != nil {
				return
			}
		}
	}()
	// reader
	go func() {
		b := make([]byte, 32*1024)
		for {
			n, err := p.Read(b)
			if n > 0 {
				s.mu.Lock()
				s.buf = append(s.buf, b[:n]...)
				s.mu.Unlock()
			}
			if err != nil {
				return
			}
		}
	}()
	// exit watcher
	go func() {
		code, _ := p.Wait(context.Background())
		time.Sleep(60 * time.Millisecond) // let the last output flush
		s.mu.Lock()
		s.done = true
		s.mu.Unlock()
		a.flushOne(s)
		a.w.Dispatch(func() {
			a.w.Eval("window.nt && nt.exit(" + itoa(s.id) + "," + itoa(int(code)) + ")")
		})
		a.remove(s.id)
	}()
	return map[string]interface{}{"id": s.id, "name": name}, nil
}

func itoa(i int) string {
	b, _ := json.Marshal(i)
	return string(b)
}

func (a *app) get(id int) *session {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.sessions[id]
}

func (a *app) remove(id int) {
	a.mu.Lock()
	s := a.sessions[id]
	delete(a.sessions, id)
	a.mu.Unlock()
	if s != nil {
		go s.pty.Close() // ClosePseudoConsole can block briefly; keep the UI thread free
	}
}

func (a *app) flushOne(s *session) {
	s.mu.Lock()
	if len(s.buf) == 0 {
		s.mu.Unlock()
		return
	}
	data := s.buf
	s.buf = nil
	s.mu.Unlock()
	enc := base64.StdEncoding.EncodeToString(data)
	id := itoa(s.id)
	a.w.Dispatch(func() {
		a.w.Eval("window.nt && nt.out(" + id + ",\"" + enc + "\")")
	})
}

func (a *app) flushLoop() {
	t := time.NewTicker(8 * time.Millisecond)
	for range t.C {
		a.mu.Lock()
		list := make([]*session, 0, len(a.sessions))
		for _, s := range a.sessions {
			list = append(list, s)
		}
		a.mu.Unlock()
		for _, s := range list {
			a.flushOne(s)
		}
	}
}

// ---------------------------------------------------------------- config

func configPath() string {
	dir, err := os.UserConfigDir()
	if err != nil {
		dir = "."
	}
	dir = filepath.Join(dir, appName)
	os.MkdirAll(dir, 0o755)
	return filepath.Join(dir, "config.json")
}

// ---------------------------------------------------------------- clipboard

var (
	user32           = windows.NewLazySystemDLL("user32.dll")
	kernel32         = windows.NewLazySystemDLL("kernel32.dll")
	dwmapi           = windows.NewLazySystemDLL("dwmapi.dll")
	pOpenClipboard   = user32.NewProc("OpenClipboard")
	pCloseClipboard  = user32.NewProc("CloseClipboard")
	pEmptyClipboard  = user32.NewProc("EmptyClipboard")
	pGetClipData     = user32.NewProc("GetClipboardData")
	pSetClipData     = user32.NewProc("SetClipboardData")
	pGlobalAlloc     = kernel32.NewProc("GlobalAlloc")
	pGlobalLock      = kernel32.NewProc("GlobalLock")
	pGlobalUnlock    = kernel32.NewProc("GlobalUnlock")
	pDwmSetAttr      = dwmapi.NewProc("DwmSetWindowAttribute")
	pSetWindowPos    = user32.NewProc("SetWindowPos")
	pShellExecute    = windows.NewLazySystemDLL("shell32.dll").NewProc("ShellExecuteW")
	pGetDpiForWindow = user32.NewProc("GetDpiForWindow")
	pGetWindowRect   = user32.NewProc("GetWindowRect")
)

type rect struct{ L, T, R, B int32 }

// resizeCentered grows the window to w×h physical pixels around its current centre.
func resizeCentered(hwnd uintptr, w, h int) {
	var r rect
	if ok, _, _ := pGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&r))); ok == 0 {
		return
	}
	cx, cy := int(r.L+r.R)/2, int(r.T+r.B)/2
	x, y := cx-w/2, cy-h/2
	if y < 0 {
		y = 0
	}
	pSetWindowPos.Call(hwnd, 0, uintptr(x), uintptr(y), uintptr(w), uintptr(h), 0x0004|0x0010) // NOZORDER|NOACTIVATE
}

const cfUnicodeText = 13

func openClip() bool {
	for i := 0; i < 10; i++ {
		if r, _, _ := pOpenClipboard.Call(0); r != 0 {
			return true
		}
		time.Sleep(15 * time.Millisecond)
	}
	return false
}

func clipGet() string {
	if !openClip() {
		return ""
	}
	defer pCloseClipboard.Call()
	h, _, _ := pGetClipData.Call(cfUnicodeText)
	if h == 0 {
		return ""
	}
	p, _, _ := pGlobalLock.Call(h)
	if p == 0 {
		return ""
	}
	defer pGlobalUnlock.Call(h)
	return windows.UTF16PtrToString((*uint16)(unsafe.Pointer(p)))
}

func clipSet(s string) error {
	u, err := windows.UTF16FromString(s)
	if err != nil {
		return err
	}
	if !openClip() {
		return errors.New("clipboard busy")
	}
	defer pCloseClipboard.Call()
	pEmptyClipboard.Call()
	size := uintptr(len(u) * 2)
	h, _, _ := pGlobalAlloc.Call(0x0002, size) // GMEM_MOVEABLE
	if h == 0 {
		return errors.New("alloc failed")
	}
	p, _, _ := pGlobalLock.Call(h)
	copy(unsafe.Slice((*uint16)(unsafe.Pointer(p)), len(u)), u)
	pGlobalUnlock.Call(h)
	pSetClipData.Call(cfUnicodeText, h)
	return nil
}

// ---------------------------------------------------------------- window chrome

// styleWindow paints the native Win11 title bar to match the app theme.
// COLORREF values are 0x00BBGGRR.
func styleWindow(hwnd uintptr, light bool) {
	if pDwmSetAttr.Find() != nil {
		return
	}
	set := func(attr uint32, val uint32) {
		pDwmSetAttr.Call(hwnd, uintptr(attr), uintptr(unsafe.Pointer(&val)), 4)
	}
	if light {
		set(20, 0)          // DWMWA_USE_IMMERSIVE_DARK_MODE off
		set(35, 0x00FFFFFF) // caption  #ffffff
		set(36, 0x00000000) // text     #000000
		set(34, 0x00E6E6E6) // border   #e6e6e6
	} else {
		set(20, 1)
		set(35, 0x00000000) // caption  #000000
		set(36, 0x00F0F0F0) // text     #f0f0f0
		set(34, 0x00262626) // border   #262626
	}
	set(33, 2) // DWMWA_WINDOW_CORNER_PREFERENCE -> round
}

func dpiScale(hwnd uintptr) float64 {
	if pGetDpiForWindow.Find() != nil {
		return 1
	}
	d, _, _ := pGetDpiForWindow.Call(hwnd)
	if d == 0 {
		return 1
	}
	return float64(d) / 96
}

func openURL(u string) {
	if !(strings.HasPrefix(u, "http://") || strings.HasPrefix(u, "https://")) {
		return
	}
	verb, _ := syscall.UTF16PtrFromString("open")
	file, _ := syscall.UTF16PtrFromString(u)
	pShellExecute.Call(0, uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(file)), 0, 0, 1)
}

// ---------------------------------------------------------------- main

func main() {
	if !conpty.IsConPtyAvailable() {
		windows.MessageBox(0, windows.StringToUTF16Ptr("ConPTY is not available on this system (Windows 10 1809+ required)."),
			windows.StringToUTF16Ptr("Nothing Terminal"), 0x10)
		return
	}
	startCfg := readStartupConfig()
	// pure black while WebView2 boots — no white flash; fully transparent when a
	// Mica/Acrylic material is chosen so the Windows backdrop shows through.
	if isGlass(startCfg.Material) {
		os.Setenv("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "00000000")
	} else {
		os.Setenv("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "FF000000")
	}

	dataDir, _ := os.UserCacheDir()
	dataDir = filepath.Join(dataDir, appName, "WebView2")

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		Debug:     false,
		AutoFocus: true,
		DataPath:  dataDir,
		WindowOptions: webview2.WindowOptions{
			Title:  "Terminal",
			Width:  1120,
			Height: 700,
			IconId: 2, // rsrc: manifest=1, icon group=2
			Center: true,
		},
	})
	if w == nil {
		windows.MessageBox(0, windows.StringToUTF16Ptr("Could not start the Microsoft Edge WebView2 runtime.\nInstall it from https://go.microsoft.com/fwlink/p/?LinkId=2124703"),
			windows.StringToUTF16Ptr("Nothing Terminal"), 0x10)
		return
	}
	defer w.Destroy()

	hwnd := uintptr(w.Window())
	styleWindow(hwnd, false)
	frameless := !startCfg.NativeTitleBar
	if frameless {
		makeFrameless(hwnd)
	}
	glassAtStart := isGlass(startCfg.Material)
	if glassAtStart {
		setMaterial(hwnd, startCfg.Material, frameless)
	}
	sc := dpiScale(hwnd)
	w.SetSize(int(560*sc), int(340*sc), webview2.HintMin)
	if sc > 1.01 {
		resizeCentered(hwnd, int(1120*sc), int(700*sc))
	}

	a := &app{w: w, sessions: map[int]*session{}}

	w.Bind("nt_shells", func() []shellInfo { return detectShells() })
	w.Bind("nt_spawn", func(shell string, cols, rows int, acMode string, tabMenu bool, cwd string) (map[string]interface{}, error) {
		return a.spawn(shell, cols, rows, acMode, tabMenu, cwd)
	})
	w.Bind("nt_write", func(id int, data string) {
		if s := a.get(id); s != nil {
			select {
			case s.input <- data:
			default:
				go func() { s.input <- data }()
			}
		}
	})
	w.Bind("nt_resize", func(id, cols, rows int) {
		if s := a.get(id); s != nil {
			s.pty.Resize(clamp(cols, 2, 1000), clamp(rows, 2, 1000))
		}
	})
	w.Bind("nt_kill", func(id int) { a.remove(id) })
	w.Bind("nt_clip_get", func() string { return clipGet() })
	w.Bind("nt_clip_set", func(s string) error { return clipSet(s) })
	w.Bind("nt_open", func(u string) { openURL(u) })
	w.Bind("nt_title", func(t string) { w.SetTitle(t) })
	w.Bind("nt_chrome", func(light bool) { styleWindow(hwnd, light) })
	w.Bind("nt_quit", func() { w.Terminate() })
	w.Bind("nt_frameless", func() bool { return frameless })
	w.Bind("nt_glass", func() bool { return glassAtStart })
	w.Bind("nt_material", func(m string) {
		if glassAtStart {
			setMaterial(hwnd, m, frameless)
		}
	})
	w.Bind("nt_win", func(action string) bool { return windowAction(hwnd, action) })
	// DotBar integration: report DotBar's current theme so "Match DotBar" can follow it
	w.Bind("nt_dotbar", func() string {
		dir, err := os.UserConfigDir()
		if err != nil {
			return ""
		}
		b, err := os.ReadFile(filepath.Join(dir, "DotBar", "settings.json"))
		if err != nil {
			return ""
		}
		var all map[string]interface{}
		if json.Unmarshal(b, &all) != nil {
			return ""
		}
		out := map[string]interface{}{}
		for _, k := range []string{"ThemePreset", "Theme", "AccentColor", "UseWindowsAccent"} {
			if v, ok := all[k]; ok {
				out[k] = v
			}
		}
		r, _ := json.Marshal(out)
		return string(r)
	})
	w.Bind("nt_config_load", func() string {
		b, err := os.ReadFile(configPath())
		if err != nil {
			return ""
		}
		return string(b)
	})
	w.Bind("nt_config_save", func(s string) error {
		return os.WriteFile(configPath(), []byte(s), 0o644)
	})

	go a.flushLoop()

	w.SetHtml(indexHTML)
	w.Run()

	a.mu.Lock()
	for _, s := range a.sessions {
		s.pty.Close()
	}
	a.mu.Unlock()
}
