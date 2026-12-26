import * as THREE from 'three';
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

  private readonly armorMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;

  constructor(side: FighterId) {
    const isP1 = side === 'P1';
    const primaryColor = isP1 ? 0x1d4ed8 : 0xbe123c;
    const secondaryColor = isP1 ? 0xe2e8f0 : 0x1f2937;
    const accentColor = isP1 ? 0x22d3ee : 0xf59e0b;

    this.armorMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      metalness: 0.68,
      roughness: 0.28,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: secondaryColor,
      metalness: 0.78,
      roughness: 0.35,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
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
      new THREE.ConeGeometry(0.18, 0.75, 10),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.thrusterPlume.rotation.x = -Math.PI / 2;
    this.thrusterPlume.position.set(0, 0.32, -0.72);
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

    // Arms
    this.leftShoulder = this.buildArm(-0.46, frameMat);
    this.leftForearm = this.leftShoulder.getObjectByName('forearm') as THREE.Group;
    this.torso.add(this.leftShoulder);

    this.rightShoulder = this.buildArm(0.46, frameMat);
    this.rightForearm = this.rightShoulder.getObjectByName('forearm') as THREE.Group;
    this.torso.add(this.rightShoulder);

    this.energyLance = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, 2.3, 12),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.energyLance.rotation.x = Math.PI / 2;
    this.energyLance.position.set(0, -0.34, 1.15);
    this.energyLance.visible = false;
    this.rightForearm.add(this.energyLance);

    // Legs
    this.leftHip = this.buildLeg(-0.18, frameMat);
    this.leftShin = this.leftHip.getObjectByName('shin') as THREE.Group;
    this.pelvis.add(this.leftHip);

    this.rightHip = this.buildLeg(0.18, frameMat);
    this.rightShin = this.rightHip.getObjectByName('shin') as THREE.Group;
    this.pelvis.add(this.rightHip);

    this.shieldDome = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 1),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.5,
      })
    );
    this.shieldDome.position.set(0, 1.15, 0.25);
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

  public syncFromState(fighter: FighterState, elapsedSec: number): void {
    this.root.position.set(fighter.x, fighter.y, 0);
    this.root.rotation.y = fighter.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;

    // Starter baseline idle breathing posture
    const breath = Math.sin(elapsedSec * 4.0) * 0.03;
    this.pelvis.position.y = 0.98 + breath;
    this.leftShoulder.rotation.set(-0.35, 0, 0.12);
    this.rightShoulder.rotation.set(-0.55, 0, -0.12);
    this.leftForearm.rotation.set(-0.65, 0, 0);
    this.rightForearm.rotation.set(-0.85, 0, 0);
    this.shieldDome.visible = false;
    this.thrusterPlume.visible = false;
    this.energyLance.visible = false;
  }
}
