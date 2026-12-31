# JimboOS Design Specification (`DESIGN.md`)

Authentic Balatro-native visual system for JimboOS (`1040×720` default macOS Electron window, `minWidth: 800`, `minHeight: 520`). Grounded in Balatro's real `G.C` color table (`globals.lua` / `EFHIII/balatro-calculator`), Daniel Linssen's `m6x11plus` pixel font, and anti-AI-slop rules enforced by `impeccable`.

## 1. Typography

- **Primary Display & UI Font:** `m6x11plus` (bundled locally at `src/assets/fonts/m6x11plus.ttf`, zero external CDN calls).
  - Credit **Daniel Linssen (`managore`)** in `README.md` and app credits (`https://managore.itch.io/m6x11`, free with attribution including commercial use).
  - `m6x11plus` metrics: `unitsPerEm = 1024`, `asc = 768`, `desc = -256`, `lineGap = 0`, `capHeight = 576`, `xHeight = 384`. Lock base UI, descriptions, metadata, filter rows, badges, and buttons to **`16px`** (exact 1:1 native pixel grid: `capHeight = 9.00px`, `xHeight = 6.00px`). Reserve `17px–19px` for card/tab titles, `21px–22px` for `JIMBO OS` and `Play Modded`, and `24px` for scoreboard numbers. Always set explicit `line-height: 1.05`–`1.1` so text never stretches vertically.
  - Optional readable fallback toggle for long descriptions: `-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif`.
- **Hard Text Shadow Rule:** Use `text-shadow: 0 2px 0 rgba(0, 0, 0, 0.4)` on **white text sitting on dark or saturated buttons/headers only**. Never apply text shadows to dark text (`#4F6367`) on light surfaces, and never use blurred text shadows.

## 2. Authentic Balatro Color Tokens (`G.C`)

Never use generic Tailwind dark navy (`#0f172a` / `#0e121b`), murky swamp green (`#0e1c17`), or indigo-purple SaaS gradients.

### Structural Neutrals (Flat Matte Teal-Charcoal)
| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Sidebar Frame | `--bal-sidebar` | `#2C3537` | Deep anchor keeping main stage dominant |
| Deep Well / Recessed Tray | `--bal-well` | `#252D2F` | Inset tray behind mod cards, scoreboard, filter list, and system carton |
| Main Stage Surface | `--bal-stage` | `#374244` | Exact `G.C.BLACK` — calmer desktop backdrop than bright `#3A5055` |
| Toolbar Surface | `--bal-toolbar` | `#313B3D` | Subtle tonal step separating toolbar from deck |
| Active Card Face | `--bal-card` | `#46585C` | Calm step toward `G.C.L_BLACK` (`#4F6367` on hover) |
| Inactive / Disabled Card | `--bal-card-off` | `#303A3C` | Recessed with dimmed icon (`opacity: 0.45`) and muted `#96A8AB` title |
| Quiet Neutral Button | `--bal-chip-quiet` | `#374244` | Inactive nav tab and `Path` / `Mods` / `Logs` chips (no loud lip) |
| Light Card / Paper Face (optional theme) | `--bal-paper` | `#E8ECEC` | Classic Balatro tooltip/collection light face with `#4F6367` text |
| Outline Dark / Muted Teal | `--bal-outline-dark` | `#7A9E9F` | `G.C.UI.OUTLINE_DARK` — focused outlines, subtle framing |
| Outline Light | `--bal-outline-light` | `#D8D8D8` | `G.C.UI.OUTLINE_LIGHT` — crisp borders on light/selected elements |
| Text Light | `--bal-white` | `#FFFFFF` | `G.C.UI.TEXT_LIGHT` |
| Text Dark | `--bal-text-dark` | `#4F6367` | `G.C.UI.TEXT_DARK` — text on light cream/gold/white cards |
| Joker Grey | `--bal-joker-grey` | `#BFC7D5` | `G.C.JOKER_GREY` — muted secondary metadata on dark surfaces |

