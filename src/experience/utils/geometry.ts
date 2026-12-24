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

export { TAU };
