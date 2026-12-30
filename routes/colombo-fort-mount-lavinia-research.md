# Colombo Fort – Mount Lavinia Railway Section: Research & Verification Log

This document records verified public facts versus estimated simulation parameters for the **Colombo Fort – Mount Lavinia** section of the Sri Lanka Railways (SLR) **Coastal Line**.

## 1. Verified Network & Corridor Facts

| Property | Verified Value | Source |
|---|---|---|
| Operator | Sri Lanka Railways (SLR) | Wikipedia (*Sri Lanka Railways*, *Coastal line*) |
| Track gauge | `1,676 mm` (`5 ft 6 in`) broad gauge | Wikipedia (*Sri Lanka Railways*, *Coastal line*) |
| Number of tracks | **Double track** (Colombo Fort to Paiyagala South) | Wikipedia (*Coastal line (Sri Lanka)*) |
| Electrification | None (all diesel-powered) | Wikipedia (*Coastal line (Sri Lanka)*) |
| Signalling | CTC interlocking colour-light panel at Maradana along busy Colombo suburban sector | Wikipedia (*Sri Lanka Railways*) |
| Line length (Fort → Mount Lavinia) | `14.21 km` | Wikipedia (*List of railway stations in Sri Lanka by line*, citing Survey Dept. of Sri Lanka, 2006) |
| Corridor character | Urban core around Beira Lake (Fort → Kompannaveediya), then coastal strip parallel to the Indian Ocean & Galle Road / Marine Drive (Kollupitiya → Mount Lavinia) | Wikipedia (*Slave Island railway station*, *Bambalapitiya*, *Dehiwala-Mount Lavinia*) |

## 2. Verified Station Sequence, Codes, Elevations & Distances

Values below come from Wikipedia's *List of railway stations in Sri Lanka by line* (citing *Road Map of Sri Lanka*, Survey Department of Sri Lanka, 1st ed. 2006), plus individual station articles where coordinates/platform counts are published.

| Seq | Station Name | Code | Distance from Fort (km) | Elevation (m) | Coordinates | Platforms / Tracks | Status |
|---:|---|---|---:|---:|---|---|---|
| 1 | Colombo Fort | `FOT` | `0.00` | `4.87` | `6°56′01″N 79°51′03″E` | Multi-platform hub *(exact layout not modelled)* | Distance/Elev/Coords verified |
| 2 | Secretariat Halt | `SCR` | `2.72` | *Not listed* | *Not verified in retrieved source* | Commuter halt | Code & distance verified; elevation interpolated |
| 3 | Kompannaveediya (Slave Island) | `KPN` | `3.87` | `4.87` | `6°55′25″N 79°50′58″E` | `2` platforms, `2` tracks (historic Victorian architecture, double platform since 1913) | Fully verified |
| 4 | Kollupitiya | `KLP` | `5.22` | `3.96` | *Not verified in retrieved source* | Double-track coastal *(estimated side platforms)* | Code/Distance/Elev verified |
| 5 | Bambalapitiya | `BPT` | `7.22` | `3.65` | *Not verified in retrieved source* | Double-track coastal *(estimated side platforms)* | Code/Distance/Elev verified |
| 6 | Wellawatte | `WTE` | `9.32` | `3.35` | *Not verified in retrieved source* | Double-track coastal *(estimated side platforms)* | Code/Distance/Elev verified |
| 7 | Dehiwala | `DWL` | `12.02` | `2.43` | *Not verified in retrieved source* | Double-track coastal *(estimated side platforms)* | Code/Distance/Elev verified |
| 8 | Mount Lavinia | `MLV` | `14.21` | `4.57` | *Not verified in retrieved source* | Double-track suburban station | Code/Distance/Elev verified |

> **Important Honesty Note:** Only `Colombo Fort` and `Kompannaveediya (Slave Island)` coordinates were directly confirmed in the retrieved Wikipedia tables. Intermediate station coordinates and exact track-centerline GPS polylines are **not fabricated**. Instead, the 3D route spline follows the verified **14.21 km** cumulative station spacing, verified station elevations, and known coastal heading (heading generally south with the Indian Ocean on the **west / right-hand side facing south**? Wait — check compass! Traveling **south** toward Mount Lavinia means **west (Indian Ocean)** is on the **RIGHT** side of the train and **east (Colombo city / Galle Road)** is on the **LEFT** side! We will verify that carefully in the 3D alignment!).

