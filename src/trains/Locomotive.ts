import * as THREE from 'three';
import type { LocomotiveSpec } from '../core/types';

/**
 * Procedural 3D model of the Sri Lanka Railways Class M2 (EMD G12)
 * diesel-electric locomotive with SLR dark blue / light blue / silver / yellow livery,
 * rotating (A1A)(A1A) bogies, detailed cab interior, twin headlamps, and exhaust plume.
 * Local orientation: +Z is REAR (toward carriage), -Z is FRONT (direction of travel).
 */
export class Locomotive {
  public readonly spec: LocomotiveSpec;
  public readonly group = new THREE.Group();
  public readonly cabCameraAnchor = new THREE.Vector3(0.55, 2.75, -1.55);
  public readonly cabLookAnchor = new THREE.Vector3(0.15, 2.5, -16);

  private readonly wheels: THREE.Object3D[] = [];
  private readonly fanRotors: THREE.Object3D[] = [];
  private readonly headlightMats: THREE.MeshStandardMaterial[] = [];
  private readonly tailLightMats: THREE.MeshStandardMaterial[] = [];
  private readonly headlightSpot: THREE.SpotLight;
  private readonly headlightTarget = new THREE.Object3D();
  private readonly cabThrottleLever: THREE.Object3D;
  private readonly cabBrakeLever: THREE.Object3D;
  private readonly exhaustPuffs: { mesh: THREE.Mesh; age: number; life: number; vx: number; vy: number; vz: number }[] = [];
  private readonly smokeMat: THREE.MeshBasicMaterial;
  private wheelAngle = 0;

