# Ceylon Railway Simulator

**Version 0.2.0 — Phase 2 Coastal Line Foundation**

A realistic 3D Sri Lankan railway simulation built with **Three.js + TypeScript + Vite + WebGL + Web Audio API + IndexedDB**.

## Phase 2 Upgrades (Preserving All Phase 1 Features)

- **Researched Coastal Line Corridor (`14.21 km`, Double-Track `1,676 mm`)**:
  - `routes/colombo-fort-mount-lavinia.json` + [`routes/colombo-fort-mount-lavinia-research.md`](./routes/colombo-fort-mount-lavinia-research.md)
  - All 8 verified stations in exact sequence (`FOT` → `SCR` → `KPN` → `KLP` → `BPT` → `WTE` → `DWL` → `MLV`) with Survey Dept. (2006) distances & elevations, verified `Colombo Fort` & `Kompannaveediya` coordinates, verified water crossings (Beira Lake, Wellawatte Canal, Dehiwala Canal), and explicitly tagged `estimated` curves/speed restrictions/crossings.
  - Preserved Phase 1 **`Coastal Line Test Track (Prototype)`** (`2.68 km`, single track) remains selectable in **Route Selection**.
- **Reusable Route Architecture (`route-schema.json` v2 + `RouteValidator.ts`)**:
  - Supports `trackCount` (single/double track), `oceanSide`, station architecture variants (`hub`, `heritage`, `coastal`, `halt`), double platforms with overhead footbridges, driver `S` stopping markers, whistle boards (`W`), bridge styles, seawalls, urban blocks, and signal gantries.
- **Audited Class M2 (EMD G12) Locomotive**:
  - Updated starting tractive effort to published EMD G12 reference (`187.3 kN`), fuel tank (`2,840 L`), and explicitly separated verified specs vs. estimated dimensions inside **Train Selection**.
  - Added bogie journal axleboxes, secondary coil springs, crew steps, windshield wipers, side mirrors, cab brow number plate (`M2 · 569`), driver seat, and canvas-rendered cab gauge dials (`SPEED`, `VACUUM`, `AMPS`, `TEMP`).
- **Performance Telemetry & Mobile Scaling**:
  - Built-in live WebGL telemetry (`FPS`, `Draw Calls`, `Triangles`, `Geometries`, `Textures`, `Load Time`, `JS Heap`) accessible via **About / Perf** and `window.__CRS_PERF__()`.
  - Adaptive sleeper density, instanced urban blocks/trees/rocks, mipmapped feathered coconut palm fronds (reducing grazing-angle aliasing), and `Low / Medium / High / Ultra` quality profiles.

## Scripts

```bash
npm install
npm run dev      # Local Vite dev server
npm test         # Vitest unit & regression tests
npm run build    # Type-check with tsc and build production bundle to dist/
```

## Changelog

- **0.2.0 (Phase 2)**: Added validated 14.21 km double-track Colombo Fort – Mount Lavinia corridor, research log, route-schema v2, RouteValidator, station architecture variants & stop markers, urban/seawall/gantry/canal-bridge scenery, audited Class M2 specs & cab interior upgrades, live performance telemetry, and Phase 2 regression tests.
- **0.1.0 (Phase 1)**: Initial playable 3D prototype with Class M2 locomotive, coupled passenger carriage, 2.68 km coastal test track, longitudinal physics, 5 cameras, desktop/mobile/gamepad controls, procedural Web Audio, IndexedDB saves, and unit tests.
