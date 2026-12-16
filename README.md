# JimboOS — Native macOS Balatro Mod Manager & Launcher

By **[@05digit](https://www.05dig.it)**

A standalone macOS desktop mod manager and launcher for **Balatro**, designed to eliminate macOS-specific Lovely injection and Gatekeeper headaches behind a tactile Balatro HUD interface.

---

## Features

- **Zero Game-File Modification (macOS Native):** Automatically detects `Balatro.app` (Steam or standalone) and launches modded runs via `DYLD_INSERT_LIBRARIES` without altering binaries inside `Balatro.app`.
- **1-Click Core Setup & Updates:** Downloads, installs, and checks for updates to [Lovely Injector](https://github.com/ethangreen-dev/lovely-injector) (`liblovely.dylib` for Apple Silicon `arm64` / Intel `x86_64`) and [Steamodded](https://github.com/Steamodded/smods), automatically stripping macOS `com.apple.quarantine` attributes.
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
- **Balatro HUD & Display Polish:** Casino felt backdrop, `TOTAL × ACTIVE` scoreboard, pixel display typography (`Jersey 10`), and a persistent toggle for subtle CRT scanlines.

---

## Prerequisites

- macOS (Apple Silicon `arm64` or Intel `x86_64`)
- [Balatro](https://store.steampowered.com/app/2379780/Balatro/) (Steam or standalone `.app`)
- Node.js 20+ (if building from source)

---

## Running & Building from Source

```bash
git clone https://github.com/05digit/jimbo-os.git
cd jimbo-os

# Install dependencies
npm install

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

> **macOS Gatekeeper Note:** Packaged builds are unsigned (`identity: null`). If macOS blocks a prebuilt `.app` with a Gatekeeper warning or "damaged app" prompt, run:
> ```bash
> xattr -cr /Applications/JimboOS.app
> ```
> or build directly from source via `npm run install:app`.

---

## AI Development & Audit Transparency

This project was built through human-directed AI-assisted development:

- **Human Role:** Original concept and macOS modding requirements, iterative UX/visual direction (including removing cluttered/AI-slop UI patterns in favor of a focused Balatro HUD), hands-on bug reporting/crash diagnosis, and repository direction.
- **AI Assistance:** Initial implementation and UI iterations were primarily generated with Google Antigravity, followed by a full security, dependency, data-integrity, and repository-hygiene audit performed by **Gemini 4 Hydrogen** before open-sourcing (adding DOMPurify HTML sanitization, strict Electron CSP, navigation/URL scheme restrictions, archive extraction bounds and `manifest.json` path-traversal sanitization, removing synthetic catalog entries, and stripping committed binary artifacts).

---

## Credits & Upstream Projects

JimboOS relies on the work of the Balatro modding community:

- [Lovely Injector](https://github.com/ethangreen-dev/lovely-injector) by `ethangreen-dev`
- [Steamodded (SMODS)](https://github.com/Steamodded/smods)
- [Thunderstore Balatro Community](https://thunderstore.io/c/balatro/)
- [balatro-mod-index](https://github.com/skyline69/balatro-mod-index) (`skyline69`) & [awesome-balatro](https://github.com/jie65535/awesome-balatro) (`jie65535`) for community GitHub mod indexing
- **Balatro** by LocalThunk

---

## License

MIT — see [LICENSE](LICENSE).
