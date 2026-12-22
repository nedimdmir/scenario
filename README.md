# Scenario Studio

All-in-one cross-platform (**Windows**, **macOS**, **Linux**) desktop studio for **Screenwriting**, **Book/Novel Writing**, **Worldbuilding Story Bible**, **Visual Storyboarding**, **Relationship Graphs**, **World Maps & Moodboards**, and **Plot/Timeline Planning**.

> Türkçe ve İngilizce başta olmak üzere 5 dil desteklidir (**TR / EN / DE / ES / FR**). Tek dosya (portable `.exe` / `.AppImage` / `.dmg`) olarak çalışır.

## Features / Özellikler

- **Screenplay Editor / Senaryo Yazıcısı**
  - Auto-formatted Courier screenplay blocks (`Scene Heading`, `Action`, `Character`, `Parenthetical`, `Dialogue`, `Transition`, `Shot`, `Note`).
  - Keyboard-first flow: `Enter` inserts logical next block, `Tab` cycles block type, `Backspace` on empty removes block.
  - Character & Location autocomplete pulled directly from your Story Bible sheets.
  - Scene navigator sidebar, page & runtime estimate, one-click **Sync to Storyboard**.
  - Import & Export: **Fountain (`.fountain`)**, **Final Draft (`.fdx`)**, and **PDF**.
- **Book / Novel Writer / Kitap ve Roman Editörü**
  - Scrivener-style manuscript binder grouped by Parts & Chapters.
  - Word count, reading time, progress bar toward your word goal, Focus Mode.
  - POV Character & Location linking, synopsis & chapter notes.
  - Export to **Markdown (`.md`)**, **HTML (`.html`)**, and **PDF**.
- **Visual Storyboard & Animatic / Storyboard Çizim Tahtası**
  - Aspect ratios: `16:9`, `2.39:1`, `4:3`, `9:16`.
  - Built-in HTML5 **Sketch Pad** (Pen, Marker, Line, Rectangle, Circle, Arrow, Text, Eraser, Rule of Thirds overlay, Undo/Redo, background image upload).
  - Camera metadata per panel: Framing (`ECU`–`EWS`, `OTS`, `POV`, `INS`), Angle, Movement, Lens, Duration, Action, Audio/SFX.
  - Card Grid & Shot List Table views + interactive **Animatic Player**.
  - Export **PDF Contact Sheet (Landscape)** and **CSV Shot List**.
- **Story Bible / Evren ve Karakter Dosyaları (Sheets)**
  - Structured visual cards & editors for **World**, **Characters**, **Items**, **Locations**, and **Lore**.
  - Cover/portrait images, tags, custom fields, cross-linked sheets, and per-sheet visual reference gallery.
- **Relationship Graph / Görsel İlişki Ağı**
  - Interactive drag-and-drop node canvas with colored relationship edges (Ally, Enemy, Family, Romance, Owns, Located In, Member, Custom).
  - Auto-layout, zoom controls, double-click node to jump to its sheet, **SVG export**.
- **World Maps & Moodboard / Harita ve İlham Panosu**
  - Upload custom world maps (or use the built-in coordinate grid), drop interactive pins linked to Story Bible sheets.
  - Visual moodboard with reference images, color swatches, and sticky notes.
- **Plot & Timeline / Kurgu ve Zaman Çizelgesi**
  - 3-Act Corkboard and Plotline × Act Timeline Matrix views.
  - Built-in story structure templates: **3-Act Structure**, **Save the Cat! (15 Beats)**, **Hero's Journey (12 Stages)**, and **Story Circle (8 Steps)**.
- **Quick Reference Drawer / Hızlı Referans Paneli**
  - Search and view World, Character, Item, Location, and Lore sheets side-by-side from any view.
- **Themes & Languages**
  - Dark Studio & Light Paper themes.
  - 5 UI languages: **Türkçe**, **English**, **Deutsch**, **Español**, **Français**.

## Download / İndirme

Check the [GitHub Releases](https://github.com/nedimdmir/scenario/releases) page for single-executable builds:
- Windows: `Scenario-Studio-1.0.0-win-portable.exe`
- macOS: `.dmg` / `.zip` (built via GitHub Actions on `v*` tags)
- Linux: `.AppImage` (built via GitHub Actions on `v*` tags)

## Development & Building / Geliştirme ve Derleme

```bash
npm install
npm test            # Run core tests (locales, Fountain/FDX/CSV/HTML/SVG)
npm run dev:electron # Run live Electron dev app
npm run build:web   # Type-check and build Vite bundle

# Package single executables
npm run pack:win    # Windows portable .exe
npm run pack:mac    # macOS .dmg / .zip
npm run pack:linux  # Linux .AppImage
```

> On Windows PowerShell with restricted script policies, use `npm.cmd` instead of `npm`.

## Data Format

Projects save locally as single self-contained `.scenario.json` files (with automatic browser/app localStorage backup while editing).
