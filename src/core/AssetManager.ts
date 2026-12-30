/**
 * Central asset registry and future glTF/GLB on-demand loader hook.
 * Phase 1 uses procedural PBR geometry so the prototype runs immediately
 * offline with zero broken external 3D model requests.
 */
export interface AssetManifestEntry {
  id: string;
  type: 'model' | 'texture' | 'audio';
  path: string;
  loaded: boolean;
}

export class AssetManager {
  private readonly manifest = new Map<string, AssetManifestEntry>();

  public register(entry: AssetManifestEntry): void {
    this.manifest.set(entry.id, entry);
  }

  public getManifest(): AssetManifestEntry[] {
    return Array.from(this.manifest.values());
  }

  public isReady(): boolean {
    return true;
  }
}
