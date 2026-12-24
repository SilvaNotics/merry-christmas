import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import { POND } from './Terrain';
import { TAU } from '../utils/math';

interface SkaterRig {
  root: THREE.Group;
  figure: THREE.Group;
  arms: [THREE.Group, THREE.Group];
  rx: number;
  rz: number;
  phase: number;
  speed: number;
}

function makeSkater(kind: 'ruby' | 'spruce'): { root: THREE.Group; figure: THREE.Group; arms: [THREE.Group, THREE.Group] } {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  root.add(figure);

  const red = new THREE.MeshPhysicalMaterial({
    color: kind === 'ruby' ? '#7e2328' : '#214a40',
    roughness: 0.62,
    sheen: 0.8,
    sheenColor: new THREE.Color(kind === 'ruby' ? '#d48f7e' : '#96b7a8'),
    sheenRoughness: 0.45,
    side: THREE.DoubleSide,
  });
  const cream = new THREE.MeshStandardMaterial({ color: '#e7d9be', roughness: 0.82 });
  const fur = new THREE.MeshStandardMaterial({ color: '#efe5d1', roughness: 0.95 });
  const skin = new THREE.MeshStandardMaterial({ color: '#d2a383', roughness: 0.72 });
  const hair = new THREE.MeshStandardMaterial({ color: '#2d1b14', roughness: 0.8 });
  const leather = new THREE.MeshPhysicalMaterial({
    color: '#1a1b19',
    roughness: 0.28,
    metalness: 0.1,
    clearcoat: 0.6,
  });
  const steel = new THREE.MeshStandardMaterial({ color: '#b9c2c0', roughness: 0.25, metalness: 0.95 });
  const gold = new THREE.MeshStandardMaterial({ color: '#c29a56', roughness: 0.32, metalness: 0.85 });

  const addMesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // legs, skates, blades
  for (const side of [-1, 1]) {
    const legMat = kind === 'ruby' ? cream : cream;
    const leg = addMesh(figure, new THREE.CapsuleGeometry(0.017, 0.115, 4, 7), legMat, side * 0.026, 0.105, 0);
    leg.rotation.z = side * 0.035;
    const boot = addMesh(figure, new THREE.CapsuleGeometry(0.024, 0.038, 4, 7), leather, side * 0.027, 0.03, 0.012);
    boot.rotation.x = Math.PI / 2;
    const blade = addMesh(figure, new THREE.BoxGeometry(0.012, 0.008, 0.12), steel, side * 0.027, 0.002, 0.018);
    blade.castShadow = false;
    void leg;
  }

  if (kind === 'ruby') {
    // flared wool skirt + fitted bodice
    const skirt = addMesh(figure, new THREE.ConeGeometry(0.096, 0.17, 14, 1, true), red, 0, 0.19, 0);
    const hem = addMesh(figure, new THREE.TorusGeometry(0.091, 0.011, 6, 22), fur, 0, 0.11, 0);
    hem.rotation.x = Math.PI / 2;
    const bodice = addMesh(figure, new THREE.CylinderGeometry(0.044, 0.06, 0.145, 12), red, 0, 0.315, 0);
    bodice.scale.z = 0.82;
    const collar = addMesh(figure, new THREE.TorusGeometry(0.04, 0.015, 7, 18), fur, 0, 0.385, 0);
    collar.rotation.x = Math.PI / 2;
    // buttons
    for (let i = 0; i < 3; i += 1) {
      addMesh(figure, new THREE.SphereGeometry(0.008, 6, 5), gold, 0, 0.3 + i * 0.035, 0.049);
    }
  } else {
    // long coat with split tails, scarf and brass buttons
    const coat = addMesh(figure, new THREE.CylinderGeometry(0.047, 0.072, 0.24, 12), red, 0, 0.235, 0);
    coat.scale.z = 0.82;
    const hem = addMesh(figure, new THREE.TorusGeometry(0.068, 0.012, 6, 18), red, 0, 0.115, 0);
    hem.rotation.x = Math.PI / 2;
    const scarfMat = new THREE.MeshStandardMaterial({ color: '#c2914d', roughness: 0.82 });
    const scarf = addMesh(figure, new THREE.TorusGeometry(0.038, 0.018, 8, 22), scarfMat, 0, 0.375, 0);
    scarf.rotation.x = Math.PI / 2;
    const scarfTail = addMesh(figure, new THREE.BoxGeometry(0.024, 0.13, 0.012), scarfMat, -0.035, 0.31, 0.046);
    scarfTail.rotation.z = 0.2;
    for (let i = 0; i < 3; i += 1) {
      addMesh(figure, new THREE.SphereGeometry(0.0075, 6, 5), gold, 0.012, 0.205 + i * 0.044, 0.053);
    }
  }

  // neck, head, hair
  addMesh(figure, new THREE.CylinderGeometry(0.017, 0.019, 0.03, 8), skin, 0, 0.392, 0);
  const head = addMesh(figure, new THREE.SphereGeometry(0.046, 14, 10), skin, 0, 0.435, 0.002);
  head.scale.set(0.96, 1.05, 0.96);
  if (kind === 'ruby') {
    const hairCap = addMesh(figure, new THREE.SphereGeometry(0.049, 12, 8, 0, TAU, 0, Math.PI * 0.64), hair, 0, 0.441, -0.004);
    hairCap.rotation.x = -0.32;
    const bun = addMesh(figure, new THREE.SphereGeometry(0.03, 10, 8), hair, 0, 0.462, -0.054);
    bun.scale.set(1.05, 0.95, 0.85);
    addMesh(figure, new THREE.SphereGeometry(0.011, 6, 5), gold, 0.024, 0.471, 0.004);
  } else {
    const hairCap = addMesh(figure, new THREE.SphereGeometry(0.05, 12, 8, 0, TAU, 0, Math.PI * 0.55), hair, 0, 0.44, -0.004);
    hairCap.rotation.x = -0.18;
    const topHat = addMesh(figure, new THREE.CylinderGeometry(0.043, 0.047, 0.07, 14), hair, 0, 0.503, 0);
    topHat.rotation.z = 0.04;
    const brim = addMesh(figure, new THREE.CylinderGeometry(0.069, 0.069, 0.008, 18), hair, 0.002, 0.473, 0);
    const band = addMesh(figure, new THREE.CylinderGeometry(0.0475, 0.0475, 0.018, 14, 1, true), red, 0.001, 0.484, 0);
    void band;
  }

  // arms
  const arms: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.055, 0.35, 0.006);
    const arm = addMesh(shoulder, new THREE.CapsuleGeometry(0.017, 0.115, 4, 7), red, 0, -0.065, 0);
    arm.rotation.z = side * -0.05;
    const cuff = addMesh(shoulder, new THREE.TorusGeometry(0.019, 0.009, 6, 14), kind === 'ruby' ? fur : cream, 0, -0.127, 0);
    cuff.rotation.x = Math.PI / 2;
    const hand = addMesh(shoulder, new THREE.SphereGeometry(0.021, 9, 7), skin, 0, -0.153, 0);
    hand.scale.y = 0.85;
    shoulder.rotation.z = side * (kind === 'ruby' ? 0.95 : 0.7);
    shoulder.rotation.x = i === 0 ? 0.35 : -0.18;
    figure.add(shoulder);
    arms[i] = shoulder;
  }

  figure.scale.setScalar(0.93);
  return { root, figure, arms };
}

