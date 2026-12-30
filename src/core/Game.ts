import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { CameraManager } from '../camera/CameraManager';
import { GamepadControls } from '../controls/GamepadControls';
import { KeyboardControls } from '../controls/KeyboardControls';
import { MobileControls } from '../controls/MobileControls';
import { MissionManager } from '../gameplay/MissionManager';
import { ACHIEVEMENTS, ScoreManager } from '../gameplay/ScoreManager';
import {
  CLASS_M2_SPEC,
  PASSENGER_CARRIAGE_SPEC,
  getRouteById,
} from '../railway/RouteData';
import { validateRoute } from '../railway/RouteValidator';
import { SignalSystem } from '../railway/SignalSystem';
import { StationBuilder } from '../railway/Station';
import { Timetable } from '../railway/Timetable';
import { TrackNetwork } from '../railway/TrackNetwork';
import { SaveManager } from '../save/SaveManager';
import { Train } from '../trains/Train';
import { TrainController } from '../trains/TrainController';
import { DriverHUD } from '../ui/DriverHUD';
import { MainMenu } from '../ui/MainMenu';
import { PauseMenu } from '../ui/PauseMenu';
import { SettingsUI } from '../ui/Settings';
import { DayNight } from '../world/DayNight';
import { Environment } from '../world/Environment';
import { Terrain } from '../world/Terrain';
import { Weather } from '../world/Weather';
import { AssetManager } from './AssetManager';
import { GameLoop } from './GameLoop';
import { SceneManager } from './SceneManager';
import type {
  GameMode,
  GameSettings,
  PerformanceMetrics,
  RouteDefinition,
  TrainTelemetry,
} from './types';

type AppState = 'menu' | 'playing' | 'paused';

export class Game {
  private readonly root: HTMLElement;
  private readonly saveManager = new SaveManager();
  private readonly assets = new AssetManager();
  private readonly audio = new AudioManager();
  private readonly controller = new TrainController();
  private readonly missions = new MissionManager();

  private settings!: GameSettings;
  private activeRoute!: RouteDefinition;
  private sceneManager!: SceneManager;
  private network!: TrackNetwork;
  private signals!: SignalSystem;
  private stations!: StationBuilder;
  private timetable!: Timetable;
  private terrain!: Terrain;
  private environment!: Environment;
  private dayNight!: DayNight;
  private weather!: Weather;
  private train!: Train;
  private cameraManager!: CameraManager;
  private keyboard!: KeyboardControls;
  private gamepad!: GamepadControls;
  private scoreManager!: ScoreManager;

  private mainMenu!: MainMenu;
  private driverHud!: DriverHUD;
  private mobileControls!: MobileControls;
  private settingsUi!: SettingsUI;
  private pauseMenu!: PauseMenu;
  private loop!: GameLoop;

  private appState: AppState = 'menu';
  private simTimeS = 0;
  private lastSpadCount = 0;
  private menuOrbitAngle = 0.58;
  private hudThrottleAccum = 0;
  private lastTelemetry!: TrainTelemetry;