  constructor(spec: LocomotiveSpec) {
    this.spec = spec;
    this.group.name = 'locomotive-class-m2';

    const liveryDarkBlue = new THREE.MeshStandardMaterial({
      color: 0x0f3b6e,
      metalness: 0.35,
      roughness: 0.36,
    });
    const liveryLightBlue = new THREE.MeshStandardMaterial({
      color: 0x2c82c9,
      metalness: 0.32,
      roughness: 0.38,
    });
    const liverySilver = new THREE.MeshStandardMaterial({
      color: 0xd0d7df,
      metalness: 0.58,
      roughness: 0.32,
    });
    const liveryYellow = new THREE.MeshStandardMaterial({
      color: 0xf2b705,
      metalness: 0.2,
      roughness: 0.42,
    });
    const frameBlack = new THREE.MeshStandardMaterial({
      color: 0x20252b,
      metalness: 0.65,
      roughness: 0.55,
    });
    const roofGrey = new THREE.MeshStandardMaterial({
      color: 0x5c646d,
      metalness: 0.4,
      roughness: 0.68,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x89b7d4,
      metalness: 0.85,
      roughness: 0.12,
      transparent: true,
      opacity: 0.46,
    });
    const railRed = new THREE.MeshStandardMaterial({
      color: 0xb72c2c,
      metalness: 0.25,
      roughness: 0.5,
    });

    // === UNDERFRAME & WALKWAY DECK ===
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(2.92, 0.32, spec.lengthM),
      frameBlack
    );
    deck.position.set(0, 1.32, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.group.add(deck);

    // Side walkway sill stripes (iconic yellow band)
    for (const side of [-1, 1]) {
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.14, spec.lengthM - 0.1),
        liveryYellow
      );
      sill.position.set(side * 1.46, 1.32, 0);
      this.group.add(sill);
    }

    // Fuel tank + air brake reservoirs beneath center
    const fuelTank = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.72, 3.6),
      frameBlack
    );
    fuelTank.position.set(0, 0.84, 0.1);
    fuelTank.castShadow = true;
    this.group.add(fuelTank);

    for (const side of [-1, 1]) {
      const res = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 2.2, 12),
        roofGrey
      );
      res.rotation.x = Math.PI / 2;
      res.position.set(side * 1.06, 1.02, 0.1);
      this.group.add(res);
    }

    // Front & rear buffer beams + cowcatcher (pilot) + couplers
    for (const end of [-1, 1]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(2.94, 0.52, 0.28),
        railRed
      );
      beam.position.set(0, 1.12, end * (spec.lengthM / 2 + 0.08));
      beam.castShadow = true;
      this.group.add(beam);

      // Yellow chevron stripe on buffer beam
      const hazard = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.18, 0.05),
        liveryYellow
      );
      hazard.position.set(0, 1.12, end * (spec.lengthM / 2 + 0.23));
      this.group.add(hazard);

      // Coupler knuckle
      const coupler = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.26, 0.65),
        frameBlack
      );
      coupler.position.set(0, 1.02, end * (spec.lengthM / 2 + 0.42));
      this.group.add(coupler);

      // Buffers
      for (const side of [-1, 1]) {
        const shank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.45, 10),
          frameBlack
        );
        shank.rotation.x = Math.PI / 2;
        shank.position.set(side * 0.92, 1.12, end * (spec.lengthM / 2 + 0.36));
        this.group.add(shank);

        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12),
          frameBlack
        );
        pad.rotation.x = Math.PI / 2;
        pad.position.set(side * 0.92, 1.12, end * (spec.lengthM / 2 + 0.58));
        this.group.add(pad);
      }

      // Cowcatcher on front end (-1)
      if (end === -1) {
        const plow = new THREE.Mesh(
          new THREE.BoxGeometry(2.55, 0.46, 0.38),
          frameBlack
        );
        plow.position.set(0, 0.64, -spec.lengthM / 2 - 0.18);
        plow.rotation.x = 0.32;
        plow.castShadow = true;
        this.group.add(plow);
      }
    }

    // === BOGIES: (A1A)(A1A) — two 3-axle trucks ===
    for (const bogieZ of [-3.95, 3.95]) {
      this.buildBogie(bogieZ, frameBlack);
    }

    // === SHORT NOSE (-Z front hood) ===
    const noseLower = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.95, 2.35),
      liveryDarkBlue
    );
    noseLower.position.set(0, 1.94, -4.95);
    noseLower.castShadow = true;
    this.group.add(noseLower);

    const noseBand = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.22, 2.38),
      liveryYellow
    );
    noseBand.position.set(0, 2.18, -4.95);
    this.group.add(noseBand);

    const noseTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.26, 2.35),
      liveryLightBlue
    );
    noseTop.position.set(0, 2.52, -4.95);
    noseTop.castShadow = true;
    this.group.add(noseTop);

    // Classic angled front grill / number emblem
    const grill = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.56, 0.08),
      liverySilver
    );
    grill.position.set(0, 1.92, -6.14);
    this.group.add(grill);

    // === DRIVER CAB ===
    const cabBackWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.78, 2.25, 0.18),
      liveryDarkBlue
    );
    cabBackWall.position.set(0, 2.58, -0.55);
    cabBackWall.castShadow = true;
    this.group.add(cabBackWall);

    // Cab lower skirts (below windows)
    for (const side of [-1, 1]) {
      const sideLower = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 1.15, 3.25),
        liveryDarkBlue
      );
      sideLower.position.set(side * 1.32, 2.02, -2.18);
      sideLower.castShadow = true;
      this.group.add(sideLower);

      const stripeY = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 3.27),
        liveryYellow
      );
      stripeY.position.set(side * 1.32, 2.18, -2.18);
      this.group.add(stripeY);

      const stripeLB = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.34, 3.26),
        liveryLightBlue
      );
      stripeLB.position.set(side * 1.32, 2.44, -2.18);
      this.group.add(stripeLB);

      // Side cab window frame & glass
      const pillarF = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 1.1, 0.22),
        liveryDarkBlue
      );
      pillarF.position.set(side * 1.32, 3.12, -3.7);
      this.group.add(pillarF);

      const sideGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.85, 2.5),
        glassMat
      );
      sideGlass.position.set(side * 1.33, 3.12, -2.2);
      this.group.add(sideGlass);
    }

    // Cab front lower wall + windshield mullions + glass
    const cabFrontLower = new THREE.Mesh(
      new THREE.BoxGeometry(2.78, 1.12, 0.16),
      liveryDarkBlue
    );
    cabFrontLower.position.set(0, 2.02, -3.76);
    this.group.add(cabFrontLower);

    const centerMullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.05, 0.16),
      liveryDarkBlue
    );
    centerMullion.position.set(0, 3.1, -3.76);
    this.group.add(centerMullion);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.92, 0.05),
      glassMat
    );
    windshield.position.set(0, 3.12, -3.75);
    this.group.add(windshield);

    // Cab sun visor & roof arch
    const cabRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.92, 0.26, 3.55),
      roofGrey
    );
    cabRoof.position.set(0, 3.74, -2.15);
    cabRoof.castShadow = true;
    this.group.add(cabRoof);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(2.74, 0.08, 0.42),
      liveryDarkBlue
    );
    visor.position.set(0, 3.62, -3.96);
    visor.rotation.x = 0.22;
    this.group.add(visor);

    // Cab interior desk + levers (visible in Driver Cab Camera!)
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.85, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x4b635b, roughness: 0.7 })
    );
    desk.position.set(0, 2.05, -3.22);
    this.group.add(desk);

    const consolePanel = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.18, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x313b40, roughness: 0.5 })
    );
    consolePanel.position.set(0, 2.52, -3.32);
    consolePanel.rotation.x = -0.35;
    this.group.add(consolePanel);

    const cabFill = new THREE.PointLight(0xffefd6, 1.8, 7, 1.4);
    cabFill.position.set(0, 3.35, -2.5);
    this.group.add(cabFill);

    // Canvas-textured analogue speedometer & vacuum brake dial strip on desk
    const gaugeTex = this.createCabGaugePanelTexture();
    const gaugePanel = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 0.28),
      new THREE.MeshBasicMaterial({ map: gaugeTex })
    );
    gaugePanel.position.set(0.28, 2.62, -3.11);
    gaugePanel.rotation.x = -0.45;
    this.group.add(gaugePanel);

    // Driver seat behind desk
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.85 });
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.55, 8), frameBlack);
    seatPost.position.set(0.58, 1.72, -1.9);
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.48), seatMat);
    seatCushion.position.set(0.58, 2.02, -1.9);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.1), seatMat);
    seatBack.position.set(0.58, 2.34, -1.68);
    this.group.add(seatPost, seatCushion, seatBack);

    // Windshield wipers
    for (const wx of [-0.62, 0.62]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.03), frameBlack);
      wiper.position.set(wx, 3.05, -3.81);
      wiper.rotation.z = wx < 0 ? 0.24 : -0.24;
      this.group.add(wiper);
    }

    // Cab side rear-view mirrors
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), frameBlack);
      arm.position.set(side * 1.54, 3.18, -3.55);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.16), liverySilver);
      mirror.position.set(side * 1.66, 3.18, -3.55);
      this.group.add(arm, mirror);
    }

    // Front cab brow number board ("M2 569")
    const browTex = this.createNumberBoardTexture('M2 · 569');
    const browBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.22),
      new THREE.MeshBasicMaterial({ map: browTex })
    );
    browBoard.position.set(0, 3.68, -3.86);
    browBoard.rotation.y = Math.PI;
    this.group.add(browBoard);

    // Interactive cab levers
    this.cabThrottleLever = new THREE.Group();
    this.cabThrottleLever.position.set(0.32, 2.48, -3.05);
    const tStick = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.34, 0.04),
      liverySilver
    );
    tStick.position.y = 0.17;
    const tKnob = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.06),
      liveryYellow
    );
    tKnob.position.y = 0.34;
    this.cabThrottleLever.add(tStick, tKnob);
    this.group.add(this.cabThrottleLever);

    this.cabBrakeLever = new THREE.Group();
    this.cabBrakeLever.position.set(0.76, 2.48, -3.05);
    const bStick = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.34, 0.04),
      liverySilver
    );
    bStick.position.y = 0.17;
    const bKnob = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.06),
      railRed
    );
    bKnob.position.y = 0.34;
    this.cabBrakeLever.add(bStick, bKnob);
    this.group.add(this.cabBrakeLever);

    // Twin air horns on cab roof
    for (const hx of [-0.42, 0.42]) {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.55, 10),
        liveryYellow
      );
      horn.rotation.x = Math.PI / 2;
      horn.position.set(hx, 3.94, -3.35);
      this.group.add(horn);
    }

    // === LONG HOOD (engine room behind cab, +Z) ===
    const hoodLen = 6.95;
    const hoodZ = 2.95;

    const hoodBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.92, hoodLen),
      liveryDarkBlue
    );
    hoodBase.position.set(0, 1.94, hoodZ);
    hoodBase.castShadow = true;
    this.group.add(hoodBase);

    const hoodYellow = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.2, hoodLen + 0.02),
      liveryYellow
    );
    hoodYellow.position.set(0, 2.22, hoodZ);
    this.group.add(hoodYellow);

    const hoodSilver = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 0.46, hoodLen + 0.01),
      liverySilver
    );
    hoodSilver.position.set(0, 2.55, hoodZ);
    hoodSilver.castShadow = true;
    this.group.add(hoodSilver);

    const hoodUpper = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.72, hoodLen),
      liveryLightBlue
    );
    hoodUpper.position.set(0, 3.14, hoodZ);
    hoodUpper.castShadow = true;
    this.group.add(hoodUpper);

    const hoodRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.04, 0.18, hoodLen + 0.08),
      roofGrey
    );
    hoodRoof.position.set(0, 3.57, hoodZ);
    hoodRoof.castShadow = true;
    this.group.add(hoodRoof);

    // Side radiator intake grilles + SLR-inspired nameplate
    const plateTex = this.createSidePlateTexture('CLASS M2 · 569', 'ONTARIO');
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35, metalness: 0.35 });
    for (const side of [-1, 1]) {
      const grille = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.56, 2.6),
        frameBlack
      );
      grille.position.set(side * 0.98, 3.15, 4.4);
      this.group.add(grille);

      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.42), plateMat);
      plate.position.set(side * 0.985, 2.55, 2.5);
      plate.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(plate);

      // Walkway tubular handrails
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, hoodLen + 0.4, 6),
        liveryYellow
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * 1.38, 2.38, hoodZ);
      this.group.add(rail);

      for (let pz = -0.3; pz <= 6.2; pz += 1.62) {
        const stanchion = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.92, 6),
          liveryYellow
        );
        stanchion.position.set(side * 1.38, 1.92, pz);
        this.group.add(stanchion);
      }
    }

    // Roof exhaust stack + cooling fan shrouds
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.42, 12),
      frameBlack
    );
    exhaust.position.set(0, 3.82, 1.15);
    this.group.add(exhaust);

    for (const fanZ of [3.5, 5.1]) {
      const shroud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.6, 0.16, 16),
        frameBlack
      );
      shroud.position.set(0, 3.72, fanZ);
      this.group.add(shroud);

      const blades = new THREE.Group();
      blades.position.set(0, 3.78, fanZ);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.02, 0.14),
          liverySilver
        );
        blade.rotation.y = (i * Math.PI) / 4;
        blades.add(blade);
      }
      this.fanRotors.push(blades);
      this.group.add(blades);
    }

    // === HEADLAMPS & DYNAMIC SPOTLIGHT ===
    const makeLamp = (x: number, y: number, z: number, colorHex: number, isTail: boolean) => {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: isTail ? 0.25 : 2.2,
        roughness: 0.15,
      });
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), mat);
      lamp.position.set(x, y, z);
      if (z < 0) lamp.rotation.y = Math.PI;
      this.group.add(lamp);
      if (isTail) {
        this.tailLightMats.push(mat);
      } else {
        this.headlightMats.push(mat);
      }
    };

    // High central headlamp on cab brow + twin low nose headlamps
    makeLamp(0, 3.48, -3.86, 0xfff3cf, false);
    makeLamp(-0.56, 1.72, -6.16, 0xfff1c1, false);
    makeLamp(0.56, 1.72, -6.16, 0xfff1c1, false);

    // Subtle rear marker lamps
    makeLamp(-0.62, 1.62, 6.46, 0xff3b30, true);
    makeLamp(0.62, 1.62, 6.46, 0xff3b30, true);

    this.headlightSpot = new THREE.SpotLight(0xfff1c9, 35, 110, Math.PI / 7.5, 0.5, 1.2);
    this.headlightSpot.position.set(0, 2.9, -4.1);
    this.headlightTarget.position.set(0, 0.4, -36);
    this.group.add(this.headlightSpot, this.headlightTarget);
    this.headlightSpot.target = this.headlightTarget;

    // === EXHAUST SMOKE PUFFS ===
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: 0x3b3f44,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const puffGeo = new THREE.SphereGeometry(0.28, 7, 7);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(puffGeo, this.smokeMat.clone());
      m.position.set(0, 4.05, 1.15);
      m.visible = false;
      this.group.add(m);
      this.exhaustPuffs.push({
        mesh: m,
        age: i * 0.14,
        life: 1.6,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 1.4 + Math.random() * 0.8,
        vz: 0.8 + Math.random() * 0.6,
      });
    }
  }

  private buildBogie(centerZ: number, frameMat: THREE.Material): void {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0.72, centerZ);

    // Side frames spanning 3 axles (broad gauge 1.676 m)
    for (const side of [-1, 1]) {
      const sideFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.42, 3.65),
        frameMat
      );
      sideFrame.position.set(side * 1.06, 0.08, 0);
      sideFrame.castShadow = true;
      bogie.add(sideFrame);
    }

    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x4b5259,
      metalness: 0.82,
      roughness: 0.36,
    });
    const flangeMat = new THREE.MeshStandardMaterial({
      color: 0x6f7780,
      metalness: 0.88,
      roughness: 0.28,
    });

    // 3 axles per (A1A) truck
    for (const az of [-1.22, 0, 1.22]) {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(0, -0.02, az);

      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.9, 10),
        frameMat
      );
      axle.rotation.z = Math.PI / 2;
      axleGroup.add(axle);

      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.47, 0.47, 0.14, 18),
          wheelMat
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * 0.84, 0, 0);
        wheel.castShadow = true;
        axleGroup.add(wheel);

        const flange = new THREE.Mesh(
          new THREE.CylinderGeometry(0.51, 0.51, 0.03, 18),
          flangeMat
        );
        flange.rotation.z = Math.PI / 2;
        flange.position.set(side * 0.77, 0, 0);
        axleGroup.add(flange);
      }

      // Coil spring packs & journal axleboxes on side frame
      for (const side of [-1, 1]) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.24, 0.24),
          frameMat
        );
        box.position.set(side * 1.15, -0.02, az);
        bogie.add(box);
      }

      this.wheels.push(axleGroup);
      bogie.add(axleGroup);
    }

    // Secondary suspension coil springs between axles
    const springMat = new THREE.MeshStandardMaterial({
      color: 0x3b4248,
      metalness: 0.72,
      roughness: 0.42,
    });
    for (const side of [-1, 1]) {
      for (const sz of [-0.62, 0.62]) {
        const spring = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10),
          springMat
        );
        spring.position.set(side * 1.06, 0.32, sz);
        bogie.add(spring);
      }
      // Corner step footboard for crew access
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.05, 0.55),
        frameMat
      );
      step.position.set(side * 1.24, -0.14, centerZ < 0 ? -1.85 : 1.85);
      bogie.add(step);
    }

    this.group.add(bogie);
  }

  private createCabGaugePanelTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1d2428';
      ctx.fillRect(0, 0, 512, 96);
      const drawDial = (cx: number, label: string, color: string, needleRad: number) => {
        ctx.fillStyle = '#0e1418';
        ctx.beginPath();
        ctx.arc(cx, 46, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6c7a86';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, 46, 25, Math.PI * 0.75, Math.PI * 2.25);
        ctx.stroke();
        ctx.strokeStyle = '#f2b705';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, 46);
        ctx.lineTo(cx + Math.cos(needleRad) * 23, 46 + Math.sin(needleRad) * 23);
        ctx.stroke();
        ctx.fillStyle = '#cfd8df';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, 88);
      };
      drawDial(90, 'SPEED', '#35e06a', -2.1);
      drawDial(210, 'VACUUM', '#58b8ff', -0.9);
      drawDial(330, 'AMPS', '#f2b705', -1.8);
      drawDial(430, 'TEMP', '#ff594d', -1.2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createNumberBoardTexture(text: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#111518';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#f2b705';
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, 250, 58);
      ctx.fillStyle = '#f8f9fa';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 34);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createSidePlateTexture(line1: string, line2: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f3b6e';
      ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = '#f2b705';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, 504, 88);
      ctx.fillStyle = '#f2b705';
      ctx.font = 'bold 34px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line1, 256, 36);
      ctx.fillStyle = '#e6edf3';
      ctx.font = '600 20px monospace';
      ctx.fillText(line2, 256, 70);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  public updateVisuals(
    dt: number,
    speedMs: number,
    throttleRatio: number,
    brakeRatio: number,
    headlightsOn: boolean,
    reverser: number
  ): void {
    // Rotate wheelsets accurately: omega = v / r (r = 0.47 m)
    this.wheelAngle -= (speedMs / 0.47) * dt;
    for (const w of this.wheels) {
      w.rotation.x = this.wheelAngle;
    }

    // Rotate roof cooling fans with throttle
    const fanSpeed = 2.0 + throttleRatio * 10.0;
    for (const fan of this.fanRotors) {
      fan.rotation.y += fanSpeed * dt;
    }

    // Animate cab levers
    this.cabThrottleLever.rotation.x = -0.5 + throttleRatio * 1.1;
    this.cabBrakeLever.rotation.x = -0.45 + brakeRatio * 1.15;

    // Headlight & tail light states
    const beamActive = headlightsOn;
    this.headlightSpot.visible = beamActive;
    for (const m of this.headlightMats) {
      m.emissiveIntensity = beamActive ? 2.8 : 0.08;
    }
    for (const m of this.tailLightMats) {
      m.emissiveIntensity = reverser < 0 ? 2.2 : 0.35;
    }

    // Exhaust plume scaled by diesel throttle
    const intensity = 0.12 + throttleRatio * 0.88;
    for (const puff of this.exhaustPuffs) {
      puff.age += dt * (0.75 + throttleRatio * 0.9);
      if (puff.age >= puff.life) {
        puff.age = 0;
        puff.mesh.position.set(0, 4.02, 1.15);
        puff.vx = (Math.random() - 0.5) * 0.35;
        puff.vy = 1.6 + throttleRatio * 1.9;
        puff.vz = 0.4 + Math.min(3.5, Math.abs(speedMs) * 0.18);
      }
      const p = puff.age / puff.life;
      puff.mesh.visible = true;
      puff.mesh.position.x += puff.vx * dt;
      puff.mesh.position.y += puff.vy * dt * (1 - p * 0.45);
      puff.mesh.position.z += puff.vz * dt;
      const scale = 0.45 + p * (1.2 + throttleRatio * 1.3);
      puff.mesh.scale.setScalar(scale);
      const mat = puff.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(p * Math.PI) * (0.28 * intensity);
    }
  }
}
