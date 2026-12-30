# Routes

This directory holds versioned route definitions validated against `route-schema.json` (v2) and research notes distinguishing verified data from estimates.

## Available Routes

| Route File | Status | Length | Notes |
|---|---|---:|---|
| `colombo-fort-mount-lavinia.json` | `partial-verified` | `14.21 km` | Double-track 1,676 mm Coastal Line with all 8 verified stations (`FOT`, `SCR`, `KPN`, `KLP`, `BPT`, `WTE`, `DWL`, `MLV`), Survey Dept. 2006 distances & elevations, Beira Lake / Wellawatte / Dehiwala water crossings. Horizontal spline & speed limits marked `estimated`. |
| Built-in `coastal-test-track` (`RouteData.ts`) | `prototype` | `2.68 km` | Preserved Phase 1 single-track coastal test route kept selectable for regression & mobile performance checks. |

## Research Log

- [`colombo-fort-mount-lavinia-research.md`](./colombo-fort-mount-lavinia-research.md) — full audit of verified facts vs. estimated parameters and Class M2 (EMD G12) technical verification.

## Planned Routes (Phase 4)

- Colombo – Galle (Southern Coastal Line)
- Kandy – Nanu Oya (Main / Mountain Line)
- Nanu Oya – Badulla (Hill-Country Main Line)
- Colombo – Jaffna (Northern Line)
