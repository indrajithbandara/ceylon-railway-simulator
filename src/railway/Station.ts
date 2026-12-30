import * as THREE from 'three';
import type { StationDef } from '../core/types';
import type { Track } from './Track';

/**
 * Builds Sri Lankan railway platforms and stations with architectural variants
 * (`hub`, `heritage`, `coastal`, `halt`), double-platform support on double-track
 * routes, pedestrian footbridges, and driver stopping markers.
 */
export class StationBuilder {
  public readonly group = new THREE.Group();

  constructor(track: Track) {
    this.group.name = 'stations';
    for (const def of track.route.stations) {
      this.group.add(this.buildStation(track, def));
    }
  }

  private buildStation(track: Track, def: StationDef): THREE.Group {
    const stGroup = new THREE.Group();
    stGroup.name = `station-${def.id}`;

    const s = track.sampleAtDistance(def.distanceM);
    // Align local -Z with +tangent so local +X matches +s.right
    stGroup.position.copy(s.position);
    stGroup.lookAt(
      stGroup.position.x - s.tangent.x,
      stGroup.position.y,
      stGroup.position.z - s.tangent.z
    );

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2beb5, roughness: 0.88, metalness: 0.04 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.62, metalness: 0.05 });
    const wallMat = new THREE.MeshStandardMaterial({
      color: def.architecture === 'hub' ? 0xe5d3be : 0xebe3ce,
      roughness: 0.82,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: def.architecture === 'hub' ? 0x8d2b24 : 0x7a3d2a,
      roughness: 0.7,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb0482d, roughness: 0.8 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2f5a4f, metalness: 0.35, roughness: 0.5 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x45525e, metalness: 0.65, roughness: 0.45 });

    const platWidth = def.architecture === 'halt' ? 3.8 : 5.2;
    const primarySign = def.side === 'right' ? 1 : -1;
    const bounds = track.getTrackLateralBounds();

    const buildPlatformSlab = (sideSign: 1 | -1, withMainBuilding: boolean) => {
      const innerEdge = sideSign > 0 ? bounds.maxRight + 0.42 : bounds.minLeft - 0.42;
      const centerX = innerEdge + sideSign * (platWidth / 2);

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(platWidth, 1.02, def.platformLengthM),
        concreteMat
      );
      slab.position.set(centerX, 0.51, 0);
      slab.receiveShadow = true;
      slab.castShadow = true;
      stGroup.add(slab);

      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 1.04, def.platformLengthM - 0.5),
        edgeMat
      );
      stripe.position.set(innerEdge + sideSign * 0.32, 0.52, 0);
      stripe.receiveShadow = true;
      stGroup.add(stripe);

      // End ramps
      for (const end of [-1, 1]) {
        const ramp = new THREE.Mesh(
          new THREE.BoxGeometry(platWidth, 0.95, 5.5),
          concreteMat
        );
        ramp.position.set(centerX, 0.25, end * (def.platformLengthM / 2 + 2.4));
        ramp.rotation.x = end * 0.16;
        stGroup.add(ramp);
      }

      // Canopy & pillars
      const canopyLen =
        def.architecture === 'halt'
          ? Math.min(26, def.platformLengthM * 0.35)
          : Math.min(54, def.platformLengthM * 0.48);
      const numPillars = Math.max(3, Math.floor(canopyLen / 8.5) + 1);
      for (let i = 0; i < numPillars; i++) {
        const z = -canopyLen / 2 + i * (canopyLen / (numPillars - 1));
        const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8), pillarMat);
        pf.position.set(centerX - sideSign * (platWidth * 0.28), 2.8, z);
        stGroup.add(pf);
        const pb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8), pillarMat);
        pb.position.set(centerX + sideSign * (platWidth * 0.28), 2.8, z);
        stGroup.add(pb);
      }

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(platWidth - 0.3, 0.18, canopyLen + 3.0),
        roofMat
      );
      roof.position.set(centerX + sideSign * 0.12, 4.72, 0);
      roof.rotation.z = -sideSign * 0.14;
      roof.castShadow = true;
      roof.receiveShadow = true;
      stGroup.add(roof);

      // Station nameboards facing the track
      const signTex = this.createNameboardTexture(
        def.name,
        def.subtitle ?? (def.code ? `${def.code} · SLR COASTAL` : 'PROTOTYPE HALT')
      );
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
      const signPositions = def.platformLengthM >= 140 ? [-def.platformLengthM * 0.3, 0, def.platformLengthM * 0.3] : [-28, 28];
      for (const zPos of signPositions) {
        const bx = centerX + sideSign * 0.65;
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 3.9), trimMat);
        board.position.set(bx, 2.75, zPos);
        stGroup.add(board);

        const face = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 0.86), signMat);
        face.position.set(bx - sideSign * 0.08, 2.75, zPos);
        face.rotation.y = sideSign > 0 ? -Math.PI / 2 : Math.PI / 2;
        stGroup.add(face);

        if (zPos !== 0) {
          for (const pz of [-1.45, 1.45]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 6), pillarMat);
            post.position.set(bx, 1.85, zPos + pz);
            stGroup.add(post);
          }
        }
      }

      // Platform lamps
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xffd27d,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      for (let z = -def.platformLengthM / 2 + 12; z <= def.platformLengthM / 2 - 12; z += 28) {
        const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.1, 6), pillarMat);
        lampPost.position.set(innerEdge + sideSign * 1.15, 3.05, z);
        stGroup.add(lampPost);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampMat);
        globe.position.set(innerEdge + sideSign * 1.15, 5.15, z);
        stGroup.add(globe);
      }

      // Main station building placed cleanly behind outer platform edge
      if (withMainBuilding && def.architecture !== 'halt') {
        const bldgLen = def.architecture === 'hub' ? 42 : def.architecture === 'heritage' ? 28 : 19;
        const bldgH = def.architecture === 'hub' ? 7.2 : def.architecture === 'heritage' ? 5.2 : 3.9;
        const bldgDepth = def.architecture === 'hub' ? 8.2 : 5.6;
        const bldgX = innerEdge + sideSign * (platWidth + bldgDepth / 2 + 0.6);

        const bldg = new THREE.Mesh(new THREE.BoxGeometry(bldgDepth, bldgH, bldgLen), wallMat);
        bldg.position.set(bldgX, bldgH / 2 + 1.0, 0);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        stGroup.add(bldg);

        const band = new THREE.Mesh(new THREE.BoxGeometry(bldgDepth + 0.2, 0.45, bldgLen + 0.15), trimMat);
        band.position.set(bldgX, 1.45, 0);
        stGroup.add(band);

        // Decorative cornice / colonial arched openings on hub & heritage stations
        if (def.architecture === 'hub' || def.architecture === 'heritage') {
          const cornice = new THREE.Mesh(new THREE.BoxGeometry(bldgDepth + 0.45, 0.45, bldgLen + 0.4), trimMat);
          cornice.position.set(bldgX, bldgH + 0.9, 0);
          stGroup.add(cornice);

          const archMat = new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.7 });
          const numArches = def.architecture === 'hub' ? 7 : 5;
          for (let a = 0; a < numArches; a++) {
            const az = -bldgLen * 0.38 + a * ((bldgLen * 0.76) / (numArches - 1));
            const opening = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 1.9), archMat);
            opening.position.set(bldgX - sideSign * (bldgDepth / 2 + 0.02), 2.55, az);
            stGroup.add(opening);
          }
        }

        // Pitched terracotta roof
        const rL = new THREE.Mesh(new THREE.BoxGeometry(bldgDepth * 0.7, 0.22, bldgLen + 1.8), roofMat);
        rL.position.set(bldgX - bldgDepth * 0.27, bldgH + 1.85, 0);
        rL.rotation.z = 0.4;
        rL.castShadow = true;
        stGroup.add(rL);

        const rR = new THREE.Mesh(new THREE.BoxGeometry(bldgDepth * 0.7, 0.22, bldgLen + 1.8), roofMat);
        rR.position.set(bldgX + bldgDepth * 0.27, bldgH + 1.85, 0);
        rR.rotation.z = -0.4;
        rR.castShadow = true;
        stGroup.add(rR);
      }

      // Driver stopping marker ("S" / STOP) board at far departure end
      if (withMainBuilding) {
        const stopZ = -(def.stopMarkerOffsetM ?? 20);
        const sx = innerEdge + sideSign * 0.65;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), steelMat);
        post.position.set(sx, 2.0, stopZ);
        stGroup.add(post);
        const markerTex = this.createStopMarkerTexture();
        const marker = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.55, 0.08),
          new THREE.MeshBasicMaterial({ map: markerTex })
        );
        marker.position.set(sx, 3.05, stopZ);
        stGroup.add(marker);
      }
    };

    // Primary platform
    buildPlatformSlab(primarySign, true);

    // Second platform opposite on double-track stations (e.g., Kompannaveediya / Coastal Line)
    if ((def.platformCount ?? 1) >= 2 && track.trackCount >= 2) {
      buildPlatformSlab(primarySign > 0 ? -1 : 1, false);

      // Overhead steel pedestrian footbridge connecting both platforms (clear of start camera!)
      if (def.architecture !== 'halt') {
        const spanW = bounds.maxRight - bounds.minLeft + 5.2;
        const bridgeCenterX = (bounds.minLeft + bounds.maxRight) * 0.5;
        const fz = -Math.min(54, def.platformLengthM * 0.36);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.3, 2.4), steelMat);
        deck.position.set(bridgeCenterX, 6.2, fz);
        deck.castShadow = true;
        stGroup.add(deck);
        for (const zRail of [fz - 1.15, fz + 1.15]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.14, 0.12), steelMat);
          rail.position.set(bridgeCenterX, 7.25, zRail);
          stGroup.add(rail);
          const midRail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.1, 0.08), steelMat);
          midRail.position.set(bridgeCenterX, 6.75, zRail);
          stGroup.add(midRail);
        }
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 1.8), steelMat);
        legL.position.set(bridgeCenterX - spanW / 2 + 0.5, 3.5, fz);
        const legR = legL.clone();
        legR.position.x = bridgeCenterX + spanW / 2 - 0.5;
        stGroup.add(legL, legR);
      }
    }

    return stGroup;
  }

  private createNameboardTexture(name: string, subtitle: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0e2d52';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, 500, 116);
      ctx.fillStyle = '#f8f9fa';
      ctx.font = 'bold 31px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name.toUpperCase(), 256, 50);
      ctx.fillStyle = '#f2c14e';
      ctx.font = '600 18px monospace';
      ctx.fillText(subtitle, 256, 92);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private createStopMarkerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f2b705';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#181c20';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 118, 118);
      ctx.fillStyle = '#111417';
      ctx.font = 'bold 74px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 64, 68);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
