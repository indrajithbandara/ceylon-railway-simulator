import type { GameSettings, SaveData } from '../core/types';

const DB_NAME = 'ceylon-railway-simulator';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'profile-v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  weather: 'clear',
  timeOfDayHours: 10.2,
  soundEnabled: true,
  masterVolume: 0.65,
  showMobileControls: 'auto',
  hudOpacity: 0.92,
  mobileSwapSides: false,
  selectedRouteId: 'colombo-fort-mount-lavinia',
};

export function createDefaultSaveData(): SaveData {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS },
    stats: {
      totalDistanceKm: 0,
      stationsServed: 0,
      maxSpeedRecordedKmh: 0,
      journeysCompleted: 0,
    },
    unlockedAchievements: [],
  };
}

/**
 * Persists versioned JSON save data in IndexedDB (with localStorage fallback).
 */
export class SaveManager {
  private db: IDBDatabase | null = null;
  private cache: SaveData = createDefaultSaveData();

  public async init(): Promise<SaveData> {
    try {
      this.db = await this.openDb();
      const loaded = await this.readFromDb();
      if (loaded) {
        this.cache = this.mergeDefaults(loaded);
        return this.cache;
      }
    } catch {
      // Fallback to localStorage below
    }

    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        this.cache = this.mergeDefaults(parsed);
      }
    } catch {
      this.cache = createDefaultSaveData();
    }
    return this.cache;
  }

  public getData(): SaveData {
    return this.cache;
  }

  public async save(next: SaveData): Promise<void> {
    this.cache = {
      ...next,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    try {
      if (this.db) {
        await this.writeToDb(this.cache);
      }
    } catch {
      // Ignore IndexedDB quota/privacy errors and mirror to localStorage
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.cache));
    } catch {
      // Ignore storage errors
    }
  }

  private mergeDefaults(partial: Partial<SaveData>): SaveData {
    const base = createDefaultSaveData();
    return {
      ...base,
      ...partial,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(partial.settings ?? {}),
      },
      stats: {
        ...base.stats,
        ...(partial.stats ?? {}),
      },
      unlockedAchievements: Array.isArray(partial.unlockedAchievements)
        ? partial.unlockedAchievements
        : [],
    };
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  private readFromDb(): Promise<Partial<SaveData> | null> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve(null);
        return;
      }
      const tx = this.db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SAVE_KEY);
      req.onsuccess = () => resolve((req.result as Partial<SaveData>) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  private writeToDb(data: SaveData): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve();
        return;
      }
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(data, SAVE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}
