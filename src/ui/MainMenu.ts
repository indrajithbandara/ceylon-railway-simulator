import type { GameMode, PerformanceMetrics, RouteDefinition } from '../core/types';
import { ACHIEVEMENTS } from '../gameplay/ScoreManager';
import {
  AVAILABLE_ROUTES,
  CLASS_M2_SPEC,
  PLANNED_ROUTES_INFO,
  getRouteById,
} from '../railway/RouteData';

export interface MainMenuCallbacks {
  onStartMode: (mode: GameMode) => void;
  onSelectRoute: (routeId: string) => void;
  onOpenSettings: () => void;
  getPerfMetrics: () => PerformanceMetrics;
}

type ModalId = 'career' | 'trains' | 'routes' | 'achievements' | 'about' | null;

export class MainMenu {
  public readonly element: HTMLElement;
  private readonly modalOverlay: HTMLElement;
  private readonly modalTitle: HTMLElement;
  private readonly modalBody: HTMLElement;
  private readonly activeRouteLabel: HTMLElement;
  private readonly callbacks: MainMenuCallbacks;
  private unlockedIds: string[] = [];
  private activeRouteId: string = AVAILABLE_ROUTES[0].id;

  constructor(callbacks: MainMenuCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.id = 'main-menu';
    this.element.className = 'main-menu';

    const initialRoute = getRouteById(this.activeRouteId);

    this.element.innerHTML = `
      <div class="menu-scrim"></div>
      <div class="menu-shell">
        <header class="menu-brand">
          <div class="brand-emblem" aria-hidden="true">SLR</div>
          <div>
            <p class="brand-eyebrow">Phase 2 · Coastal Line Corridor</p>
            <h1>Ceylon Railway Simulator</h1>
            <p class="brand-sub">1,676 mm broad-gauge diesel-electric simulation built with Three.js &amp; WebGL</p>
          </div>
        </header>

        <nav class="menu-primary" aria-label="Main Menu">
          <button type="button" id="btn-start-journey" class="menu-btn primary">
            <span class="btn-title">Start Journey</span>
            <span class="btn-desc">Scheduled run on active Coastal Line route</span>
          </button>
          <button type="button" id="btn-free-drive" class="menu-btn">
            <span class="btn-title">Free Drive</span>
            <span class="btn-desc">Explore freely with signals, weather &amp; all cameras</span>
          </button>
        </nav>

        <div class="menu-secondary">
          <button type="button" id="btn-open-routes" class="menu-chip">Route Selection</button>
          <button type="button" id="btn-open-trains" class="menu-chip">Train Selection</button>
          <button type="button" id="btn-open-career" class="menu-chip">Career</button>
          <button type="button" id="btn-open-settings" class="menu-chip">Settings</button>
          <button type="button" id="btn-open-achievements" class="menu-chip">Achievements</button>
          <button type="button" id="btn-open-about" class="menu-chip">About / Perf</button>
        </div>

        <footer class="menu-footer">
          <span>Active Route: <strong id="menu-active-route-name">${initialRoute.name}</strong></span>
          <span>Locomotive: <strong>${CLASS_M2_SPEC.name}</strong></span>
          <span>Controls: W/S Throttle · A/D Brake · Q/E Reverser · H Horn · C Camera</span>
        </footer>
      </div>

      <div class="modal-overlay hidden" id="menu-modal-overlay" role="dialog" aria-modal="true">
        <div class="modal-card">
          <div class="modal-header">
            <h2 id="menu-modal-title">Info</h2>
            <button type="button" id="menu-modal-close" class="icon-btn" aria-label="Close dialog">&times;</button>
          </div>
          <div class="modal-body" id="menu-modal-body"></div>
        </div>
      </div>
    `;

    this.modalOverlay = this.element.querySelector('#menu-modal-overlay') as HTMLElement;
    this.modalTitle = this.element.querySelector('#menu-modal-title') as HTMLElement;
    this.modalBody = this.element.querySelector('#menu-modal-body') as HTMLElement;
    this.activeRouteLabel = this.element.querySelector('#menu-active-route-name') as HTMLElement;

    this.element.querySelector('#btn-start-journey')?.addEventListener('click', () => {
      callbacks.onStartMode('timetable');
    });
    this.element.querySelector('#btn-free-drive')?.addEventListener('click', () => {
      callbacks.onStartMode('free-drive');
    });
    this.element.querySelector('#btn-open-settings')?.addEventListener('click', () => {
      callbacks.onOpenSettings();
    });
    this.element.querySelector('#btn-open-trains')?.addEventListener('click', () => this.openModal('trains'));
    this.element.querySelector('#btn-open-routes')?.addEventListener('click', () => this.openModal('routes'));
    this.element.querySelector('#btn-open-career')?.addEventListener('click', () => this.openModal('career'));
    this.element.querySelector('#btn-open-achievements')?.addEventListener('click', () => this.openModal('achievements'));
    this.element.querySelector('#btn-open-about')?.addEventListener('click', () => this.openModal('about'));

    this.element.querySelector('#menu-modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalOverlay.addEventListener('click', (e) => {
      if (e.target === this.modalOverlay) this.closeModal();
    });
  }

  public setActiveRoute(route: RouteDefinition): void {
    this.activeRouteId = route.id;
    this.activeRouteLabel.textContent = route.name;
  }

  public setUnlockedAchievements(ids: string[]): void {
    this.unlockedIds = ids;
  }

  public show(): void {
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.closeModal();
    this.element.classList.add('hidden');
  }

  private openModal(id: ModalId): void {
    if (!id) return;
    if (id === 'trains') {
      this.modalTitle.textContent = 'Train Selection — Spec Audit';
      const verifiedList = (CLASS_M2_SPEC.verifiedSpecs ?? [])
        .map((s) => `<li>${s}</li>`)
        .join('');
      const estList = (CLASS_M2_SPEC.estimatedSpecs ?? [])
        .map((s) => `<li>${s}</li>`)
        .join('');
      this.modalBody.innerHTML = `
        <div class="info-item selected">
          <div class="info-item-head">
            <strong>${CLASS_M2_SPEC.name}</strong>
            <span class="status-tag ready">Active</span>
          </div>
          <p>${CLASS_M2_SPEC.origin} · ${CLASS_M2_SPEC.wheelArrangement}</p>
          <div class="spec-grid">
            <div><span>Verified Specs</span><ul class="audit-list">${verifiedList}</ul></div>
            <div><span>Estimated Specs</span><ul class="audit-list">${estList}</ul></div>
          </div>
          <p class="fine-note">${CLASS_M2_SPEC.referenceNote}</p>
        </div>
        <div class="info-item locked">
          <div class="info-item-head">
            <strong>Additional SLR Classes &amp; DMUs</strong>
            <span class="status-tag">Planned · Phase 4</span>
          </div>
          <p>Future classes will be added after verified dimensional, mass, and tractive-effort references are gathered.</p>
        </div>
      `;
    } else if (id === 'routes') {
      this.modalTitle.textContent = 'Route Selection';
      const activeHtml = AVAILABLE_ROUTES.map((r) => {
        const isCurrent = r.id === this.activeRouteId;
        const badge =
          r.status === 'partial-verified' ? 'Partial Verified' : 'Phase 1 Prototype';
        return `
          <div class="info-item ${isCurrent ? 'selected' : ''}">
            <div class="info-item-head">
              <strong>${r.name}</strong>
              <span class="status-tag ${isCurrent ? 'ready' : ''}">${isCurrent ? 'Active' : badge}</span>
            </div>
            <p>${r.description}</p>
            <p class="fine-note">${r.sourceAttribution}</p>
            ${isCurrent ? '' : `<button type="button" class="menu-btn compact route-select-btn" data-route-id="${r.id}" style="margin-top:8px;">Load Route</button>`}
          </div>
        `;
      }).join('');
      const plannedHtml = PLANNED_ROUTES_INFO.map(
        (r) => `
          <div class="info-item locked">
            <div class="info-item-head">
              <strong>${r.name}</strong>
              <span class="status-tag">${r.status}</span>
            </div>
            <p>${r.attraction}</p>
          </div>`
      ).join('');
      this.modalBody.innerHTML = `${activeHtml}${plannedHtml}`;
      this.modalBody.querySelectorAll('.route-select-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = (btn as HTMLButtonElement).dataset.routeId;
          if (rid) {
            this.callbacks.onSelectRoute(rid);
            this.closeModal();
          }
        });
      });
    } else if (id === 'career') {
      this.modalTitle.textContent = 'Career Mode';
      this.modalBody.innerHTML = `
        <div class="info-item">
          <div class="info-item-head">
            <strong>Driver Progression</strong>
            <span class="status-tag">Planned · Phase 4</span>
          </div>
          <p>Career training, operational rule exams, and rank progression are scheduled for Phase 4 after Sri Lanka Railways operating procedures and signalling rules are verified.</p>
        </div>
      `;
    } else if (id === 'achievements') {
      this.modalTitle.textContent = 'Achievements';
      this.modalBody.innerHTML = ACHIEVEMENTS.map((a) => {
        const done = this.unlockedIds.includes(a.id);
        return `
          <div class="info-item ${done ? 'selected' : ''}">
            <div class="info-item-head">
              <strong>${a.title}</strong>
              <span class="status-tag ${done ? 'ready' : ''}">${done ? 'Unlocked' : 'Locked'}</span>
            </div>
            <p>${a.description}</p>
          </div>`;
      }).join('');
    } else if (id === 'about') {
      const m = this.callbacks.getPerfMetrics();
      this.modalTitle.textContent = 'About & Live Performance';
      this.modalBody.innerHTML = `
        <p><strong>Ceylon Railway Simulator</strong> (v0.2.0 — Phase 2 Coastal Line Foundation) built with Three.js, TypeScript, Vite, WebGL, Web Audio API, and IndexedDB.</p>
        <div class="info-item selected">
          <strong>Live Renderer Telemetry</strong>
          <div class="spec-grid">
            <div><span>FPS</span><strong>${m.fps.toFixed(0)}</strong></div>
            <div><span>Draw Calls</span><strong>${m.drawCalls}</strong></div>
            <div><span>Triangles</span><strong>${m.triangles.toLocaleString()}</strong></div>
            <div><span>Geometries / Textures</span><strong>${m.geometries} / ${m.textures}</strong></div>
            <div><span>Scene Load</span><strong>${m.loadTimeMs.toFixed(0)} ms</strong></div>
            <div><span>JS Heap</span><strong>${m.heapUsedMb !== null ? `${m.heapUsedMb.toFixed(1)} MB` : 'N/A'}</strong></div>
          </div>
        </div>
        <div class="info-item">
          <strong>Keyboard Shortcuts</strong>
          <ul class="shortcut-list">
            <li><kbd>W</kbd> / <kbd>↑</kbd> Throttle up · <kbd>S</kbd> / <kbd>↓</kbd> Throttle down</li>
            <li><kbd>D</kbd> / <kbd>→</kbd> Apply brake · <kbd>A</kbd> / <kbd>←</kbd> Release brake</li>
            <li><kbd>Q</kbd> / <kbd>E</kbd> Reverser (stopped) · <kbd>H</kbd> Horn · <kbd>L</kbd> Headlights</li>
            <li><kbd>Space</kbd> / <kbd>X</kbd> Emergency brake · <kbd>C</kbd> / <kbd>1–5</kbd> Cameras · <kbd>P</kbd> Pause</li>
          </ul>
        </div>
      `;
    }
    this.modalOverlay.classList.remove('hidden');
  }

  private closeModal(): void {
    this.modalOverlay.classList.add('hidden');
  }
}