  // Performance monitoring
  private loadTimeMs = 0;
  private fpsFrames = 0;
  private fpsAccumS = 0;
  private currentFps = 60;
  private worldGroup: THREE.Group | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  public async init(): Promise<void> {
    const startMs = performance.now();
    const saveData = await this.saveManager.init();
    this.settings = { ...saveData.settings };
    this.scoreManager = new ScoreManager(saveData.unlockedAchievements);

    this.assets.register({
      id: 'slr-class-m2',
      type: 'model',
      path: 'procedural://locomotives/class-m2',
      loaded: true,
    });

    const viewport = document.createElement('div');
    viewport.className = 'viewport';
    this.root.appendChild(viewport);

    this.sceneManager = new SceneManager(viewport, this.settings.graphicsQuality);
    this.dayNight = new DayNight(this.sceneManager.scene, this.settings.graphicsQuality);
    this.weather = new Weather();
    this.weather.setCondition(this.settings.weather);
    this.sceneManager.scene.add(this.weather.group);

    // Camera
    const size = this.sceneManager.resize();
    this.cameraManager = new CameraManager(
      size.width / Math.max(1, size.height),
      this.sceneManager.renderer.domElement
    );

    // Audio defaults
    this.audio.setEnabled(this.settings.soundEnabled);
    this.audio.setVolume(this.settings.masterVolume);

    // Controls
    this.keyboard = new KeyboardControls({
      onThrottleAdjust: (d) => this.controller.adjustThrottle(d),
      onBrakeAdjust: (d) => this.controller.adjustBrake(d),
      onReverserStep: (dir) => {
        const ok = this.controller.cycleReverser(dir, this.train.physics.getSpeedKmh());
        if (!ok) this.driverHud.showToast('Stop the train before changing reverser.', 'warn');
      },
      onHornChange: (active) => {
        this.audio.unlock();
        this.controller.setHorn(active);
      },
      onToggleHeadlights: () => this.controller.toggleHeadlights(),
      onEmergencyBrake: () => {
        this.controller.toggleEmergencyBrake();
        this.driverHud.showToast(
          this.controller.getState().emergencyBrake
            ? 'Emergency brake applied!'
            : 'Emergency brake released.',
          this.controller.getState().emergencyBrake ? 'warn' : 'info'
        );
      },
      onCycleCamera: () => {
        this.cameraManager.cycleMode(this.train.physics.getDistanceM());
        this.driverHud.showToast(`Camera: ${this.cameraManager.getModeLabel()}`, 'info');
      },
      onSetCamera: (mode) => {
        this.cameraManager.setMode(mode, this.train.physics.getDistanceM());
      },
      onTogglePause: () => {
        if (this.appState === 'playing') this.pause();
        else if (this.appState === 'paused') this.resume();
      },
    });

    this.gamepad = new GamepadControls({
      onThrottleAdjust: (d) => this.controller.adjustThrottle(d),
      onBrakeAdjust: (d) => this.controller.adjustBrake(d),
      onHornChange: (active) => this.controller.setHorn(active),
      onCycleCamera: () => this.cameraManager.cycleMode(this.train.physics.getDistanceM()),
      onEmergencyBrake: () => this.controller.toggleEmergencyBrake(),
    });

    // UI components
    this.mainMenu = new MainMenu({
      onStartMode: (mode) => this.startSession(mode),
      onSelectRoute: (routeId) => {
        this.settings.selectedRouteId = routeId;
        this.loadRoute(routeId);
        void this.persistSave();
      },
      onOpenSettings: () => this.settingsUi.show(),
      getPerfMetrics: () => this.getPerformanceMetrics(),
    });
    this.mainMenu.setUnlockedAchievements(this.scoreManager.getUnlocked());

    this.driverHud = new DriverHUD({
      onThrottleChange: (v) => this.controller.setThrottle(v),
      onBrakeChange: (v) => this.controller.setBrake(v),
      onReverserChange: (pos) => {
        const ok = this.controller.setReverser(pos, this.train.physics.getSpeedKmh());
        if (!ok) this.driverHud.showToast('Stop the train before changing reverser.', 'warn');
      },
      onHornChange: (active) => {
        this.audio.unlock();
        this.controller.setHorn(active);
      },
      onToggleHeadlights: () => this.controller.toggleHeadlights(),
      onEmergencyBrake: () => this.controller.toggleEmergencyBrake(),
      onSetCamera: (mode) => this.cameraManager.setMode(mode, this.train.physics.getDistanceM()),
      onCycleCamera: () => this.cameraManager.cycleMode(this.train.physics.getDistanceM()),
      onPause: () => this.pause(),
    });

    this.mobileControls = new MobileControls({
      onThrottleChange: (v) => this.controller.setThrottle(v),
      onBrakeChange: (v) => this.controller.setBrake(v),
      onReverserChange: (pos) => {
        const ok = this.controller.setReverser(pos, this.train.physics.getSpeedKmh());
        if (!ok) this.driverHud.showToast('Stop the train before changing reverser.', 'warn');
      },
      onHornChange: (active) => {
        this.audio.unlock();
        this.controller.setHorn(active);
      },
      onCycleCamera: () => this.cameraManager.cycleMode(this.train.physics.getDistanceM()),
      onEmergencyBrake: () => this.controller.toggleEmergencyBrake(),
    });

    this.settingsUi = new SettingsUI(this.settings, {
      onChange: (next) => this.applySettings(next),
      onClose: () => {
        void this.persistSave();
      },
    });

    this.pauseMenu = new PauseMenu({
      onResume: () => this.resume(),
      onRestart: () => {
        this.pauseMenu.hide();
        this.startSession(this.missions.getMode());
      },
      onOpenSettings: () => this.settingsUi.show(),
      onReturnMainMenu: () => this.returnToMenu(),
    });

    this.root.appendChild(this.driverHud.element);
    this.root.appendChild(this.mobileControls.element);
    this.root.appendChild(this.mainMenu.element);
    this.root.appendChild(this.pauseMenu.element);
    this.root.appendChild(this.settingsUi.element);

    // Load initial route (default: Colombo Fort – Mount Lavinia)
    this.loadRoute(this.settings.selectedRouteId);
    this.applySettings(this.settings);
    this.loadTimeMs = performance.now() - startMs;

    window.addEventListener('resize', this.handleResize);

    // Expose read-only perf getter for automated QA
    (window as unknown as { __CRS_PERF__?: () => PerformanceMetrics }).__CRS_PERF__ = () =>
      this.getPerformanceMetrics();

    this.loop = new GameLoop(
      (dt) => this.fixedUpdate(dt),
      (dt) => this.renderFrame(dt)
    );
    this.loop.start();
  }

