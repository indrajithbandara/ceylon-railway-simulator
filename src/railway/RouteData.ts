import type { CarriageSpec, LocomotiveSpec, RouteDefinition } from '../core/types';
import colomboMountLaviniaRaw from '../../routes/colombo-fort-mount-lavinia.json';

/**
 * Sri Lanka Railways Class M2 (EMD G12) reference specification.
 * Clearly separates verified public specifications from estimated dimensions.
 * Sources: Wikipedia ("Sri Lanka Railways M2", "EMD G12"), citing Hughes (1996) & Hyatt (2000).
 */
export const CLASS_M2_SPEC: LocomotiveSpec = {
  id: 'slr-class-m2',
  name: 'SLR Class M2 (EMD G12)',
  shortName: 'Class M2',
  origin: 'GM Diesel Canada (12) / EMD USA (2), 1954–1966',
  wheelArrangement: '(A1A)(A1A)',
  massKg: 79_000,
  adhesiveFraction: 0.67, // 4 of 6 axles powered on A1A-A1A arrangement
  powerWatts: 1_063_000, // 1,425 hp (M2d subclass: 1,310 hp / 980 kW)
  maxTractiveEffortN: 187_300, // EMD G12 published starting TE: 19,100 kgf / 42,108 lbf
  maxSpeedKmh: 112,
  lengthM: 13.2, // ~43 ft estimate pending SLR blueprint
  widthM: 2.9, // estimate pending SLR blueprint
  heightM: 3.88, // estimate pending SLR blueprint
  fuelCapacityL: 2840, // EMD G12 published 750 US gal
  brakingSystem: 'Vacuum (Dynamic on M2c / M2d)',
  maxServiceBrakeN: 112_000,
  emergencyBrakeN: 178_000,
  referenceNote:
    'Weight (79 t), axle load (19.75 t), prime mover (EMD 12-567C, 1,425 hp), max speed (112 km/h), gauge (1,676 mm), vacuum braking, and G12 starting TE (187.3 kN) / fuel tank (2,840 L) are verified public specs. Exterior dimensions, wheel diameter (~0.94 m), and brake force curves are estimated.',
  verifiedSpecs: [
    'Weight: 79 t (19.75 t axle load)',
    'Prime mover: EMD 12-567C V12 two-stroke',
    'Power: 1,425 hp (1,063 kW)',
    'G12 starting TE: 187.3 kN (42,108 lbf)',
    'Fuel capacity: 2,840 L (750 US gal)',
    'Max speed: 112 km/h (70 mph)',
    'Brake type: Vacuum (dynamic on M2c/M2d)',
  ],
  estimatedSpecs: [
    'Overall length (~13.2 m / 43 ft)',
    'Width (~2.90 m) & height (~3.88 m)',
    'Wheel diameter (~0.94 m / 37 in)',
    'Dynamic brake curve & adhesion coefficient',
  ],
};

/**
 * Prototype passenger carriage attached to the Class M2.
 */
export const PASSENGER_CARRIAGE_SPEC: CarriageSpec = {
  id: 'slr-coach-prototype',
  name: 'Passenger Coach (Prototype)',
  massKg: 34_000,
  lengthM: 18.0,
  widthM: 2.92,
  heightM: 3.78,
  maxServiceBrakeN: 58_000,
  emergencyBrakeN: 92_000,
};

/**
 * Phase 1 preserved prototype route: Coastal Line Test Track (2.6 km).
 */
