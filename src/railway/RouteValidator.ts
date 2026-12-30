import type { RouteDefinition } from '../core/types';

export interface RouteValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  estimatedLengthM: number;
}

/**
 * Validates route definitions before building 3D geometry.
 * Ensures broad-gauge compliance (1,676 mm), valid spline points,
 * ordered stations inside track bounds, and sane signal/bridge/restriction ranges.
 */
export function validateRoute(route: RouteDefinition): RouteValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!route.id || route.id.trim().length === 0) {
    errors.push('Route id is required.');
  }
  if (route.gaugeMm !== 1676) {
    errors.push(`Expected Sri Lanka Railways broad gauge 1676 mm, received ${route.gaugeMm} mm.`);
  }
  if (route.speedLimitKmh < 10 || route.speedLimitKmh > 140) {
    errors.push(`Route speedLimitKmh out of realistic range: ${route.speedLimitKmh}`);
  }
  if (!Array.isArray(route.controlPoints) || route.controlPoints.length < 2) {
    errors.push('Route requires at least 2 controlPoints.');
  }

  let estimatedLengthM = 0;
  for (let i = 1; i < route.controlPoints.length; i++) {
    const a = route.controlPoints[i - 1];
    const b = route.controlPoints[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (seg < 1) {
      warnings.push(`Control point segment ${i - 1}->${i} is very short (${seg.toFixed(2)} m).`);
    }
    estimatedLengthM += seg;
  }

  if (route.trackCount !== undefined && (route.trackCount < 1 || route.trackCount > 4)) {
    errors.push(`Invalid trackCount: ${route.trackCount}`);
  }

  // Validate station order and bounds
  let prevDist = -1;
  for (const st of route.stations) {
    if (st.distanceM < 0 || st.distanceM > estimatedLengthM + 250) {
      errors.push(`Station ${st.name} distance (${st.distanceM} m) exceeds track span (${Math.round(estimatedLengthM)} m).`);
    }
    if (st.distanceM <= prevDist) {
      errors.push(`Station ${st.name} (${st.distanceM} m) is not strictly ordered after previous station (${prevDist} m).`);
    }
    if (st.platformLengthM < 20) {
      errors.push(`Station ${st.name} platformLengthM too short: ${st.platformLengthM}`);
    }
    prevDist = st.distanceM;
  }

  // Validate signals
  for (const sig of route.signals) {
    if (sig.distanceM < 0 || sig.distanceM > estimatedLengthM + 250) {
      errors.push(`Signal ${sig.id} (${sig.distanceM} m) outside route bounds.`);
    }
  }

  // Validate speed restrictions
  for (const sr of route.speedRestrictions) {
    if (sr.endM <= sr.startM) {
      errors.push(`Speed restriction "${sr.label}" has endM <= startM.`);
    }
    if (sr.limitKmh <= 0 || sr.limitKmh > route.speedLimitKmh) {
      warnings.push(`Speed restriction "${sr.label}" (${sr.limitKmh} km/h) exceeds or equals base limit (${route.speedLimitKmh} km/h).`);
    }
    if (sr.verification === 'estimated') {
      warnings.push(`Speed restriction "${sr.label}" uses estimated limits.`);
    }
  }

  // Validate bridges
  for (const br of route.bridges) {
    if (br.endM <= br.startM) {
      errors.push(`Bridge "${br.label}" has endM <= startM.`);
    }
    if (br.startM < 0 || br.endM > estimatedLengthM + 250) {
      errors.push(`Bridge "${br.label}" (${br.startM}–${br.endM} m) outside route bounds.`);
    }
  }

  // Validate trackside objects
  for (const obj of route.tracksideObjects ?? []) {
    if (obj.endM < obj.startM) {
      errors.push(`Trackside object "${obj.id}" has endM < startM.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    estimatedLengthM,
  };
}
