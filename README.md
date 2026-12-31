# JimboOS — Native macOS Balatro Mod Manager & Launcher

By **[@05digit](https://www.05dig.it)**

A standalone, open-source macOS desktop mod manager and launcher for **Balatro**, designed to eliminate macOS-specific Lovely injection and Gatekeeper headaches behind a tactile Balatro HUD interface.

![JimboOS Balatro Mod Manager](docs/screenshot.png)

---

## Download & Install (macOS)

Grab the latest build from **[GitHub Releases](https://github.com/05digit/jimbo-os/releases/latest)**:

| Mac Architecture | Download File |
| :--- | :--- |
| **Apple Silicon (`M1` / `M2` / `M3` / `M4+`)** | [`JimboOS-1.1.0-arm64.dmg`](https://github.com/05digit/jimbo-os/releases/download/v1.1.0/JimboOS-1.1.0-arm64.dmg) (or [`-arm64.zip`](https://github.com/05digit/jimbo-os/releases/download/v1.1.0/JimboOS-1.1.0-arm64.zip)) |
| **Intel (`x86_64`)** | [`JimboOS-1.1.0-x64.dmg`](https://github.com/05digit/jimbo-os/releases/download/v1.1.0/JimboOS-1.1.0-x64.dmg) (or [`-x64.zip`](https://github.com/05digit/jimbo-os/releases/download/v1.1.0/JimboOS-1.1.0-x64.zip)) |

1. Open the `.dmg` and drag **JimboOS.app** into `/Applications`.
2. **Gatekeeper (First Launch):** Packaged builds are unsigned (`identity: null`). If macOS blocks the app or shows an *"app is damaged"* prompt, run:
   ```bash
   xattr -cr /Applications/JimboOS.app
   ```
3. Launch **JimboOS**, click **Install** next to **Lovely** and **Steamodded**, and hit **Play Modded** (or **Launch Vanilla**).

---

## Features

- **Zero Game-File Modification (macOS Native):** Automatically detects `Balatro.app` (Steam, including secondary libraries, or standalone — including wrapped bundles) and launches with `DYLD_INSERT_LIBRARIES` without altering binaries inside `Balatro.app`.
- **1-Click Core Setup & Updates:** Downloads, installs, and checks for updates to [Lovely Injector](https://github.com/ethangreen-dev/lovely-injector) (`liblovely.dylib`, auto-verifying Apple Silicon vs Intel slices) and [Steamodded](https://github.com/Steamodded/smods), stripping macOS `com.apple.quarantine` attributes automatically.
- **Loadout Management:**
  - Toggle installed mods cleanly between `~/Library/Application Support/Balatro/Mods` and `DisabledMods`.
  - Filter by `All`, `Active`, `Disabled`, `Core & APIs`, or `Updates` (when catalog updates exist), plus `Enable All`, `Disable All` (preserving Steamodded), `Update All`, `Copy Mod List`, and `Import Mod List`.
  - Automatic missing/disabled dependency warnings on installed cards with 1-click resolution, native macOS delete confirmation, and `Open Folder` inside the mod details modal.
  - Prevents duplicate Balatro launches if the game is already running.
  - Drag-and-drop or browse local `.zip` archives with Zip Slip / symlink / size safety checks.
  - Keyboard shortcuts: `⌘1` (Installed), `⌘2` (Browse), `⌘F` (Search), `⌘R` (Refresh catalog & core updates).
  - Quick Finder shortcuts for Mods and Lovely/Balatro Logs folders.
- **Unified Mod Catalog & Auto-Dependencies:**
  - Live [Thunderstore Balatro](https://thunderstore.io/c/balatro/) feed paired with a bundled GitHub community mod index.
  - Automatic dependency resolution (e.g. `Steamodded`, `Lovely`, `Talisman`, `Malverk`) during 1-click installs, category tagging (`Jokers`, `Content & Overhauls`, `Quality of Life`, `Decks & Backs`, `Visual & Audio`, `API & Libraries`), sorting, version update detection, and sanitized mod README/dependency viewer.
- **Balatro-Native UI:** Flat teal-charcoal palette matching Balatro's `G.C` colors, `TOTAL × ACTIVE` scoreboard, bundled `m6x11plus` pixel font, 2-column compact mod deck, and a persistent toggle for subtle CRT scanlines.

---

## Prerequisites (For Building From Source)

- macOS (Apple Silicon `arm64` or Intel `x86_64`)
- [Balatro](https://store.steampowered.com/app/2379780/Balatro/) (Steam or standalone `.app`)
- Node.js 20+

---

## Running & Building from Source

```bash
git clone https://github.com/05digit/jimbo-os.git
cd jimbo-os

# Install dependencies
npm install

# Run unit tests & typecheck
npm test
npx tsc --noEmit

# Run in development mode (Vite + Electron HMR)
npm run dev

# Or compile a production build
npm run build
npm start
```

### Packaging a `.app` or `.dmg`

```bash
# Build release/mac-arm64/JimboOS.app
npm run package:app

# Or build and install directly to /Applications/JimboOS.app
npm run install:app

# Or create a .dmg installer
npm run package:dmg
```

---

## AI Development & Audit Transparency

This project was built through human-directed AI-assisted development:

- **Human Role:** Original concept (born from older Mac mod loaders breaking or going unmaintained), iterative UX/visual direction (stripping cluttered UI patterns in favor of a clean Balatro HUD), real-world bug/crash debugging, and release management.
- **AI Assistance:** Initial implementation and UI iterations were primarily generated with Google Antigravity, followed by security, dependency, data-integrity, and Apple Silicon launch audits performed with Gemini Hydrogen and the `v1.1.0` UI overhaul, wrapped-bundle launch fix, and codebase audits performed with Gemini Helium (adding DOMPurify HTML sanitization, strict Electron CSP/sandboxing, navigation/URL scheme restrictions, archive extraction bounds, LaunchServices `--arch` / Rosetta protection, wrapped-bundle Lovely injection, and stripping committed binary artifacts).

---

## Credits & Upstream Projects

JimboOS relies on the work of the Balatro modding community:

- [Lovely Injector](https://github.com/ethangreen-dev/lovely-injector) by `ethangreen-dev`
- [Steamodded (SMODS)](https://github.com/Steamodded/smods)
- [Thunderstore Balatro Community](https://thunderstore.io/c/balatro/)
- [balatro-mod-index](https://github.com/skyline69/balatro-mod-index) (`skyline69`) & [awesome-balatro](https://github.com/jie65535/awesome-balatro) (`jie65535`) for community GitHub mod indexing
- [m6x11 / m6x11plus](https://managore.itch.io/m6x11) pixel font by Daniel Linssen (`managore`, free with attribution)
- **Balatro** by LocalThunk

---

## License

MIT — see [LICENSE](LICENSE).
