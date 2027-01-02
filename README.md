# Nothing Terminal 1.0

A minimal, Nothing OS-style terminal for Windows 11. It runs your real shells in a dot-matrix window with tabs, 31 colour themes, PowerShell suggestions and smooth animations.

![Nothing dark](docs/01-nothing-dark.webp)

## Download

- **Nothing-Terminal-1.0-x64.exe** (3.8 MB): Nothing Terminal 1.0 for most PCs, with an Intel or AMD chip. Nothing to install, just run it.
- **Nothing-Terminal-1.0-arm64.exe** (3.6 MB): Nothing Terminal 1.0 for PCs with an ARM chip, such as Snapdragon. Nothing to install, just run it.

Get it from [Releases](https://github.com/Mon4rch-os/Nothing-Terminal/releases/latest). It isn't code-signed, so Windows may warn the first time.

## New in 1.0

- **All 25 colour themes from DotBar**, with the same colours: Nothing, Nothing dark, Sakura, Sakura glass, Sakura night, Midnight, Forest, Ocean, Sunset, Lavender, Mono, Mono dark, Gold, Mint, Cherry, Misty forest, Graphite, Paper, Nord, Dracula, Solarized, Matcha, Coral, Neon and Rose gold.
- **Match DotBar**: the terminal follows the theme DotBar is using and switches a few seconds after it does.
- **Theme accent**: every theme brings its own accent colour, or pick any colour you like.
- **Command palette** (`Ctrl+Shift+P`): find and run every action and setting by typing.
- **Zen mode** (`Ctrl+Shift+Z`): only the prompt. The bar slides in when you reach the top edge.
- **Eight presets**: Nothing, Void, Glyph, Paper, Midnight, Retro, DotBar and Glass.

## What it does

- **Real shells**: PowerShell 7, Windows PowerShell, Command Prompt, Git Bash and WSL, whichever are installed.
- **Suggestions in PowerShell**: grey text or a list from your history, and a menu on `Tab`. Windows PowerShell 5.1 needs a newer PSReadLine for the suggestions: `Install-Module PSReadLine -Force`.
- **Quiet by default**: there is no Windows title bar, the buttons appear when you point at the bar, and a single tab hides itself.
- **Tabs**: drag to reorder them, see a dot when one has new output, and restore them on launch if you want.
- **Almost 100 settings**, with search, export and import: fonts, colours, background pattern, roundness, tab styles, bar position, Mica and Acrylic, text glow, scanlines, bell and more.
- **Animations everywhere**, with a speed slider, three feels and an off switch. Auto follows the Windows animation setting.

## Shortcuts

| Keys | What they do |
| --- | --- |
| `Ctrl+Shift+P` | Command palette |
| `Ctrl+Shift+T` / `Ctrl+Shift+W` | New tab / close tab |
| `Ctrl+Tab`, `Alt+1` to `Alt+9` | Switch tabs |
| `Ctrl+Shift+Z` | Zen mode |
| `Ctrl+Shift+L` | Light / dark |
| `Ctrl+,` | Settings |
| `Ctrl+C` / `Ctrl+V` | Copy the selection / paste |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Text size |

## Install

Nothing to install: run `Nothing Terminal.exe`, or the ARM64 one on a Snapdragon PC. It needs Windows 11 and the WebView2 runtime, which Windows 11 already has. Settings are saved in `%APPDATA%\NothingTerminal\config.json`.

## Build

You need Go 1.24 and Node 18 or newer. In PowerShell, from the source folder:

    cd web; npm install; node build.js; cd ..
    go install github.com/akavel/rsrc@latest
    rsrc -arch amd64 -manifest app.manifest -ico app.ico -o rsrc_windows_amd64.syso
    go build -trimpath -ldflags "-s -w -H windowsgui" -o "Nothing Terminal.exe" .

It is written in Go, with ConPTY for the shells and xterm.js in WebView2 for the window. The fonts are Doto and JetBrains Mono, both under the SIL Open Font License.

## Pictures

![Light](docs/02-light.webp)

![Themes](docs/03-themes.webp)

![Presets](docs/04-presets.webp)

![Command palette](docs/05-command-palette.webp)

![Sakura](docs/06-sakura.webp)

![Dracula](docs/07-dracula.webp)

![Misty forest](docs/08-misty-forest.webp)

![Glyph](docs/09-glyph.webp)

![Retro](docs/10-retro.webp)

![Zen mode](docs/11-zen-mode.webp)

## Licence

MIT, see `LICENSE`.

## The family

[Wothing OS](https://github.com/Mon4rch-os/Wothing-OS) · [Nothing Browser](https://github.com/Mon4rch-os/Nothing-Browser) · [Something Browser](https://github.com/Mon4rch-os/Something-Browser) · [Hearth](https://github.com/Mon4rch-os/Hearth) · [Nothing Explorer](https://github.com/Mon4rch-os/Nothing-Explorer) · [Nothing Text](https://github.com/Mon4rch-os/Nothing-Text) · [DotBar](https://github.com/Mon4rch-os/Dot-Bar)

Website: https://mon4rch-os.github.io/

This is an independent fan project. It is not affiliated with Nothing Technology or Microsoft.
