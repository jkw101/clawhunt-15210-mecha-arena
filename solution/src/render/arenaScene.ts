import * as THREE from 'three';
import { STAGE_CONFIG } from '../core/frameData';
import type { CombatEvent, MatchState } from '../core/types';

export class ArenaScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  private readonly p1Light: THREE.PointLight;
  private readonly p2Light: THREE.PointLight;
  private readonly centerBeacon: THREE.Mesh;
  private shakeIntensity = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060a14);
    this.scene.fog = new THREE.FogExp2(0x060a14, 0.022);

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    this.camera.position.set(0, 3.6, 13.5);
    this.camera.lookAt(0, 1.8, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.85);
    keyLight.position.set(6, 14, 10);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-10, 8, -10);
    this.scene.add(rimLight);

    this.p1Light = new THREE.PointLight(0x22d3ee, 2.2, 9);
    this.p1Light.position.set(STAGE_CONFIG.p1SpawnX, 2.4, 2.0);
    this.scene.add(this.p1Light);

    this.p2Light = new THREE.PointLight(0xf43f5e, 2.2, 9);
    this.p2Light.position.set(STAGE_CONFIG.p2SpawnX, 2.4, 2.0);
    this.scene.add(this.p2Light);

    this.centerBeacon = this.buildArenaEnvironment();
    window.addEventListener('resize', this.handleResize);
  }

  private buildArenaEnvironment(): THREE.Mesh {
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.72,
      roughness: 0.34,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.8, 7.2), deckMat);
    deck.position.set(0, -0.4, 0);
    this.scene.add(deck);

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      metalness: 0.8,
      roughness: 0.25,
    });
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 0.14), trimMat);
    frontTrim.position.set(0, 0.02, 2.3);
    this.scene.add(frontTrim);

    const grid = new THREE.GridHelper(22, 22, 0x22d3ee, 0x1e293b);
    grid.position.set(0, 0.01, 0);
    this.scene.add(grid);

    // Arena boundary energy pylons at x = -10 and x = +10
    for (const wallX of [STAGE_CONFIG.minX - 0.35, STAGE_CONFIG.maxX + 0.35]) {
      const isLeft = wallX < 0;
      const accent = isLeft ? 0x22d3ee : 0xf43f5e;
      const pylonGroup = new THREE.Group();
      pylonGroup.position.set(wallX, 0, 0);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 4.8, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.28 })
      );
      base.position.y = 2.4;
      pylonGroup.add(base);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 4.2, 0.24),
        new THREE.MeshBasicMaterial({ color: accent })
      );
      strip.position.set(isLeft ? 0.34 : -0.34, 2.3, 0.8);
      pylonGroup.add(strip);

      this.scene.add(pylonGroup);
    }

    // Background industrial mecha colosseum pillars
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x0b1324,
      metalness: 0.65,
      roughness: 0.45,
    });
    for (let i = -4; i <= 4; i++) {
      const h = 7 + Math.abs(i) * 1.4;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, h, 1.6), pillarMat);
      pillar.position.set(i * 3.8, h * 0.5 - 0.5, -6.5 - (Math.abs(i) % 2) * 1.8);
      this.scene.add(pillar);

      const windowStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, h * 0.65, 0.1),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x0284c7 : 0xe11d48 })
      );
      windowStrip.position.set(pillar.position.x, h * 0.48, pillar.position.z + 0.82);
      this.scene.add(windowStrip);
    }

    const ringGeo = new THREE.RingGeometry(1.6, 1.85, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const centerRing = new THREE.Mesh(ringGeo, ringMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.025, 0);
    this.scene.add(centerRing);
    return centerRing;
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(0.45, Math.max(this.shakeIntensity, amount));
  }

  public reactToEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'PARRY' || ev.type === 'OVERDRIVE' || ev.type === 'KO') {
        this.addShake(0.24);
      } else if (ev.type === 'LAUNCH') {
        this.addShake(0.18);
      } else if (ev.type === 'HIT') {
        this.addShake(ev.move === 'heavy' ? 0.15 : 0.09);
      } else if (ev.type === 'GUARD') {
        this.addShake(0.05);
      }
    }
  }

  public update(state: MatchState, elapsedSec: number): void {
    const midX = (state.p1.x + state.p2.x) * 0.5;
    const dist = Math.abs(state.p1.x - state.p2.x);
    const targetZ = Math.min(16.8, Math.max(10.6, 9.1 + dist * 0.58));
    const targetY = 3.15 + Math.max(state.p1.y, state.p2.y) * 0.28;

    this.camera.position.x += (midX - this.camera.position.x) * 0.15;
    this.camera.position.y += (targetY - this.camera.position.y) * 0.13;
    this.camera.position.z += (targetZ - this.camera.position.z) * 0.13;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = Math.sin(elapsedSec * 79) * this.shakeIntensity;
      shakeY = Math.cos(elapsedSec * 97) * this.shakeIntensity * 0.72;
      this.shakeIntensity *= 0.82;
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.lookAt(this.camera.position.x * 0.88 + shakeX, 1.55 + shakeY, 0);

    this.p1Light.position.set(state.p1.x, state.p1.y + 2.2, 2.0);
    this.p1Light.intensity = state.p1.meter >= 100 ? 3.4 : 2.2;
    this.p2Light.position.set(state.p2.x, state.p2.y + 2.2, 2.0);
    this.p2Light.intensity = state.p2.meter >= 100 ? 3.4 : 2.2;

    this.centerBeacon.rotation.z = elapsedSec * 0.45;
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };
}
