import * as THREE from 'three';
import type { GraphicsQuality } from '../core/types';
import type { Track } from '../railway/Track';

interface CrossingRuntime {
  distanceM: number;
  leftGate: THREE.Object3D;
  rightGate: THREE.Object3D;
  lampA: THREE.MeshStandardMaterial;
  lampB: THREE.MeshStandardMaterial;
  gateAngle: number;
}

/**
 * Populates Sri Lankan railway routes with coastal & urban scenery:
 * - Steel girder, concrete canal, and Beira Lake causeway bridges
 * - Animated gated level crossings
 * - Coastal granite retaining seawalls & boulders
 * - Anti-aliased coconut palms (instanced trunks + smooth feathered fronds)
 * - Colombo urban buildings / Marine Drive strip along city side (instanced!)
 * - Overhead steel signal gantries across double-track corridors
 */
export class Environment {
  public readonly group = new THREE.Group();
  private readonly crossings: CrossingRuntime[] = [];
  private readonly palmGroups: THREE.Group[] = [];
  private flashTimer = 0;

  constructor(track: Track, quality: GraphicsQuality) {
    this.group.name = 'world-environment';
    this.buildBridges(track);
    this.buildCrossings(track);
    this.buildCoastalRocks(track);
    this.buildTracksideObjects(track, quality);
    this.buildPalmTrees(track, quality);
    this.buildInlandTrees(track, quality);
    this.buildKilometrePosts(track);
  }