export class Skaters {
  readonly group = new THREE.Group();
  #rigs: SkaterRig[] = [];
  #reduceMotion: boolean;
  #time = 0;
  #boost = 0;

  constructor(context: WorldContext) {
    this.group.name = 'IceSkaters';
    this.#reduceMotion = context.reduceMotion;
    const a = makeSkater('ruby');
    const b = makeSkater('spruce');
    this.#rigs.push({ ...a, rx: 0.6, rz: 0.34, phase: 0.65, speed: 0.255 });
    this.#rigs.push({ ...b, rx: 0.45, rz: 0.255, phase: 2.65, speed: 0.255 });
    this.#rigs.forEach((rig) => this.group.add(rig.root));
    this.#apply(0);
  }

  #apply(elapsed: number): void {
    const cr = Math.cos(POND.rot);
    const sr = Math.sin(POND.rot);
    this.#rigs.forEach((rig, index) => {
      const angle = this.#reduceMotion ? rig.phase + index * 0.4 : rig.phase + elapsed * rig.speed;
      const lx = Math.cos(angle) * rig.rx;
      const lz = Math.sin(angle) * rig.rz;
      const x = POND.x + lx * cr + lz * sr;
      const z = POND.z - lx * sr + lz * cr;
      const tx = -Math.sin(angle) * rig.rx;
      const tz = Math.cos(angle) * rig.rz;
      const wx = tx * cr + tz * sr;
      const wz = -tx * sr + tz * cr;
      rig.root.position.set(x, POND.y + 0.008 + (this.#reduceMotion ? 0 : Math.sin(elapsed * 1.7 + index) * 0.004), z);
      rig.root.rotation.y = Math.atan2(wx, wz);
      rig.figure.rotation.z = this.#reduceMotion ? 0.03 * (index === 0 ? -1 : 1) : -Math.sin(angle * 2 + 0.4) * 0.055;
      rig.figure.rotation.x = this.#reduceMotion ? 0 : Math.sin(elapsed * 1.8 + index * 1.4) * 0.025;
      rig.arms[0].rotation.x = (index === 0 ? 0.3 : 0.1) + (this.#reduceMotion ? 0 : Math.sin(elapsed * 1.3 + index) * 0.08);
      rig.arms[1].rotation.x = -0.15 + (this.#reduceMotion ? 0 : Math.sin(elapsed * 1.1 + index + 1) * 0.1);
    });
  }

  boost(amount = 1): void {
    if (this.#reduceMotion) return;
    this.#boost = Math.max(this.#boost, Math.min(1.5, Math.max(0, amount)));
  }

  update(dt: number, _elapsed: number): void {
    if (this.#reduceMotion) return;
    this.#boost = Math.max(0, this.#boost - dt * 0.32);
    this.#time += dt * (1 + this.#boost * 1.8);
    this.#apply(this.#time);
  }

  audit(): Record<string, unknown> {
    return { type: 'skaters', count: this.#rigs.length, boost: Math.round(this.#boost * 100) / 100 };
  }
}