### Semantic Action Accents (Flat Fill + Solid Bottom `emboss` Lip)
| Action / Meaning | Balatro Constant | Fill | Solid Lip (`box-shadow: 0 Npx 0`) |
| :--- | :--- | :--- | :--- |
| Play Modded / Disable / Mult | `G.C.RED` / `MULT` | `#FE5F55` | `#B83B33` |
| Launch Vanilla / Chips / Install / `.zip` | `G.C.BLUE` / `CHIPS` | `#009DFF` | `#006BB3` |
| Enable All / Active Toggle | `G.C.GREEN` | `#4BC292` | `#2E8A63` |
| Selected Filter / Important / Update | `G.C.ORANGE` | `#FDA200` | `#B57200` |
| Core / Money / Gold (`Steamodded`) | `G.C.MONEY` / `GOLD` | `#F3B958` / `#EAC058` | `#A67622` |
| List / GitHub | `G.C.PURPLE` | `#8867A5` | `#573E6E` |
| API / Voucher | `G.C.VOUCHER` | `#CB724C` | `#8A482D` |
| Booster / Misc | `G.C.BOOSTER` | `#646EB7` | `#40477D` |

## 3. Geometry & Depth (Balatro `emboss`)

- **Flat Matte Fills:** Panels, cards, and buttons use solid flat colors — zero inner white top gloss (`inset 0 1px 0 rgba(255,255,255,...)`), zero blurred drop shadows, zero glowing radial corner blobs.
- **Emboss Lip via `box-shadow` Only:** Use **`box-shadow: 0 2px 0 <lip>`** on cards, toolbar buttons, filters, and toggles, and **`box-shadow: 0 3px 0 <lip>`** on primary launch buttons (`Play Modded`, `Launch Vanilla`) and the `TOTAL × ACTIVE` scoreboard. Quiet utility buttons (`Path`, `Mods`, `Logs`, inactive nav) stay flat with no lip. Never use Tailwind `border-b-2` / `border-b-4` on rounded elements (`impeccable` flags `border-accent-on-rounded` because unequal borders distort corners).
- **Consistent Radii:** `10px` on cards & major panels, `8px` on buttons/inputs, `6px` on compact pills and toggles.
- **Press State:** Active press shifts down by the lip height (`transform: translateY(2px)` + reduce lip from `4px` to `2px`).

## 4. Layout & Information Hygiene (`1040×720`)

- **No Duplicate Controls:**
  - Sidebar owns: macOS safe area (`pt-8` / `trafficLightPosition: { x: 18, y: 16 }`), `JIMBO OS` brand mark, `TOTAL × ACTIVE` scoreboard, `Installed` / `Browse` tabs, **one** contextual filter list (`Loadout` in Installed, `Categories` in Browse), compact `Steam Balatro` status block (`Path`, `Mods`, `Logs`, `Lovely`, `Steamodded`, `CRT` toggle), and pinned `Play Modded` / `Launch Vanilla` footer.
  - Main toolbar owns **one single row**: Search input + action buttons (`Enable All`, `Disable All`, `+ .zip`, `List` in Installed; source buttons + sort in Browse). Never repeat the sidebar filter list above the grid.
- **Never Clip Launch Buttons:** Middle sidebar container MUST use `flex-1 min-h-0 overflow-y-auto` so `Play Modded` and `Launch Vanilla` stay visible down to `minHeight: 520`.
- **2-Column Mod Deck:**
  - Pin `Steamodded` (`CORE`) full-width across the top when present.
  - Lay out regular mods in a clean `grid-cols-2 gap-3` deck (single column below `900px`).
- **Badge Budget (Max 1 Urgent Tag per Card):**
  - Row 1: icon + title + chunky toggle (`Install` / `Update` / `Installed` in Browse).
  - Row 2: `Author · version` (**no `v` prefix on commit hashes** like `8b98475`), with any urgent tag (`Update` or `! DepName`) right-aligned on this row so the description stays full-width.
  - Row 3: full-width 1-line description (zero badge collision).
  - Show a tag **only** for exceptions: `CORE` (Steamodded, bright `#F3B958` text), `Update`, or `! DepName`.

## 5. Strict Anti-Slop Bans (Checked with `npx impeccable detect`)

1. No `border-b-*` / `border-l-*` / `border-r-*` thick accent stripes on rounded cards or buttons.
2. No radial-gradient neon corner blobs or glassmorphic `backdrop-blur` fog.
3. No `inset` white top-highlight plastic shine on buttons or cards.
4. No gradient text or rainbow gradient card borders on standard UI chrome.
5. No nested wireframe borders (`border` inside `border` inside `border`) — separate regions using tonal surface steps (`#2B3537` → `#374244` → `#3A5055` → `#4F6367`) and spacing.
6. No pill/chip soup around mundane metadata (`MAC`, `ARM64`, version pills on every card).
7. Keep optional CRT scanlines ultra-subtle (`0.06` alpha, `4px` pitch) and toggleable.
