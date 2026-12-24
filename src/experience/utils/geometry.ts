import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU } from './math';

export { mergeGeometries };

export function roundedBox(width: number, height: number, depth: number, radius = 0.03, segments = 2): RoundedBoxGeometry {
  const r = Math.min(radius, width * 0.45, height * 0.45, depth * 0.45);
  return new RoundedBoxGeometry(width, height, depth, segments, Math.max(0.001, r));
}

export function starShape(outer: number, inner: number, points = 4): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export function extrudedStar(outer: number, inner: number, depth = 0.05, points = 4): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(starShape(outer, inner, points), {
    depth,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: outer * 0.06,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/**
 * Flat velvet ribbon along a 3D path. `normals` define the front face at each
 * point; the strip is built from two triangles per sample.
 */
export function createRibbonGeometry(points: THREE.Vector3[], normals: THREE.Vector3[], width: number): THREE.BufferGeometry {
  const count = points.length;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  let distance = 0;
  const lengths = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    if (i === 0) tangent.subVectors(points[1], points[0]);
    else if (i === count - 1) tangent.subVectors(points[i], points[i - 1]);
    else tangent.subVectors(points[i + 1], points[i - 1]);
    tangent.normalize();
    side.crossVectors(tangent, normals[i]).normalize().multiplyScalar(width / 2);
    if (i > 0) distance += points[i].distanceTo(points[i - 1]);
    lengths[i] = distance;
    const a = points[i].clone().sub(side);
    const b = points[i].clone().add(side);
    positions.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    uvs.set([0, distance, 1, distance], i * 4);
    if (i < count - 1) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A plane with a pointed gothic-arch silhouette and normalized UVs (0..1).
 * Used for the chapel's luminous stained-glass windows.
 */
export function createPointedArchGeometry(width: number, height: number, springRatio = 0.42): THREE.PlaneGeometry {
  const shape = new THREE.Shape();
  const half = width / 2;
  const spring = height * springRatio;
  const shoulder = spring + (height - spring) * 0.06;
  shape.moveTo(-half, 0);
  shape.lineTo(-half, shoulder);
  shape.quadraticCurveTo(-half, height * 0.84, 0, height);
  shape.quadraticCurveTo(half, height * 0.84, half, shoulder);
  shape.lineTo(half, 0);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape, 18);
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + half) / width, pos.getY(i) / height);
  }
  uv.needsUpdate = true;
  return geometry as unknown as THREE.PlaneGeometry;
}

export function createRoundedRectShapeGeometry(width: number, height: number, radius: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  s.moveTo(x + radius, y);
  s.lineTo(x + width - radius, y);
  s.quadraticCurveTo(x + width, y, x + width, y + radius);
  s.lineTo(x + width, y + height - radius);
  s.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  s.lineTo(x + radius, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - radius);
  s.lineTo(x, y + radius);
  s.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ShapeGeometry(s, 8);
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + width / 2) / width, (pos.getY(i) + height / 2) / height);
  }
  uv.needsUpdate = true;
  return geometry;
}

export function makeBellGeometry(height = 0.25, radius = 0.11): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const r = radius * (0.16 + Math.pow(t, 1.6) * 0.84);
    const y = height * (1 - t);
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(radius * 1.04, -height * 0.04));
  return new THREE.LatheGeometry(pts, 20);
}

export function makeTaperedTrunk(height: number, bottomRadius: number, topRadius: number, radial = 12): THREE.CylinderGeometry {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, radial, 6, false);
  geometry.translate(0, height / 2, 0);
  return geometry;
}

export function quadGeometry(width: number, height: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(width, height, 1, 1);
  return geometry;
}

export function circlePolar(radius: number, angle: number): [number, number] {
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

export function triangularPrism(width: number, height: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2, 0);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

export function roundedRingGeometry(radius: number, tube: number, radial = 8, tubular = 64): THREE.TorusGeometry {
  return new THREE.TorusGeometry(radius, tube, radial, tubular);
}

export function toQuaternionFromYAxis(direction: THREE.Vector3): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
}

export function polarGrid(radius: number, angle: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

export interface StaticMergeReport {
  /** Meshes that were folded into merged geometries. */
  sourceMeshes: number;
  /** Merged draw-call buckets now in the scene graph. */
  mergedMeshes: number;
  /** Static meshes left on their own (transparent, instanced or single-use material). */
  leftAlone: number;
}

/**
 * Fold static opaque meshes under `root` into one BufferGeometry per
 * material / shadow-state bucket. Designed for architecture and props built
 * from many scaled boxes: it preserves world transforms and UVs, skips
 * transparent, shader, instanced and child-bearing meshes, and leaves every
 * original in place if a bucket cannot be merged.
 */
export function mergeStaticMeshes(root: THREE.Object3D): StaticMergeReport {
  root.updateMatrixWorld(true);
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    meshes: THREE.Mesh[];
    geometries: THREE.BufferGeometry[];
  }
  const buckets = new Map<string, Bucket>();
  let leftAlone = 0;

  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
      leftAlone += 1;
      return;
    }
    if (
      mesh.children.length > 0 ||
      Array.isArray(mesh.material) ||
      mesh.material.transparent ||
      (mesh.material as THREE.ShaderMaterial).isShaderMaterial ||
      !mesh.visible
    ) {
      leftAlone += 1;
      return;
    }
    const source = mesh.geometry;
    if (!source.getAttribute('position')) {
      leftAlone += 1;
      return;
    }

    // Normalise every input to non-indexed position/normal/uv so unrelated
    // ShapeGeometry, ExtrudeGeometry and BoxGeometry makers can merge.
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geometry.deleteAttribute(name);
    }
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    if (!geometry.getAttribute('uv')) {
      const count = geometry.getAttribute('position').count;
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    geometry.morphAttributes = {};
    geometry.clearGroups();
    const relative = new THREE.Matrix4().multiplyMatrices(rootInverse, mesh.matrixWorld);
    geometry.applyMatrix4(relative);

    const key = `${mesh.material.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder,
        meshes: [],
        geometries: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    bucket.geometries.push(geometry);
  });

  const removals: THREE.Mesh[] = [];
  let mergedMeshes = 0;
  for (const bucket of buckets.values()) {
    if (bucket.geometries.length < 2) {
      bucket.geometries.forEach((geometry) => geometry.dispose());
      leftAlone += bucket.meshes.length;
      continue;
    }
    const merged = mergeGeometries(bucket.geometries, false);
    bucket.geometries.forEach((geometry) => geometry.dispose());
    if (!merged) {
      // Keep the original meshes untouched if this material's geometry mix
      // cannot be merged safely.
      leftAlone += bucket.meshes.length;
      continue;
    }
    const combined = new THREE.Mesh(merged, bucket.material);
    combined.name = `merged-static-${mergedMeshes}`;
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    combined.renderOrder = bucket.renderOrder;
    combined.frustumCulled = false;
    root.add(combined);
    removals.push(...bucket.meshes);
    mergedMeshes += 1;
  }
  removals.forEach((mesh) => mesh.removeFromParent());

  // Empty helper groups left behind by folded wreaths/hats add traversal cost.
  const prune = (node: THREE.Object3D): void => {
    for (const child of [...node.children]) prune(child);
    if (node !== root && node.type === 'Group' && node.children.length === 0) node.removeFromParent();
  };
  prune(root);

  return { sourceMeshes: removals.length, mergedMeshes, leftAlone };
}

export { TAU };
