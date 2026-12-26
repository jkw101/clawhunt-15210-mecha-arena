import * as THREE from 'three';
import type { CombatEvent } from '../core/types';

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  ttl: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  ttl: number;
  maxScale: number;
}

export class VfxSystem {
  private readonly group = new THREE.Group();
  private readonly sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private readonly ringGeo = new THREE.RingGeometry(0.28, 0.42, 28);
  private readonly sparks: SparkParticle[] = [];
  private readonly rings: ShockRing[] = [];
  private seed = 1337;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  private nextRand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 0xffffffff;
  }

  public emitFromEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      const x = ev.impactX ?? 0;
      const y = ev.impactY ?? 1.2;

      if (ev.type === 'PARRY') {
        this.spawnBurst(x, y, 0xfacc15, 18, 7.5, 0.34);
        this.spawnRing(x, y, 0xfef08a, 3.6, 0.32);
      } else if (ev.type === 'OVERDRIVE') {
        this.spawnRing(x, 1.25, 0x38bdf8, 4.2, 0.36);
      } else if (ev.type === 'LAUNCH') {
        this.spawnBurst(x, y, 0xfb923c, 16, 6.8, 0.32);
        this.spawnRing(x, y, 0xf97316, 2.8, 0.26);
      } else if (ev.type === 'HIT') {
        const color = ev.move === 'special' ? 0x38bdf8 : 0xf97316;
        const count = ev.move === 'special' ? 20 : ev.move === 'heavy' ? 14 : 9;
        this.spawnBurst(x, y, color, count, 6.0, 0.26);
        this.spawnRing(x, y, color, ev.move === 'special' ? 3.8 : 2.1, 0.22);
      } else if (ev.type === 'GUARD') {
        this.spawnBurst(x, y, 0x38bdf8, 8, 4.2, 0.2);
        this.spawnRing(x, y, 0x22d3ee, 1.8, 0.18);
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: number,
    count: number,
    speed: number,
    ttl: number
  ): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, 0.25);

      const angle = this.nextRand() * Math.PI * 2;
      const mag = (0.35 + this.nextRand() * 0.65) * speed;
      this.group.add(mesh);
      this.sparks.push({
        mesh,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag + 1.4,
        vz: (this.nextRand() - 0.5) * 3.0,
        age: 0,
        ttl,
      });
    }
  }

  private spawnRing(
    x: number,
    y: number,
    color: number,
    maxScale: number,
    ttl: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, y, 0.32);
    this.group.add(mesh);
    this.rings.push({ mesh, mat, age: 0, ttl, maxScale });
  }

  public update(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.age += dt;
      if (p.age >= p.ttl) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 9 * dt;
      p.mesh.rotation.y += 11 * dt;
      const ratio = 1 - p.age / p.ttl;
      p.mesh.scale.setScalar(Math.max(0.1, ratio));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.ttl) {
        this.group.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.ttl;
      r.mesh.scale.setScalar(0.5 + t * r.maxScale);
      r.mat.opacity = (1 - t) * 0.9;
    }
  }
}
