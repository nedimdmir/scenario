# Scenario Studio v2.0 (Rust + Tauri v2)

All-in-one cross-platform (**Windows**, **macOS**, **Linux**) desktop studio built with **Rust + Tauri v2 + React + TypeScript**. Combines **Screenwriting**, **Book/Novel Writing**, **Worldbuilding Story Bible**, **Character Design Studio**, **Pro Storyboarding**, **Relationship Graphs**, **World Maps & Moodboards**, and **Plot/Timeline Planning** inside an **encrypted `.scnproj` multi-project vault**.

> **Türkçe:** Electron yerine **Rust + Tauri v2** mimarisine geçildi. Tek dosya (~10–15 MB) portable `.exe`, Premiere Pro tarzı **Proje Kasası**, **4 adımlı kurulum sihirbazı**, **AES-256-GCM + Argon2id şifreli `.scnproj` dosyaları**, **Word (`.docx`) & PDF** çıktısı, **Karakter Tasarım Stüdyosu**, **Koyu/Açık mod** ve **5 dil (TR/EN/DE/ES/FR)** destekler.

## What's New in v2.0

- **Rust + Tauri v2 Engine**: Fast startup, minimal memory footprint, single standalone `.exe` binary (~10–15 MB vs. 75 MB Electron).
- **Premiere Pro–Style Project Vault (`Hub`)**: Manage completely isolated projects—each with its own world, cast, portraits, relationship graph, maps, moodboard, storyboard, plot, and script/book.
- **Encrypted Proprietary `.scnproj` Format**: Gzip-compressed + **AES-256-GCM** encrypted with **Argon2id** key derivation. Stored privately inside the app's data vault; only Scenario Studio can open it. Optional per-project password lock + import/export `.scnproj` packages.
- **4-Step New Project Setup Wizard**:
  1. Choose format (**Screenplay**, **Book / Novel**, or **Hybrid**)
  2. Title, author, genre chips, cover image, logline, word goal, plot structure template
  3. Starter world, location, key item & cast with portrait images
  4. Optional AES-256 project password
- **Dedicated Character Design Studio**: Modular SVG portrait & costume builder (build, face, skin, hair, eyes, scars/glasses/visor, outfits, dual colors, accessories, backdrops), 4-color signature palette, interactive **6-axis Trait Radar Chart**, 3-act character arc, and freehand concept sketching with anatomy guide overlay.
- **Microsoft Word (`.docx`) + PDF Exports**: Export Screenplay, Book/Novel, and Story Bible directly to native `.docx` or PDF.
- **Pro Storyboard Sketch Studio**: 2 layers (Sketch / Ink & Arrows) with visibility toggles, previous-frame **onion-skinning**, figure & camera-frame stamps, Light / Warm / Dark paper tones, Rule of Thirds, Undo/Redo, Animatic Player, CSV Shot List & Landscape PDF.
- **Screenplay Breakdown & Analytics**: Speaking character dialogue counts with bar chart, INT/EXT & DAY/NIGHT ratios.
- **Global Command Palette (`Ctrl+K`)** & **Version Snapshots** (save & restore named drafts inside the encrypted vault).
- **Refined Airy UI**: Spacious Dark Studio & Light Editorial themes across 5 languages (**TR / EN / DE / ES / FR**).

## Download

Get the latest single-executable builds from [GitHub Releases](https://github.com/nedimdmir/scenario/releases):
- Windows: `Scenario-Studio-2.0.0-win-portable.exe`
- macOS: `.dmg` (via GitHub Actions)
- Linux: `.AppImage` (via GitHub Actions)

## Development & Building

```bash
npm install
npm test                  # JS/TS, locales, Fountain/FDX/CSV/HTML/SVG & Word (.docx) tests
npm run test:rust         # Rust AES-256-GCM + Argon2id .scnproj vault tests
npm run dev               # Live Tauri v2 dev app
npm run build:app         # Single standalone executable (--no-bundle)
npm run build:bundle      # Full platform installer (.msi/.nsis/.dmg/.AppImage)
```
