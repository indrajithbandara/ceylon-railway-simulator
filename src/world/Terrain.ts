import * as THREE from 'three';
import type { Track } from '../railway/Track';

/**
 * Generates coastal Sri Lankan terrain respecting `route.oceanSide`
 * (`right` for southbound Colombo Fort – Mount Lavinia where west is right,
 * `left` for preserved Phase 1 prototype) and carving water depressions under all bridges.
 */
export class Terrain {
  public readonly group = new THREE.Group();
  private oceanMesh!: THREE.Mesh;
  private oceanBasePositions!: Float32Array;
  private time = 0;

  constructor(track: Track) {
    this.group.name = 'terrain-coastal';
    this.buildCorridorGround(track);
    this.buildOcean(track);
    this.buildDistantHills(track);
  }

  private buildCorridorGround(track: Track): void {
    const oceanSign = track.route.oceanSide === 'right' ? 1 : -1;
    const isLong = track.totalLengthM > 6000;
    const segLen = isLong ? 55 : 28;
    const steps = Math.ceil((track.totalLengthM + 360) / segLen);
    // Distances from track center toward ocean (negative logical) to inland (positive logical)
    const logicalOffsets = [-210, -110, -48, -22, -7.5, -3.2, 3.2, 8.5, 24, 58, 125, 240];
    // Order lateral coordinates monotonically from -s.right to +s.right so triangle winding is ALWAYS +Y upward!
    const offsets = oceanSign < 0
      ? logicalOffsets
      : [...logicalOffsets].reverse().map((v) => -v);
    const cols = offsets.length;

    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const sandColor = new THREE.Color(0xd9c298);
    const wetSand = new THREE.Color(0xbfa273);
    const grassColor = new THREE.Color(0x4b7438);
    const lushGrass = new THREE.Color(0x3a612d);
    const embankment = new THREE.Color(0x7c745d);
    const hillColor = new THREE.Color(0x2f5429);
    const tmpColor = new THREE.Color();

    const s = track.sampleAtDistance(0);
    for (let i = 0; i < steps; i++) {
      const rawDist = -180 + i * segLen;
      const clamped = Math.min(Math.max(rawDist, 0), track.totalLengthM);
      track.sampleAtDistance(clamped, s);
      const extendZ =
        rawDist < 0 ? rawDist : rawDist > track.totalLengthM ? rawDist - track.totalLengthM : 0;
      const cx = s.position.x + s.tangent.x * extendZ;
      const cy = s.position.y;
      const cz = s.position.z + s.tangent.z * extendZ;

      // Check proximity to ANY bridge water crossing
      let waterFactor = 0;
      for (const br of track.route.bridges) {
        const mid = (br.startM + br.endM) * 0.5;
        const half = Math.max(40, (br.endM - br.startM) * 0.55);
        const f = Math.max(0, 1 - Math.abs(rawDist - mid) / half);
        if (f > waterFactor) waterFactor = f;
      }

      for (let j = 0; j < cols; j++) {
        const ox = offsets[j];
        // logicalDist < 0 is ocean side, > 0 is inland side
        const logicalOx = ox * (-oceanSign);
        let y = cy - 0.14;

        if (logicalOx <= -110) {
          y = -2.4;
        } else if (logicalOx <= -48) {
          y = -1.65;
        } else if (logicalOx <= -22) {
          y = -0.65;
        } else if (logicalOx <= -7.5) {
          y = cy - 0.6;
        } else if (logicalOx <= 3.2) {
          y = cy - 0.14;
        } else if (logicalOx <= 24) {
          y = cy - 0.28 + Math.sin(rawDist * 0.01) * 0.3;
        } else if (logicalOx <= 58) {
          y = cy + 0.6 + Math.sin(rawDist * 0.006 + 1.2) * 1.1;
        } else if (logicalOx <= 125) {
          y = cy + 4.4 + Math.sin(rawDist * 0.004 + 0.5) * 2.8;
        } else {
          y = cy + 14.5 + Math.cos(rawDist * 0.003) * 5.8;
        }

        if (waterFactor > 0) {
          y = THREE.MathUtils.lerp(y, -2.8, Math.pow(waterFactor, 0.7));
        }

        positions.push(cx + s.right.x * ox, y, cz + s.right.z * ox);
        uvs.push((ox + 210) * 0.025, (rawDist + 180) * 0.025);

        if (waterFactor > 0.4 && logicalOx > -26 && logicalOx < 36) {
          tmpColor.copy(wetSand);
        } else if (logicalOx <= -48) {
          tmpColor.copy(wetSand);
        } else if (logicalOx <= -16) {
          tmpColor.copy(sandColor);
        } else if (logicalOx <= -6) {
          tmpColor.copy(sandColor).lerp(embankment, 0.55);
        } else if (logicalOx <= 4.5) {
          tmpColor.copy(embankment);
        } else if (logicalOx <= 28) {
          tmpColor.copy(grassColor);
        } else if (logicalOx <= 68) {
          tmpColor.copy(lushGrass);
        } else {
          tmpColor.copy(hillColor);
        }

        const n = 0.93 + Math.sin(rawDist * 0.03 + j * 1.9) * 0.07;
        colors.push(tmpColor.r * n, tmpColor.g * n, tmpColor.b * n);
      }

      if (i < steps - 1) {
        for (let j = 0; j < cols - 1; j++) {
          const a = i * cols + j;
          const b = a + 1;
          const c = (i + 1) * cols + j;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      map: this.createGroundDetailTexture(),
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'ground-terrain';
    this.group.add(mesh);
  }

  private createGroundDetailTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ececec';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3200; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        const v = 205 + Math.floor(Math.random() * 48);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2.5, 2.5);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildOcean(track: Track): void {
    const oceanSign = track.route.oceanSide === 'right' ? 1 : -1;
    const center = track.sampleAtDistance(track.totalLengthM * 0.5).position;
    const len = Math.max(4600, track.totalLengthM + 2600);
    const width = 3400;
    const geo = new THREE.PlaneGeometry(width, len, 18, 24);
    geo.rotateX(-Math.PI / 2);

    this.oceanBasePositions = new Float32Array(
      (geo.attributes.position as THREE.BufferAttribute).array
    );

    const mat = new THREE.MeshStandardMaterial({
      color: 0x0f6d8c,
      roughness: 0.22,
      metalness: 0.35,
      transparent: true,
      opacity: 0.92,
    });
    this.oceanMesh = new THREE.Mesh(geo, mat);
    this.oceanMesh.position.set(
      center.x + oceanSign * (width / 2 + 18),
      -0.95,
      center.z
    );
    this.oceanMesh.receiveShadow = true;
    this.oceanMesh.name = 'indian-ocean';
    this.group.add(this.oceanMesh);

    // Canal & lake water ribbons underneath every bridge
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x166d82,
      roughness: 0.24,
      metalness: 0.32,
    });
    for (const br of track.route.bridges) {
      const bm = track.sampleAtDistance((br.startM + br.endM) * 0.5);
      const spanLen = br.endM - br.startM;
      const ribbon = new THREE.Mesh(
        new THREE.PlaneGeometry(360, Math.max(96, spanLen * 1.1)),
        waterMat
      );
      ribbon.rotation.x = -Math.PI / 2;
      ribbon.position.set(bm.position.x - oceanSign * 85, -1.0, bm.position.z);
      this.group.add(ribbon);
    }
  }

  private buildDistantHills(track: Track): void {
    const oceanSign = track.route.oceanSide === 'right' ? 1 : -1;
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x2c4e36, roughness: 0.98 });
    const count = Math.max(4, Math.floor(track.totalLengthM / 700));
    const s = track.sampleAtDistance(0);
    for (let i = 0; i < count; i++) {
      const dist = ((i + 0.5) / count) * track.totalLengthM;
      track.sampleAtDistance(dist, s);
      const r = 210 + (i % 3) * 40;
      const h = 55 + (i % 4) * 14;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), hillMat);
      cone.position.set(
        s.position.x - oceanSign * (340 + (i % 3) * 45),
        h * 0.32,
        s.position.z
      );
      cone.scale.set(0.85, 1, 1.35);
      this.group.add(cone);
    }
  }

  public update(dt: number, quality: string): void {
    if (quality === 'low') return;
    this.time += dt;
    const attr = this.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = this.oceanBasePositions[i];
      const bz = this.oceanBasePositions[i + 2];
      arr[i + 1] =
        Math.sin(bx * 0.015 + this.time * 1.1) * 0.22 +
        Math.cos(bz * 0.012 + this.time * 0.8) * 0.18;
    }
    attr.needsUpdate = true;
  }
}