  public getPerformanceMetrics(): PerformanceMetrics {
    const info = this.sceneManager.renderer.info;
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return {
      fps: this.currentFps,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      loadTimeMs: this.loadTimeMs,
      heapUsedMb: perfMem ? perfMem.usedJSHeapSize / (1024 * 1024) : null,
    };
  }

  private loadRoute(routeId: string | undefined): void {
    const t0 = performance.now();
    const route = getRouteById(routeId);
    const validation = validateRoute(route);
    if (!validation.valid) {
      console.error('Route validation errors:', validation.errors);
    }

    if (this.worldGroup) {
      this.sceneManager.scene.remove(this.worldGroup);
      this.worldGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    }

    this.activeRoute = route;
    this.worldGroup = new THREE.Group();
    this.worldGroup.name = `route-world-${route.id}`;

    this.network = new TrackNetwork(route);
    this.network.track.buildMeshes(this.settings.graphicsQuality);
    this.worldGroup.add(this.network.track.group);

    this.signals = new SignalSystem(this.network.track);
    this.worldGroup.add(this.signals.group);

    this.stations = new StationBuilder(this.network.track);
    this.worldGroup.add(this.stations.group);

    this.timetable = new Timetable(route);

    this.terrain = new Terrain(this.network.track);
    this.worldGroup.add(this.terrain.group);

    this.environment = new Environment(this.network.track, this.settings.graphicsQuality);
    this.worldGroup.add(this.environment.group);

    const startDistM = route.stations[0].distanceM + 2;
    this.train = new Train(
      CLASS_M2_SPEC,
      [PASSENGER_CARRIAGE_SPEC],
      this.network.track,
      startDistM
    );
    this.worldGroup.add(this.train.group);
    this.signals.reset(startDistM);

    this.sceneManager.scene.add(this.worldGroup);
    this.cameraManager.setMode('chase', startDistM);
    this.mainMenu.setActiveRoute(route);

    this.dayNight.update(
      this.settings.timeOfDayHours,
      this.settings.weather,
      this.train.locomotive.group.position
    );
    this.lastTelemetry = this.buildTelemetry(0, 0, 0, 0, 5.0, 8.5, 0, 0, false, false, 0);
    this.loadTimeMs = performance.now() - t0;
  }

  private readonly handleResize = (): void => {
    const size = this.sceneManager.resize();
    this.cameraManager.resize(size.width, size.height);
    this.syncMobileVisibility();
  };

  private shouldShowMobileControls(): boolean {
    if (this.settings.showMobileControls === 'always') return true;
    if (this.settings.showMobileControls === 'hidden') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
  }

  private syncMobileVisibility(): void {
    const show = this.appState === 'playing' && this.shouldShowMobileControls();
    this.driverHud.setMobileMode(this.shouldShowMobileControls());
    const ctrl = this.controller.getState();
    this.mobileControls.sync(
      ctrl.throttle,
      ctrl.brake,
      ctrl.reverser,
      show,
      this.settings.mobileSwapSides
    );
  }

