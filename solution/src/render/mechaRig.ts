import * as THREE from 'three';
import { FRAME_DATA } from '../core/frameData';
import type { FighterId, FighterState } from '../core/types';

export class MechaRig {
  public readonly root: THREE.Group;
  public readonly pelvis: THREE.Group;
  public readonly torso: THREE.Group;
  public readonly head: THREE.Group;
  public readonly leftShoulder: THREE.Group;
  public readonly leftForearm: THREE.Group;
  public readonly rightShoulder: THREE.Group;
  public readonly rightForearm: THREE.Group;
  public readonly leftHip: THREE.Group;
  public readonly leftShin: THREE.Group;
  public readonly rightHip: THREE.Group;
  public readonly rightShin: THREE.Group;
  public readonly shieldDome: THREE.Mesh;
  public readonly thrusterPlume: THREE.Mesh;
  public readonly energyLance: THREE.Mesh;

  private readonly basePrimaryColor: number;
  private readonly baseAccentColor: number;
  private readonly armorMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly shieldMat: THREE.MeshBasicMaterial;

  constructor(side: FighterId) {
    const isP1 = side === 'P1';
    this.basePrimaryColor = isP1 ? 0x1d4ed8 : 0xbe123c;
    const secondaryColor = isP1 ? 0xe2e8f0 : 0x1f2937;
    this.baseAccentColor = isP1 ? 0x22d3ee : 0xf59e0b;

    this.armorMat = new THREE.MeshStandardMaterial({
      color: this.basePrimaryColor,
      metalness: 0.68,
      roughness: 0.28,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: secondaryColor,
      metalness: 0.78,
      roughness: 0.35,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: this.baseAccentColor,
      emissive: this.baseAccentColor,
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.2,
    });

    this.root = new THREE.Group();

    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.98, 0);
    this.root.add(this.pelvis);

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.34), frameMat);
    this.pelvis.add(pelvisMesh);

    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.16, 0);
    this.pelvis.add(this.torso);

    const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.44), this.armorMat);
    chestMesh.position.y = 0.34;
    this.torso.add(chestMesh);

    const reactorCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), this.accentMat);
    reactorCore.position.set(0, 0.36, 0.22);
    this.torso.add(reactorCore);

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.24), frameMat);
    backpack.position.set(0, 0.36, -0.28);
    this.torso.add(backpack);

    this.thrusterPlume = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.85, 10),
      new THREE.MeshBasicMaterial({
        color: this.baseAccentColor,
        transparent: true,
        opacity: 0.88,
      })
    );
    this.thrusterPlume.rotation.x = -Math.PI / 2;
    this.thrusterPlume.position.set(0, 0.32, -0.76);
    this.thrusterPlume.visible = false;
    this.torso.add(this.thrusterPlume);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.74, 0);
    this.torso.add(this.head);

    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.38), this.armorMat);
    helmet.position.y = 0.15;
    this.head.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.06), this.accentMat);
    visor.position.set(0, 0.16, 0.19);
    this.head.add(visor);

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.32), frameMat);
    crest.position.set(0, 0.34, -0.02);
    this.head.add(crest);

    this.leftShoulder = this.buildArm(-0.46, frameMat);
    this.leftForearm = this.leftShoulder.getObjectByName('forearm') as THREE.Group;
    this.torso.add(this.leftShoulder);

    this.rightShoulder = this.buildArm(0.46, frameMat);
    this.rightForearm = this.rightShoulder.getObjectByName('forearm') as THREE.Group;
    this.torso.add(this.rightShoulder);

    this.energyLance = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.16, 2.4, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.energyLance.rotation.x = Math.PI / 2;
    this.energyLance.position.set(0, -0.34, 1.2);
    this.energyLance.visible = false;
    this.rightForearm.add(this.energyLance);

    this.leftHip = this.buildLeg(-0.18, frameMat);
    this.leftShin = this.leftHip.getObjectByName('shin') as THREE.Group;
    this.pelvis.add(this.leftHip);

    this.rightHip = this.buildLeg(0.18, frameMat);
    this.rightShin = this.rightHip.getObjectByName('shin') as THREE.Group;
    this.pelvis.add(this.rightHip);

    this.shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    this.shieldDome = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), this.shieldMat);
    this.shieldDome.position.set(0, 1.15, 0.28);
    this.shieldDome.visible = false;
    this.root.add(this.shieldDome);
  }

  private buildArm(offsetX: number, frameMat: THREE.Material): THREE.Group {
    const shoulder = new THREE.Group();
    shoulder.position.set(offsetX, 0.56, 0);

    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.34), this.armorMat);
    shoulder.add(pauldron);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.18), frameMat);
    upperArm.position.y = -0.24;
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.name = 'forearm';
    forearm.position.set(0, -0.42, 0);
    shoulder.add(forearm);

    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.24), this.armorMat);
    gauntlet.position.y = -0.18;
    forearm.add(gauntlet);

    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.26), this.accentMat);
    knuckle.position.set(0, -0.36, 0.03);
    forearm.add(knuckle);

    return shoulder;
  }

  private buildLeg(offsetX: number, frameMat: THREE.Material): THREE.Group {
    const hip = new THREE.Group();
    hip.position.set(offsetX, -0.08, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), this.armorMat);
    thigh.position.y = -0.22;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.name = 'shin';
    shin.position.set(0, -0.45, 0);
    hip.add(shin);

    const greave = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.28), frameMat);
    greave.position.y = -0.22;
    shin.add(greave);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.42), this.armorMat);
    foot.position.set(0, -0.44, 0.08);
    shin.add(foot);

    return hip;
  }

  private resetNeutralJoints(): void {
    this.pelvis.position.set(0, 0.98, 0);
    this.pelvis.rotation.set(0, 0, 0);
    this.torso.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.leftShoulder.rotation.set(-0.45, 0, 0.12);
    this.leftForearm.rotation.set(-0.75, 0, 0);
    this.rightShoulder.rotation.set(-0.6, 0, -0.12);
    this.rightForearm.rotation.set(-0.9, 0, 0);
    this.leftHip.rotation.set(-0.14, 0, 0);
    this.leftShin.rotation.set(0.24, 0, 0);
    this.rightHip.rotation.set(0.16, 0, 0);
    this.rightShin.rotation.set(0.12, 0, 0);
    this.shieldDome.visible = false;
    this.thrusterPlume.visible = false;
    this.energyLance.visible = false;
  }

  public syncFromState(fighter: FighterState, elapsedSec: number): void {
    this.root.position.set(fighter.x, fighter.y, 0);
    this.root.rotation.set(0, fighter.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);

    this.resetNeutralJoints();

    // Emissive status coloring (hit flash, dash i-frames, parry, overdrive ready)
    if (fighter.hitFlashFrames > 0) {
      this.armorMat.emissive.setHex(0xffffff);
      this.armorMat.emissiveIntensity = 0.85;
    } else if (fighter.iFrames > 0) {
      this.armorMat.emissive.setHex(this.baseAccentColor);
      this.armorMat.emissiveIntensity = 0.55;
    } else if (fighter.state === 'STAGGER') {
      this.armorMat.emissive.setHex(0xf59e0b);
      this.armorMat.emissiveIntensity = 0.35;
    } else if (fighter.meter >= 100) {
      this.armorMat.emissive.setHex(this.baseAccentColor);
      this.armorMat.emissiveIntensity = 0.2 + Math.sin(elapsedSec * 9) * 0.1;
    } else {
      this.armorMat.emissive.setHex(0x000000);
      this.armorMat.emissiveIntensity = 0;
    }
    this.armorMat.color.setHex(this.basePrimaryColor);

    switch (fighter.state) {
      case 'IDLE': {
        const b = Math.sin(elapsedSec * 4.2) * 0.03;
        this.pelvis.position.y = 0.98 + b;
        this.torso.rotation.y = -0.18;
        break;
      }

      case 'WALK': {
        const stride = Math.sin(elapsedSec * 14);
        this.pelvis.position.y = 0.96 + Math.abs(stride) * 0.04;
        this.torso.rotation.x = 0.12;
        this.leftHip.rotation.x = stride * 0.52;
        this.rightHip.rotation.x = -stride * 0.52;
        this.leftShin.rotation.x = Math.max(0.1, -stride * 0.45);
        this.rightShin.rotation.x = Math.max(0.1, stride * 0.45);
        this.leftShoulder.rotation.x = -0.45 - stride * 0.3;
        this.rightShoulder.rotation.x = -0.45 + stride * 0.3;
        break;
      }

      case 'JUMP': {
        this.torso.rotation.x = 0.14;
        this.leftHip.rotation.x = -0.55;
        this.leftShin.rotation.x = 0.85;
        this.rightHip.rotation.x = -0.35;
        this.rightShin.rotation.x = 0.65;
        break;
      }

      case 'DASH': {
        const forwardDash = fighter.dashDir === fighter.facing;
        this.pelvis.position.y = 0.88;
        this.torso.rotation.x = forwardDash ? 0.52 : -0.36;
        this.leftShoulder.rotation.x = 0.35;
        this.rightShoulder.rotation.x = 0.35;
        this.leftHip.rotation.x = forwardDash ? -0.55 : 0.45;
        this.rightHip.rotation.x = forwardDash ? 0.48 : -0.45;
        this.thrusterPlume.visible = true;
        this.thrusterPlume.scale.setScalar(0.85 + Math.sin(elapsedSec * 40) * 0.2);
        break;
      }

      case 'GUARD': {
        this.pelvis.position.y = 0.92;
        this.torso.rotation.x = -0.08;
        this.leftShoulder.rotation.set(-1.15, 0.38, 0.2);
        this.leftForearm.rotation.set(-0.9, 0, 0);
        this.rightShoulder.rotation.set(-1.15, -0.38, -0.2);
        this.rightForearm.rotation.set(-0.9, 0, 0);
        this.shieldMat.color.setHex(0x38bdf8);
        this.shieldMat.opacity = 0.48;
        this.shieldDome.visible = true;
        this.shieldDome.rotation.y = elapsedSec * 2.5;
        break;
      }

      case 'PARRY': {
        this.pelvis.position.y = 0.96;
        this.torso.rotation.y = 0.38;
        this.leftShoulder.rotation.set(-1.35, -0.45, 0.35);
        this.leftForearm.rotation.set(-0.2, 0, 0);
        this.rightShoulder.rotation.set(-0.4, 0.25, -0.4);
        this.shieldMat.color.setHex(0xfacc15);
        this.shieldMat.opacity = 0.85;
        this.shieldDome.visible = true;
        this.shieldDome.scale.setScalar(1.18);
        break;
      }

      case 'ATTACK': {
        this.shieldDome.scale.setScalar(1);
        this.applyAttackPose(fighter);
        break;
      }

      case 'HITSTUN': {
        this.torso.rotation.x = -0.42;
        this.head.rotation.x = -0.3;
        this.leftShoulder.rotation.set(-0.15, 0, 0.45);
        this.rightShoulder.rotation.set(-0.15, 0, -0.45);
        break;
      }

      case 'LAUNCHED': {
        this.torso.rotation.x = -0.75;
        this.pelvis.rotation.x = -0.35;
        this.leftHip.rotation.x = -0.6;
        this.rightHip.rotation.x = -0.4;
        this.leftShoulder.rotation.z = 0.6;
        this.rightShoulder.rotation.z = -0.6;
        break;
      }

      case 'STAGGER': {
        const wobble = Math.sin(elapsedSec * 24) * 0.24;
        this.pelvis.position.y = 0.92;
        this.torso.rotation.x = -0.28;
        this.torso.rotation.z = wobble;
        this.head.rotation.z = -wobble * 1.2;
        this.leftShoulder.rotation.set(0.15, 0, 0.55);
        this.rightShoulder.rotation.set(0.15, 0, -0.55);
        break;
      }

      case 'KO': {
        this.pelvis.position.set(0, 0.26, -0.3);
        this.pelvis.rotation.x = -Math.PI * 0.46;
        this.leftShoulder.rotation.set(0.2, 0, 0.5);
        this.rightShoulder.rotation.set(0.2, 0, -0.5);
        this.leftHip.rotation.x = 0.1;
        this.rightHip.rotation.x = 0.18;
        break;
      }

      case 'VICTORY': {
        this.pelvis.position.y = 1.0;
        this.torso.rotation.x = -0.1;
        this.rightShoulder.rotation.set(-2.75, 0, -0.22);
        this.rightForearm.rotation.set(-0.18, 0, 0);
        this.leftShoulder.rotation.set(-0.35, 0, 0.25);
        break;
      }
    }
  }

  private applyAttackPose(fighter: FighterState): void {
    const move = fighter.currentMove;
    if (!move) return;
    const spec = FRAME_DATA[move];
    const isStartup = fighter.movePhase === 'STARTUP';
    const isActive = fighter.movePhase === 'ACTIVE';

    if (move === 'jab') {
      if (isStartup) {
        this.torso.rotation.y = -0.25;
        this.leftShoulder.rotation.set(-0.8, 0.2, 0.15);
        this.leftForearm.rotation.set(-1.1, 0, 0);
      } else if (isActive) {
        this.torso.rotation.y = 0.35;
        this.torso.rotation.x = 0.14;
        this.leftShoulder.rotation.set(-1.55, 0, 0.04);
        this.leftForearm.rotation.set(-0.06, 0, 0);
      } else {
        const recT =
          (fighter.moveFrame - spec.startupFrames - spec.activeFrames) / spec.recoveryFrames;
        this.torso.rotation.y = 0.35 * (1 - recT);
        this.leftShoulder.rotation.set(-1.55 + recT * 0.9, 0, 0.08);
        this.leftForearm.rotation.set(-0.06 - recT * 0.65, 0, 0);
      }
      return;
    }

    if (move === 'heavy') {
      if (isStartup) {
        this.torso.rotation.y = -0.58;
        this.torso.rotation.x = 0.1;
        this.rightShoulder.rotation.set(-0.35, -0.35, -0.38);
        this.rightForearm.rotation.set(-1.15, 0, 0);
      } else if (isActive) {
        this.pelvis.position.y = 0.93;
        this.torso.rotation.y = 0.56;
        this.torso.rotation.x = 0.24;
        this.rightShoulder.rotation.set(-1.58, 0.08, -0.05);
        this.rightForearm.rotation.set(-0.05, 0, 0);
      } else {
        this.torso.rotation.y = 0.25;
        this.rightShoulder.rotation.set(-1.05, 0, -0.1);
        this.rightForearm.rotation.set(-0.45, 0, 0);
      }
      return;
    }

    if (move === 'launcher') {
      if (isStartup) {
        this.pelvis.position.y = 0.8;
        this.torso.rotation.x = 0.32;
        this.rightShoulder.rotation.set(0.18, 0, -0.25);
        this.rightForearm.rotation.set(-1.25, 0, 0);
      } else if (isActive) {
        this.pelvis.position.y = 1.08;
        this.torso.rotation.x = -0.24;
        this.torso.rotation.y = 0.35;
        this.rightShoulder.rotation.set(-2.45, 0, -0.08);
        this.rightForearm.rotation.set(-0.22, 0, 0);
      } else {
        this.pelvis.position.y = 0.99;
        this.rightShoulder.rotation.set(-1.5, 0, -0.12);
        this.rightForearm.rotation.set(-0.55, 0, 0);
      }
      return;
    }

    // Overdrive Special
    if (isStartup) {
      this.pelvis.position.y = 0.86;
      this.torso.rotation.y = -0.65;
      this.rightShoulder.rotation.set(-0.7, -0.4, -0.35);
      this.rightForearm.rotation.set(-0.95, 0, 0);
      this.thrusterPlume.visible = true;
    } else if (isActive) {
      this.pelvis.position.y = 0.92;
      this.torso.rotation.y = 0.55;
      this.torso.rotation.x = 0.32;
      this.rightShoulder.rotation.set(-1.57, 0, 0);
      this.rightForearm.rotation.set(0, 0, 0);
      this.energyLance.visible = true;
      this.thrusterPlume.visible = true;
    } else {
      this.torso.rotation.y = 0.22;
      this.rightShoulder.rotation.set(-1.1, 0, -0.1);
      this.rightForearm.rotation.set(-0.4, 0, 0);
      this.energyLance.visible = false;
    }
  }
}
