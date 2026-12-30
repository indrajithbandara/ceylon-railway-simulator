import * as THREE from 'three';
import type { CarriageSpec } from '../core/types';

/**
 * Procedural 3D passenger carriage styled in classic Sri Lanka Railways
 * blue / silver / cream livery with interior seating, warm ceiling lights,
 * broad-gauge rotating bogies, and rear tail lamps.
 */
export class Carriage {
  public readonly spec: CarriageSpec;
  public readonly group = new THREE.Group();
  public readonly passengerCameraAnchor = new THREE.Vector3(-0.78, 2.55, 2.2);
  public readonly passengerLookAnchor = new THREE.Vector3(2.8, 2.25, -4.5);

  private readonly wheels: THREE.Object3D[] = [];
  private wheelAngle = 0;

  constructor(spec: CarriageSpec) {
    this.spec = spec;
    this.group.name = 'passenger-carriage';

    const bodyBlue = new THREE.MeshStandardMaterial({
      color: 0x174f82,
      metalness: 0.25,
      roughness: 0.42,
    });
    const bodyCream = new THREE.MeshStandardMaterial({
      color: 0xe6e0d2,
      metalness: 0.12,
      roughness: 0.48,
    });
    const stripeRed = new THREE.MeshStandardMaterial({
      color: 0xb9312e,
      metalness: 0.2,
      roughness: 0.48,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x6f7780,
      metalness: 0.35,
      roughness: 0.68,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x22272c,
      metalness: 0.6,
      roughness: 0.55,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x9ec5dc,
      metalness: 0.65,
      roughness: 0.15,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });
    const seatMat = new THREE.MeshStandardMaterial({
      color: 0x285f70,
      roughness: 0.85,
    });

    const L = spec.lengthM;
    const W = spec.widthM;

    // Chassis underframe
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.3, L), frameMat);
    frame.position.set(0, 1.24, 0);
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.group.add(frame);

    // Interior floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.24, 0.12, L - 0.4),
      new THREE.MeshStandardMaterial({ color: 0x5c5348, roughness: 0.9 })
    );
    floor.position.set(0, 1.44, 0);
    this.group.add(floor);

    // Underbody battery / brake boxes
    const underBox = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 3.2), frameMat);
    underBox.position.set(0, 0.92, 0);
    this.group.add(underBox);

    // Lower blue body panels (both sides)
    for (const side of [-1, 1]) {
      const lowerWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.96, L - 0.2),
        bodyBlue
      );
      lowerWall.position.set(side * (W / 2 - 0.07), 1.92, 0);
      lowerWall.castShadow = true;
      lowerWall.receiveShadow = true;
      this.group.add(lowerWall);

      // Red accent belt stripe
      const belt = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, L - 0.18),
        stripeRed
      );
      belt.position.set(side * (W / 2 - 0.07), 2.36, 0);
      this.group.add(belt);

      // Cream upper window band posts (creates openable window bays)
      const pillarZ = [-8.4, -6.2, -4.0, -1.8, 0.4, 2.6, 4.8, 7.0, 8.4];
      for (const pz of pillarZ) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.02, pz === -8.4 || pz === 8.4 ? 1.0 : 0.48),
          bodyCream
        );
        pillar.position.set(side * (W / 2 - 0.07), 2.92, pz);
        pillar.castShadow = true;
        this.group.add(pillar);
      }

      // Header band above windows
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.34, L - 0.2),
        bodyBlue
      );
      header.position.set(side * (W / 2 - 0.07), 3.45, 0);
      this.group.add(header);

      // Continuous glass strip recessed inside pillars
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.4, 0.88), windowMat);
      glass.position.set(side * (W / 2 - 0.11), 2.92, 0);
      glass.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(glass);
    }

    // End walls & gangway bellows
    for (const end of [-1, 1]) {
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(W, 2.32, 0.22), bodyBlue);
      endWall.position.set(0, 2.48, end * (L / 2 - 0.11));
      endWall.castShadow = true;
      this.group.add(endWall);

      const gangway = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.05, 0.56), frameMat);
      gangway.position.set(0, 2.42, end * (L / 2 + 0.22));
      this.group.add(gangway);

      const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.65), frameMat);
      coupler.position.set(0, 1.02, end * (L / 2 + 0.38));
      this.group.add(coupler);
    }

    // Curved-look arched roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.24, L + 0.1), roofMat);
    roof.position.set(0, 3.68, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    this.group.add(roof);

    const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(W - 0.65, 0.18, L - 0.1), roofMat);
    roofCrown.position.set(0, 3.84, 0);
    this.group.add(roofCrown);

    // Interior warm ceiling light strip + soft interior bounce light
    const ceilingGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.06, L - 2.2),
      new THREE.MeshBasicMaterial({ color: 0xfff2cf })
    );
    ceilingGlow.position.set(0, 3.52, 0);
    this.group.add(ceilingGlow);

    const interiorLight = new THREE.PointLight(0xffe7b8, 2.2, 18, 1.3);
    interiorLight.position.set(0, 3.25, 0);
    this.group.add(interiorLight);

    // Interior facing passenger seats (pairs left and right with steel pedestals)
    for (let z = -6.8; z <= 6.8; z += 1.7) {
      for (const side of [-1, 1]) {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.48), seatMat);
        cushion.position.set(side * 0.85, 1.86, z);
        this.group.add(cushion);

        const back = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 0.1), seatMat);
        back.position.set(side * 0.85, 2.18, z - 0.2);
        this.group.add(back);

        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.34), frameMat);
        leg.position.set(side * 0.58, 1.64, z);
        this.group.add(leg);

        const wallLeg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.34), frameMat);
        wallLeg.position.set(side * 1.16, 1.64, z);
        this.group.add(wallLeg);
      }
    }

    // Rear red tail lamps
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff1f14,
      emissiveIntensity: 2.0,
    });
    for (const sx of [-0.95, 0.95]) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), tailMat);
      lamp.position.set(sx, 2.05, L / 2 + 0.02);
      this.group.add(lamp);
    }

    // Bogies (2 × 2-axle broad gauge trucks)
    for (const bz of [-6.0, 6.0]) {
      this.buildBogie(bz, frameMat);
    }
  }

  private buildBogie(centerZ: number, frameMat: THREE.Material): void {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0.72, centerZ);

    for (const side of [-1, 1]) {
      const sf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 2.65), frameMat);
      sf.position.set(side * 1.05, 0.06, 0);
      bogie.add(sf);
    }

    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x4b5259,
      metalness: 0.8,
      roughness: 0.38,
    });

    for (const az of [-0.92, 0.92]) {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(0, -0.04, az);

      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 1.88, 8),
        frameMat
      );
      axle.rotation.z = Math.PI / 2;
      axleGroup.add(axle);

      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.13, 16),
          wheelMat
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * 0.84, 0, 0);
        axleGroup.add(wheel);
      }
      this.wheels.push(axleGroup);
      bogie.add(axleGroup);
    }
    this.group.add(bogie);
  }

  public updateVisuals(dt: number, speedMs: number): void {
    this.wheelAngle -= (speedMs / 0.45) * dt;
    for (const w of this.wheels) {
      w.rotation.x = this.wheelAngle;
    }
  }
}