export const COASTAL_TEST_ROUTE: RouteDefinition = {
  id: 'coastal-test-track',
  name: 'Coastal Line Test Track (Prototype)',
  status: 'prototype',
  description:
    'Preserved Phase 1 2.6 km broad-gauge (1,676 mm) coastal test segment for rapid physics, signalling, and mobile performance checks.',
  sourceAttribution:
    'Prototype geometry for Phase 1 testing. Does not represent surveyed Sri Lanka Railways station layouts or GPS track coordinates.',
  gaugeMm: 1676,
  trackCount: 1,
  oceanSide: 'left',
  speedLimitKmh: 80,
  metadata: {
    schemaVersion: 2,
    realLengthKm: 2.68,
    electrified: false,
    signallingType: '3-aspect colour-light (prototype)',
    verifiedFields: ['gaugeMm (1676 mm)'],
    estimatedFields: ['all geometry, stations, signals, crossings, and limits'],
  },
  controlPoints: [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: -320 },
    { x: 18, y: 0.4, z: -680 },
    { x: 58, y: 1.8, z: -1040 },
    { x: 88, y: 2.2, z: -1400 },
    { x: 76, y: 1.0, z: -1780 },
    { x: 34, y: 0.2, z: -2140 },
    { x: 12, y: 0, z: -2480 },
    { x: 12, y: 0, z: -2680 },
  ],
  speedRestrictions: [
    { startM: 0, endM: 260, limitKmh: 40, label: 'Terminal Departure Limit', verification: 'estimated' },
    { startM: 880, endM: 1120, limitKmh: 55, label: 'Bridge & Curve Restriction', verification: 'estimated' },
    { startM: 1660, endM: 1920, limitKmh: 60, label: 'Level Crossing Zone', verification: 'estimated' },
    { startM: 2280, endM: 2700, limitKmh: 40, label: 'Terminal Approach Limit', verification: 'estimated' },
  ],
  stations: [
    {
      id: 'proto-north',
      name: 'North Prototype Terminal',
      subtitle: 'TEST SEGMENT · KM 0.0',
      distanceM: 95,
      platformLengthM: 140,
      side: 'right',
      isPrototype: true,
      architecture: 'coastal',
      stopMarkerOffsetM: 20,
    },
    {
      id: 'proto-mid',
      name: 'Midway Coastal Halt',
      subtitle: 'TEST SEGMENT · KM 1.3',
      distanceM: 1320,
      platformLengthM: 115,
      side: 'left',
      isPrototype: true,
      architecture: 'halt',
      stopMarkerOffsetM: 15,
    },
    {
      id: 'proto-south',
      name: 'South Prototype Terminal',
      subtitle: 'TEST SEGMENT · KM 2.5',
      distanceM: 2490,
      platformLengthM: 140,
      side: 'right',
      isPrototype: true,
      architecture: 'coastal',
      stopMarkerOffsetM: 20,
    },
  ],
  signals: [
    { id: 'sig-1', distanceM: 310, aspect: 'clear', label: 'N-DEP' },
    { id: 'sig-2', distanceM: 1120, aspect: 'caution', label: 'M-APP' },
    { id: 'sig-3', distanceM: 1520, aspect: 'clear', label: 'M-DEP' },
    { id: 'sig-4', distanceM: 2300, aspect: 'caution', label: 'S-APP' },
    { id: 'sig-5', distanceM: 2610, aspect: 'stop', label: 'S-END' },
  ],
  crossings: [
    { id: 'lc-1', distanceM: 1790, name: 'Prototype Coastal Crossing', verification: 'estimated' },
  ],
  bridges: [
    { id: 'br-1', startM: 945, endM: 1055, label: 'Creek Girder Bridge', style: 'steel-girder', verification: 'estimated' },
  ],
};

/**
 * Phase 2 partially verified route: Colombo Fort – Mount Lavinia (14.21 km).
 */
export const COLOMBO_FORT_MOUNT_LAVINIA_ROUTE = colomboMountLaviniaRaw as RouteDefinition;

export const AVAILABLE_ROUTES: RouteDefinition[] = [
  COLOMBO_FORT_MOUNT_LAVINIA_ROUTE,
  COASTAL_TEST_ROUTE,
];

export function getRouteById(id: string | undefined): RouteDefinition {
  return AVAILABLE_ROUTES.find((r) => r.id === id) ?? COLOMBO_FORT_MOUNT_LAVINIA_ROUTE;
}

export const PLANNED_ROUTES_INFO = [
  { name: 'Colombo – Galle', attraction: 'Southern coastal railway', status: 'Planned (Phase 4)' },
  { name: 'Kandy – Nanu Oya', attraction: 'Mountain railway', status: 'Planned (Phase 4)' },
  { name: 'Nanu Oya – Badulla', attraction: 'Scenic hill-country railway', status: 'Planned (Phase 4)' },
  { name: 'Colombo – Jaffna', attraction: 'Northern railway', status: 'Planned (Phase 4)' },
];