  private buildBridges(track: Track): void {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5a, metalness: 0.72, roughness: 0.44 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x908b82, roughness: 0.9 });
    const bounds = track.getTrackLateralBounds();
    const deckW = bounds.maxRight - bounds.minLeft + 1.8;
    const centerOff = (bounds.minLeft + bounds.maxRight) * 0.5;

    for (const br of track.route.bridges) {
      const midDist = (br.startM + br.endM) / 2;
      const spanLen = br.endM - br.startM;
      const s = track.sampleAtDistance(midDist);
      const bridgeGroup = new THREE.Group();
      bridgeGroup.name = `bridge-${br.id}`;
      bridgeGroup.position.copy(s.position);
      bridgeGroup.lookAt(
        bridgeGroup.position.x - s.tangent.x,
        bridgeGroup.position.y,
        bridgeGroup.position.z - s.tangent.z
      );

      const style = br.style ?? 'steel-girder';
      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.46, spanLen), concreteMat);
      deck.position.set(centerOff, -0.32, 0);
      deck.receiveShadow = true;
      bridgeGroup.add(deck);

      for (const side of [-1, 1]) {
        const edgeX = centerOff + side * (deckW / 2 - 0.15);
        if (style === 'steel-girder') {
          const girder = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.35, spanLen), steelMat);
          girder.position.set(edgeX, 0.85, 0);
          girder.castShadow = true;
          bridgeGroup.add(girder);
          const flange = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, spanLen), steelMat);
          flange.position.set(edgeX, 2.04, 0);
          bridgeGroup.add(flange);
        } else {
          // Low concrete parapet for Beira Lake causeway / canal bridges
          const parapet = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, style === 'lake-causeway' ? 0.95 : 1.25, spanLen),
            concreteMat
          );
          parapet.position.set(edgeX, 0.45, 0);
          bridgeGroup.add(parapet);
        }
      }

      // Piers & abutments
      const pierCount = Math.max(3, Math.floor(spanLen / 30) + 1);
      for (let i = 0; i < pierCount; i++) {
        const z = -spanLen / 2 + i * (spanLen / (pierCount - 1));
        const isEnd = i === 0 || i === pierCount - 1;
        const pier = new THREE.Mesh(
          new THREE.BoxGeometry(deckW + 1.0, 6.4, isEnd ? 2.6 : 1.6),
          concreteMat
        );
        pier.position.set(centerOff, -3.6, z);
        bridgeGroup.add(pier);
      }

      this.group.add(bridgeGroup);
    }
  }

  private buildCrossings(track: Track): void {
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.92 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.48 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.6 });
    const bounds = track.getTrackLateralBounds();
    const deckW = bounds.maxRight - bounds.minLeft + 1.8;
    const centerOff = (bounds.minLeft + bounds.maxRight) * 0.5;
    const landSign = track.route.oceanSide === 'right' ? -1 : 1;

    for (const def of track.route.crossings) {
      const s = track.sampleAtDistance(def.distanceM);
      const grp = new THREE.Group();
      grp.name = `crossing-${def.id}`;
      grp.position.copy(s.position);
      grp.lookAt(grp.position.x - s.tangent.x, grp.position.y, grp.position.z - s.tangent.z);

      const road = new THREE.Mesh(new THREE.BoxGeometry(92, 0.14, 7.6), roadMat);
      road.position.set(landSign * 14, 0.08, 0);
      road.receiveShadow = true;
      grp.add(road);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.24, 7.2), roadMat);
      deck.position.set(centerOff, 0.12, 0);
      grp.add(deck);

      const makeGate = (sideSign: number) => {
        const gx = sideSign < 0 ? bounds.minLeft - 1.6 : bounds.maxRight + 1.6;
        const pivot = new THREE.Group();
        pivot.position.set(gx, 1.18, sideSign * 4.2);

        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.42), whiteMat);
        pedestal.position.set(gx, 0.68, sideSign * 4.2);
        grp.add(pedestal);

        for (let i = 0; i < 6; i++) {
          const seg = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 0.12, 0.1),
            i % 2 === 0 ? redMat : whiteMat
          );
          seg.position.set(-sideSign * (0.58 + i * 1.15), 0, 0);
          pivot.add(seg);
        }
        grp.add(pivot);
        return pivot;
      };

      const leftGate = makeGate(-1);
      const rightGate = makeGate(1);

      const lampA = new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: 0xff1f14,
        emissiveIntensity: 0,
      });
      const lampB = lampA.clone();

      for (const sideSign of [-1, 1]) {
        const mx = sideSign < 0 ? bounds.minLeft - 2.6 : bounds.maxRight + 2.6;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.8, 8), postMat);
        mast.position.set(mx, 1.9, sideSign * 4.2);
        grp.add(mast);

        const x1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.05), whiteMat);
        x1.position.set(mx, 3.35, sideSign * 4.2);
        x1.rotation.z = Math.PI / 4;
        grp.add(x1);
        const x2 = x1.clone();
        x2.rotation.z = -Math.PI / 4;
        grp.add(x2);

        const l1 = new THREE.Mesh(new THREE.CircleGeometry(0.14, 10), lampA);
        l1.position.set(mx - 0.24, 2.55, sideSign * 4.32);
        const l2 = new THREE.Mesh(new THREE.CircleGeometry(0.14, 10), lampB);
        l2.position.set(mx + 0.24, 2.55, sideSign * 4.32);
        grp.add(l1, l2);
      }

      this.crossings.push({
        distanceM: def.distanceM,
        leftGate,
        rightGate,
        lampA,
        lampB,
        gateAngle: 1.18,
      });
      this.group.add(grp);
    }
  }

  private buildTracksideObjects(track: Track, quality: GraphicsQuality): void {
    const objects = track.route.tracksideObjects ?? [];
    const bounds = track.getTrackLateralBounds();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x45535e, metalness: 0.65, roughness: 0.45 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x706c64, roughness: 0.94 });

    // Instanced urban building pool for Colombo / Galle Road corridor
    const bldgCount = quality === 'low' ? 75 : quality === 'medium' ? 140 : 210;
    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const buildings = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [0xdfd5c5, 0xc7d2d9, 0xd8c3b4, 0xc8ccbe, 0xbec6cf, 0xe8dfd0];
    let bIdx = 0;

    const s = track.sampleAtDistance(0);
    for (const obj of objects) {
      if (obj.type === 'signal-gantry') {
        track.sampleAtDistance(obj.startM, s);
        const gantry = new THREE.Group();
        gantry.position.copy(s.position);
        gantry.lookAt(gantry.position.x - s.tangent.x, gantry.position.y, gantry.position.z - s.tangent.z);
        const span = bounds.maxRight - bounds.minLeft + 4.4;
        const cx = (bounds.minLeft + bounds.maxRight) * 0.5;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.45, 0.45), steelMat);
        beam.position.set(cx, 6.4, 0);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.6, 0.4), steelMat);
        legL.position.set(cx - span / 2 + 0.2, 3.2, 0);
        const legR = legL.clone();
        legR.position.x = cx + span / 2 - 0.2;
        gantry.add(beam, legL, legR);
        this.group.add(gantry);
      } else if (obj.type === 'seawall') {
        const sideSign = obj.side === 'left' ? -1 : 1;
        const segLen = 50;
        for (let d = obj.startM; d < obj.endM; d += segLen) {
          track.sampleAtDistance(d, s);
          const nearBridge = track.route.bridges.some((b) => d >= b.startM - 15 && d <= b.endM + 15);
          if (nearBridge) continue;
          const wall = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, segLen + 2), wallMat);
          wall.position.set(
            s.position.x + s.right.x * (sideSign * 5.8),
            s.position.y - 0.45,
            s.position.z + s.right.z * (sideSign * 5.8)
          );
          wall.lookAt(wall.position.x - s.tangent.x, wall.position.y, wall.position.z - s.tangent.z);
          this.group.add(wall);
        }
      } else if (obj.type === 'urban-block') {
        const sideSign = obj.side === 'right' ? 1 : -1;
        const step = Math.max(48, (obj.endM - obj.startM) / Math.max(12, Math.floor(bldgCount * 0.48)));
        for (let d = obj.startM; d < obj.endM && bIdx < bldgCount; d += step) {
          const nearStation = track.route.stations.some(
            (st) => Math.abs(d - st.distanceM) < st.platformLengthM * 0.72
          );
          if (nearStation) continue;
          track.sampleAtDistance(d, s);
          const lateral = sideSign * (24 + ((bIdx * 17) % 26));
          const h = 7 + ((bIdx * 13) % 18);
          const w = 10 + ((bIdx * 7) % 9);
          const len = 14 + ((bIdx * 11) % 14);
          dummy.position.set(
            s.position.x + s.right.x * lateral,
            s.position.y + h / 2 - 0.5,
            s.position.z + s.right.z * lateral
          );
          dummy.scale.set(w, h, len);
          dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
          dummy.updateMatrix();
          buildings.setMatrixAt(bIdx, dummy.matrix);
          color.setHex(palette[bIdx % palette.length]);
          buildings.setColorAt(bIdx, color);
          bIdx++;
        }
      }
    }
    if (bIdx > 0) {
      buildings.count = bIdx;
      buildings.instanceMatrix.needsUpdate = true;
      if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
      this.group.add(buildings);
    }
  }

  private buildCoastalRocks(track: Track): void {
    const oceanSign = track.route.oceanSide === 'right' ? 1 : -1;
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5d5b55, roughness: 0.94 });
    const count = Math.min(420, Math.round(track.totalLengthM / 18));
    const inst = new THREE.InstancedMesh(rockGeo, rockMat, count);
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const s = track.sampleAtDistance(0);

    let placed = 0;
    for (let i = 0; i < count; i++) {
      const dist = (i / count) * track.totalLengthM;
      const inBridge = track.route.bridges.some((b) => dist > b.startM - 15 && dist < b.endM + 15);
      if (inBridge) continue;
      track.sampleAtDistance(dist, s);
      const offset = oceanSign * (12 + ((i * 7) % 10));
      dummy.position.set(
        s.position.x + s.right.x * offset,
        s.position.y - 0.85,
        s.position.z + s.right.z * offset
      );
      dummy.scale.set(0.95 + (i % 4) * 0.35, 0.55 + (i % 3) * 0.25, 1.0 + (i % 5) * 0.25);
      dummy.rotation.set((i % 3) * 0.12, (i * 1.1) % Math.PI, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(placed++, dummy.matrix);
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  private createPalmFrondTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 512);
      // Softened solid inner palm spine silhouette (reduces grazing-angle aliasing)
      ctx.fillStyle = '#3b6b28';
      ctx.beginPath();
      ctx.moveTo(128, 504);
      ctx.quadraticCurveTo(34, 340, 58, 120);
      ctx.quadraticCurveTo(100, 32, 128, 12);
      ctx.quadraticCurveTo(156, 32, 198, 120);
      ctx.quadraticCurveTo(222, 340, 128, 504);
      ctx.fill();

      // Central sunlit rachis
      ctx.strokeStyle = '#7ea13c';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(128, 504);
      ctx.lineTo(128, 18);
      ctx.stroke();

      // Subtle leaflet ribs
      for (let y = 470; y >= 40; y -= 22) {
        const t = 1 - Math.abs(y - 256) / 256;
        const len = 36 + t * 80;
        ctx.strokeStyle = `rgba(98, 148, 52, 0.72)`;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(128 - len * 0.55, y - 10, 128 - len, y + 8);
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(128 + len * 0.55, y - 10, 128 + len, y + 8);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    return tex;
  }

  private buildPalmTrees(track: Track, quality: GraphicsQuality): void {
    const oceanSign = track.route.oceanSide === 'right' ? 1 : -1;
    const density = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1.0;
    const baseStep = track.totalLengthM > 6000 ? 58 : 26;
    const step = Math.round(baseStep / density);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x866c52, roughness: 0.9 });
    const frondTex = this.createPalmFrondTexture();
    const leafMat = new THREE.MeshStandardMaterial({
      map: frondTex,
      alphaTest: 0.25,
      roughness: 0.72,
      emissive: 0x162b10,
      emissiveIntensity: 0.38,
      side: THREE.DoubleSide,
    });
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x7a622a, roughness: 0.78 });

    const seg1Geo = new THREE.CylinderGeometry(0.22, 0.34, 4.4, 6);
    const seg2Geo = new THREE.CylinderGeometry(0.15, 0.22, 4.2, 6);
    const frondGeo = new THREE.PlaneGeometry(1.65, 4.3);
    const nutGeo = new THREE.SphereGeometry(0.32, 6, 6);

    const s = track.sampleAtDistance(0);
    for (let dist = 35; dist < track.totalLengthM - 35; dist += step) {
      if (track.route.bridges.some((b) => dist > b.startM - 18 && dist < b.endM + 18)) continue;
      if (track.route.crossings.some((c) => Math.abs(dist - c.distanceM) < 22)) continue;
      if (track.route.stations.some((st) => Math.abs(dist - st.distanceM) < st.platformLengthM * 0.65)) continue;

      track.sampleAtDistance(dist, s);
      const offset = oceanSign * (11.5 + ((dist * 3) % 10));
      const h = 8.5 + ((dist * 13) % 45) * 0.1;
      const hScale = h / 10;
      const lean = oceanSign * (0.14 + Math.sin(dist * 0.19) * 0.06);

      const palm = new THREE.Group();
      palm.position.set(
        s.position.x + s.right.x * offset,
        s.position.y - 0.55,
        s.position.z + s.right.z * offset
      );
      palm.rotation.y = (dist * 1.37) % (Math.PI * 2);

      const seg1 = new THREE.Mesh(seg1Geo, trunkMat);
      seg1.scale.y = hScale;
      seg1.position.y = h * 0.22;
      seg1.rotation.z = lean * 0.55;
      palm.add(seg1);

      const seg2 = new THREE.Mesh(seg2Geo, trunkMat);
      seg2.scale.y = hScale;
      seg2.position.set(-Math.sin(lean * 0.55) * h * 0.28, h * 0.58, 0);
      seg2.rotation.z = lean * 1.0;
      palm.add(seg2);

      const crown = new THREE.Group();
      crown.position.set(-Math.sin(lean * 0.85) * h * 0.54, h * 0.78, 0);

      for (let f = 0; f < 7; f++) {
        const angle = (f / 7) * Math.PI * 2;
        const tierTilt = f % 2 === 0 ? -0.35 : -0.05;
        const frondHolder = new THREE.Group();
        frondHolder.rotation.y = angle;
        const frond = new THREE.Mesh(frondGeo, leafMat);
        frond.rotation.x = Math.PI / 2 + tierTilt;
        frond.position.set(0, 0.38, 2.0);
        frondHolder.add(frond);
        crown.add(frondHolder);
      }

      const nuts = new THREE.Mesh(nutGeo, coconutMat);
      nuts.position.y = -0.22;
      crown.add(nuts);

      palm.add(crown);
      this.palmGroups.push(crown);
      this.group.add(palm);
    }
  }

  private buildInlandTrees(track: Track, quality: GraphicsQuality): void {
    const landSign = track.route.oceanSide === 'right' ? -1 : 1;
    const treeCount = quality === 'low' ? 60 : quality === 'medium' ? 120 : 190;
    const canopyGeo = new THREE.DodecahedronGeometry(3.2, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f6327, roughness: 0.88 });
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.94 });

    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const dummy = new THREE.Object3D();
    const s = track.sampleAtDistance(0);
    const color = new THREE.Color();

    let idx = 0;
    for (let i = 0; i < treeCount; i++) {
      const dist = ((i + 0.5) / treeCount) * track.totalLengthM;
      if (track.route.stations.some((st) => Math.abs(dist - st.distanceM) < st.platformLengthM * 0.68)) continue;
      track.sampleAtDistance(dist, s);
      const offset = landSign * (19 + ((i * 29) % 44));
      const baseY = s.position.y + (Math.abs(offset) > 32 ? 0.9 : -0.1);
      const sc = 0.85 + ((i * 17) % 10) * 0.08;

      dummy.position.set(s.position.x + s.right.x * offset, baseY + 2.0, s.position.z + s.right.z * offset);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.y = baseY + 4.8 * sc;
      dummy.scale.set(sc * 1.1, sc * 0.85, sc * 1.1);
      dummy.updateMatrix();
      canopies.setMatrixAt(idx, dummy.matrix);
      color.setHSL(0.28 + (i % 5) * 0.012, 0.42, 0.25 + (i % 4) * 0.03);
      canopies.setColorAt(idx, color);
      idx++;
    }
    trunks.count = idx;
    canopies.count = idx;
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    this.group.add(trunks, canopies);
  }

  private buildKilometrePosts(track: Track): void {
    const oceanSign = track.route.oceanSide === 'right' ? 1 : -1;
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.72 });
    const s = track.sampleAtDistance(0);
    const step = track.totalLengthM > 6000 ? 500 : 200;
    for (let dist = step; dist < track.totalLengthM; dist += step) {
      track.sampleAtDistance(dist, s);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.08), postMat);
      post.position.set(
        s.position.x + s.right.x * (oceanSign * 2.55),
        s.position.y + 0.5,
        s.position.z + s.right.z * (oceanSign * 2.55)
      );
      post.lookAt(post.position.x - s.tangent.x, post.position.y, post.position.z - s.tangent.z);
      this.group.add(post);
    }
  }

  public update(dt: number, trainDistanceM: number, timeSeconds: number): void {
    for (let i = 0; i < this.palmGroups.length; i++) {
      this.palmGroups[i].rotation.z = Math.sin(timeSeconds * 0.9 + i * 0.7) * 0.04;
    }
    this.flashTimer += dt;
    const blink = Math.sin(this.flashTimer * 7.5) > 0;
    for (const c of this.crossings) {
      const approaching = Math.abs(trainDistanceM - c.distanceM) < 240;
      const targetAngle = approaching ? 0.0 : 1.18;
      c.gateAngle += (targetAngle - c.gateAngle) * Math.min(1, dt * 2.4);
      c.leftGate.rotation.z = -c.gateAngle;
      c.rightGate.rotation.z = c.gateAngle;
      if (approaching) {
        c.lampA.emissiveIntensity = blink ? 2.8 : 0.05;
        c.lampB.emissiveIntensity = blink ? 0.05 : 2.8;
      } else {
        c.lampA.emissiveIntensity = 0;
        c.lampB.emissiveIntensity = 0;
      }
    }
  }
}
