import * as THREE from 'three';
import type { CombatEvent } from '../core/types';

export class VfxSystem {
  private readonly group = new THREE.Group();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  public emitFromEvents(_events: CombatEvent[]): void {
    // Starter VFX stub — implemented in solution/
  }

  public update(_dt: number): void {
    // Starter VFX stub
  }
}