  private applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.sceneManager.applyQuality(next.graphicsQuality);
    this.dayNight.applyQuality(next.graphicsQuality);
    this.weather.setCondition(next.weather);
    this.audio.setEnabled(next.soundEnabled);
    this.audio.setVolume(next.masterVolume);
    this.driverHud.setOpacity(next.hudOpacity);
    this.syncMobileVisibility();
  }

  private startSession(mode: GameMode): void {
    this.audio.unlock();
    this.missions.startMode(mode);
    const startDistM = this.activeRoute.stations[0].distanceM + 2;
    this.controller.reset();
    this.train.reset(this.network.track, startDistM);
    this.signals.reset(startDistM);
    this.timetable.reset();
    this.scoreManager.resetRun();
    this.lastSpadCount = 0;

    this.appState = 'playing';
    this.mainMenu.hide();
    this.pauseMenu.hide();
    this.driverHud.show();
    this.keyboard.setEnabled(true);
    this.cameraManager.setMode('chase', startDistM);
    this.syncMobileVisibility();

    this.driverHud.showToast(
      mode === 'timetable'
        ? `Departing ${this.activeRoute.stations[0].name} — Release brake (A), apply throttle (W).`
        : `Free Drive (${this.activeRoute.name}) — Press C to switch cameras.`,
      'info'
    );
  }

  private pause(): void {
    this.appState = 'paused';
    this.keyboard.setEnabled(false);
    this.audio.update(0, 0, 0, false, false, true);
    this.mobileControls.sync(0, 0, 0, false, this.settings.mobileSwapSides);
    this.pauseMenu.show({
      distanceKm: this.scoreManager.getDistanceKm(),
      score: this.scoreManager.getScore(),
      stationsServed: this.timetable.getServedCount(),
      spadCount: this.signals.getSpadCount(),
    });
  }

  private resume(): void {
    this.audio.unlock();
    this.appState = 'playing';
    this.pauseMenu.hide();
    this.keyboard.setEnabled(true);
    this.syncMobileVisibility();
  }

  private returnToMenu(): void {
    this.appState = 'menu';
    this.keyboard.setEnabled(false);
    this.audio.update(0, 0, 0, false, false, true);
    this.pauseMenu.hide();
    this.driverHud.hide();
    this.mobileControls.sync(0, 0, 0, false, this.settings.mobileSwapSides);
    this.mainMenu.setUnlockedAchievements(this.scoreManager.getUnlocked());
    this.mainMenu.show();
    void this.persistSave();
  }

  private fixedUpdate(dt: number): void {
    this.simTimeS += dt;
    this.terrain.update(dt, this.settings.graphicsQuality);

    if (this.appState === 'menu') {
      // Showcase camera positioned on the ocean side looking toward the locomotive & station
      const oceanSign = this.activeRoute.oceanSide === 'right' ? 1 : -1;
      this.menuOrbitAngle += dt * 0.08;
      const locoPos = this.train.locomotive.group.position;
      this.cameraManager.camera.position.set(
        locoPos.x + oceanSign * (13 + Math.sin(this.menuOrbitAngle) * 6),
        locoPos.y + 5.0,
        locoPos.z - 22 + Math.cos(this.menuOrbitAngle) * 7
      );
      this.cameraManager.camera.lookAt(locoPos.x, locoPos.y + 2.2, locoPos.z + 4);
      this.environment.update(dt, this.train.physics.getDistanceM(), this.simTimeS);
      this.weather.update(dt, this.cameraManager.camera.position);
      this.dayNight.update(this.settings.timeOfDayHours, this.settings.weather, locoPos);
      this.train.locomotive.updateVisuals(dt, 0, 0.12, 0.35, true, 1);
      return;
    }

    if (this.appState !== 'playing') return;

    this.keyboard.update(dt);
    this.gamepad.update(dt);

    const ctrl = this.controller.getState();
    const snap = this.train.step(
      dt,
      ctrl,
      this.network.track,
      this.weather.getAdhesionMultiplier()
    );

    this.signals.update(dt, snap.distanceM);
    this.environment.update(dt, snap.distanceM, this.simTimeS);
    this.cameraManager.update(dt, this.train, this.network.track, snap.speedMs);
    this.weather.update(dt, this.cameraManager.camera.position);
    this.dayNight.update(
      this.settings.timeOfDayHours,
      this.settings.weather,
      this.train.locomotive.group.position
    );

    const speedLimit = this.network.getSpeedLimitAt(snap.distanceM);
    const unlockedNow = this.scoreManager.update(dt, snap.speedMs, speedLimit, ctrl.hornActive);
    if (unlockedNow) this.notifyAchievement(unlockedNow);

    const spadNow = this.signals.getSpadCount();
    if (spadNow > this.lastSpadCount) {
      this.lastSpadCount = spadNow;
      this.scoreManager.penalizeSpad();
      this.driverHud.showToast('Signal Passed at Danger (SPAD)! −250 pts', 'warn');
    }

    const arrivedStop = this.timetable.update(dt, snap.distanceM, snap.speedKmh);
    if (arrivedStop) {
      const ach = this.scoreManager.awardStationStop(arrivedStop.stationId);
      this.driverHud.showToast(`Stopped at ${arrivedStop.stationName} (+250 pts)`, 'success');
      if (ach) this.notifyAchievement(ach);
      if (this.timetable.isComplete()) {
        this.missions.markCompleted();
        void this.persistSave(true);
      }
    }

    this.audio.update(
      dt,
      snap.throttleNotch,
      snap.speedMs,
      ctrl.hornActive,
      ctrl.brake > 0.1 || ctrl.emergencyBrake,
      false
    );

    const sample = this.train.getCurrentSample();
    this.lastTelemetry = this.buildTelemetry(
      snap.distanceM,
      snap.speedMs,
      snap.accelerationMs2,
      snap.throttleNotch,
      snap.brakePipePressureBar,
      snap.mainReservoirBar,
      snap.tractiveEffortN / 1000,
      snap.resistanceN / 1000,
      snap.wheelSlip,
      snap.atBufferStop,
      snap.stoppingDistanceM,
      sample.gradient * 100
    );

    this.hudThrottleAccum += dt;
    if (this.hudThrottleAccum >= 0.05) {
      this.hudThrottleAccum = 0;
      this.driverHud.update(this.lastTelemetry, this.cameraManager.getMode(), ctrl.throttle);
      if (this.shouldShowMobileControls()) {
        this.mobileControls.sync(
          ctrl.throttle,
          ctrl.brake,
          ctrl.reverser,
          true,
          this.settings.mobileSwapSides
        );
      }
    }
  }

  private buildTelemetry(
    distanceM: number,
    speedMs: number,
    accelerationMs2: number,
    throttleNotch: number,
    brakePipePressureBar: number,
    mainReservoirBar: number,
    tractiveEffortKn: number,
    resistanceKn: number,
    wheelSlip: boolean,
    atBufferStop: boolean,
    stoppingDistanceM: number,
    gradientPercent = 0
  ): TrainTelemetry {
    const ctrl = this.controller.getState();
    const speedKmh = Math.abs(speedMs) * 3.6;
    const speedLimitKmh = this.network.getSpeedLimitAt(distanceM);
    const stationInfo = this.network.getStationInfo(distanceM, ctrl.reverser);
    const nextSig = this.signals.getNextSignal(distanceM);

    return {
      distanceM,
      speedMs,
      speedKmh,
      accelerationMs2,
      throttleNotch,
      brakeBar: ctrl.brake,
      brakePipePressureBar,
      mainReservoirBar,
      tractiveEffortKn,
      resistanceKn,
      gradientPercent,
      wheelSlip,
      stoppingDistanceM,
      speedLimitKmh,
      reverser: ctrl.reverser,
      emergencyBrake: ctrl.emergencyBrake,
      headlights: ctrl.headlights,
      atBufferStop,
      currentStation: stationInfo.currentStation?.name ?? null,
      nextStationName: stationInfo.nextStation.name,
      distanceToNextStationM: stationInfo.distanceToNextM,
      nextSignalAspect: nextSig.aspect,
      nextSignalDistanceM: nextSig.distanceM,
      nextSignalLabel: nextSig.label,
      crossingWarning: this.network.isNearCrossing(distanceM, 180),
      speeding: speedKmh > speedLimitKmh + 2,
      spadCount: this.signals.getSpadCount(),
      stationsStopped: this.timetable.getServedCount(),
    };
  }

  private notifyAchievement(id: string): void {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) {
      this.driverHud.showToast(`Achievement: ${def.title}`, 'success');
      void this.persistSave();
    }
  }

  private async persistSave(completedJourney = false): Promise<void> {
    const existing = this.saveManager.getData();
    await this.saveManager.save({
      ...existing,
      settings: { ...this.settings },
      stats: {
        totalDistanceKm: existing.stats.totalDistanceKm + this.scoreManager.getDistanceKm(),
        stationsServed: Math.max(existing.stats.stationsServed, this.timetable.getServedCount()),
        maxSpeedRecordedKmh: Math.max(
          existing.stats.maxSpeedRecordedKmh,
          this.scoreManager.getMaxSpeedKmh()
        ),
        journeysCompleted: existing.stats.journeysCompleted + (completedJourney ? 1 : 0),
      },
      unlockedAchievements: this.scoreManager.getUnlocked(),
    });
  }

  private renderFrame(dt: number): void {
    this.fpsFrames++;
    this.fpsAccumS += dt;
    if (this.fpsAccumS >= 0.5) {
      this.currentFps = this.fpsFrames / this.fpsAccumS;
      this.fpsFrames = 0;
      this.fpsAccumS = 0;
    }
    this.sceneManager.render(this.cameraManager.camera);
  }
}