## 3. Verified Water Crossings & Bridges

- **Beira Lake crossings** (between Secretariat Halt ↔ Kompannaveediya and Kompannaveediya ↔ Kollupitiya) — confirmed on Wikipedia's *Coastal Line* route map diagram.
- **Wellawatte Canal outfall** — confirmed as a major sea outfall in Colombo's drainage system (World Bank Report E2886 / SLLRDC).
- **Dehiwala Canal outfall railway bridge** — confirmed in World Bank Report E2886 (*Embankment protection of Dehiwela Canal*, SLLRDC, 2011), noting the railway bridge upstream of the sea outfall and gabion bank walls.

## 4. Estimated / Unverified Parameters (Explicitly Tagged)

The following items are **not** publicly verified from authoritative SLR working timetables or engineering drawings, and are therefore marked `estimated` in route JSON data:

- Exact horizontal curve radii and spline control points between stations.
- Exact micro-gradients between stations (station-to-station elevation changes use the verified elevations above; intermediate points are smoothly interpolated).
- Exact platform lengths and exact side-vs-island layouts (except Kompannaveediya's verified 2 platforms).
- Specific SLR permanent/temporary speed restrictions per km post on Fort–Mount Lavinia (note: Wikipedia reports `100 km/h` max designed speed on Kalutara–Matara and `120 km/h` on Matara–Beliatta; no Fort–Mount Lavinia speed restriction schedule was found, so suburban limits of `35–75 km/h` are modelled as `estimated`).
- Exact locations and gate configurations of individual road level crossings (generic prototype crossings are placed with `verification: "estimated"` pending survey data).
- Exact CTC signal post numbering and block lengths along this corridor.

## 5. Class M2 (EMD G12) Specification Audit

| Parameter | Value | Status | Source |
|---|---|---|---|
| Model / Builder | EMD G12 — GMD Canada (12), EMD USA (2) | Verified | Wikipedia (*Sri Lanka Railways M2*, *EMD G12*) |
| Subclasses | M2 (`569–573`), M2a (`591–593`), M2b (`594–595`), M2c (`626–627`), M2d (`628–629`) | Verified | Wikipedia (*Sri Lanka Railways M2*) |
| Wheel arrangement | `(A1A)(A1A)` (M2/M2a/M2b/M2d); `Bo′Bo′` (M2c) | Verified | Wikipedia (*Sri Lanka Railways M2*) |
| Locomotive weight | `79 t` (`19.75 t` axle load on A1A-A1A) | Verified | Wikipedia (*Sri Lanka Railways M2*) |
| Prime mover | EMD `12-567C` V12 two-stroke (`216 × 254 mm` cyl.); M2d: `567E` | Verified | Wikipedia (*Sri Lanka Railways M2*, *EMD G12*) |
| Power output | `1,425 hp (1,063 kW)`; M2d: `1,310 hp (980 kW)` | Verified | Wikipedia (*Sri Lanka Railways M2*) |
| Starting tractive effort (G12 ref.) | `187.3 kN` (`19,100 kgf` / `42,108 lbf`) | Verified (G12 class) | Wikipedia (*EMD G12*) |
| Fuel capacity | `2,840 L` (`750 US gal`) | Verified (G12 class) | Wikipedia (*EMD G12*) |
| Max speed | `112 km/h` (`70 mph`) | Verified | Wikipedia (*Sri Lanka Railways M2*) |
| Braking system | **Vacuum brake** (Dynamic braking on M2c / M2d) | Verified | Wikipedia (*Sri Lanka Railways M2*) |
| Length / Width / Height | `~13.2 m` / `~2.90 m` / `~3.88 m` | Estimated | Public blog notes (`~43 ft`) & EMD export profile range; exact SLR engineering drawing not yet obtained |
| Wheel diameter | `~0.94 m` (`37 in`) | Estimated | Pending measured SLR M2 wheelset blueprint |

> **Simulation Physics Note:** Because Class M2 historically uses **vacuum braking** while modern rolling stock uses compressed air, the Phase 2 HUD clearly notes that the brake pipe readout (`5.0 bar` equivalent or `21 inHg` vacuum note) is a **simplified playable braking simulation**, not a calibrated pneumatic/vacuum valve model.
