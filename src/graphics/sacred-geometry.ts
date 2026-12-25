import * as THREE from 'three';

/**
 * Sacred Geometry Generator
 * Creates Platonic solids and 4D hypershapes (tesseract, 4-simplex, etc.)
 * with dynamic materials that respond to game state.
 */

export interface SacredGeometry {
  mesh: THREE.Object3D;
  type: 'tetra' | 'cube' | 'octa' | 'dodeca' | 'icosa' | 'sphere' | 'tesseract' | '4-simplex' | 'hyper-octahedron';
  updateState(morale: number, approval: number, disobedience: number): void;
}

/**
 * Project a 4D point to 3D using stereographic projection.
 * This lets us render 4D hypershapes in 3D space.
 */
function project4Dto3D(p4: number[]): THREE.Vector3 {
  // Stereographic projection from 4D to 3D
  const scale = 2.0 / (1.0 - p4[3]);
  return new THREE.Vector3(p4[0] * scale, p4[1] * scale, p4[2] * scale);
}

/**
 * Generate vertices for a tesseract (4D hypercube).
 * Returns the 3D projection of its edges and vertices.
 */
function generateTesseract(scale: number = 1.0): { vertices: THREE.Vector3[]; edges: [number, number][] } {
  const vertices: number[][] = [];
  const edges: [number, number][] = [];

  // Generate all 16 vertices of a tesseract (all combinations of ±1 in 4D)
  for (let w = -1; w <= 1; w += 2) {
    for (let x = -1; x <= 1; x += 2) {
      for (let y = -1; y <= 1; y += 2) {
        for (let z = -1; z <= 1; z += 2) {
          vertices.push([x * scale, y * scale, z * scale, w * scale * 0.3]);
        }
      }
    }
  }

  // Connect vertices that differ by exactly one coordinate
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      let diffCount = 0;
      for (let k = 0; k < 4; k++) {
        if (vertices[i][k] !== vertices[j][k]) diffCount++;
      }
      if (diffCount === 1) {
        edges.push([i, j]);
      }
    }
  }

  const projected = vertices.map(v => project4Dto3D(v));
  return { vertices: projected, edges };
}

/**
 * Generate vertices for a 4-simplex (4D tetrahedron).
 * Returns the 3D projection.
 */
function generate4Simplex(scale: number = 1.0): { vertices: THREE.Vector3[]; edges: [number, number][] } {
  // 5 vertices of a 4-simplex in 4D
  const vertices: number[][] = [
    [1, 1, 1, 1],
    [1, -1, -1, -1],
    [-1, 1, -1, -1],
    [-1, -1, 1, -1],
    [-1, -1, -1, 1],
  ].map(v => [v[0] * scale, v[1] * scale, v[2] * scale, v[3] * scale * 0.3]);

  // All edges (5 choose 2 = 10 edges)
  const edges: [number, number][] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      edges.push([i, j]);
    }
  }

  const projected = vertices.map(v => project4Dto3D(v));
  return { vertices: projected, edges };
}

/**
 * Create a wireframe geometry from vertices and edges.
 */
function createWireframe(vertices: THREE.Vector3[], edges: [number, number][]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const [i, j] of edges) {
    positions.push(vertices[i].x, vertices[i].y, vertices[i].z);
    positions.push(vertices[j].x, vertices[j].y, vertices[j].z);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  return geom;
}

export function createTesseract(): SacredGeometry {
  const { vertices, edges } = generateTesseract(1.5);
  const geom = createWireframe(vertices, edges);

  const material = new THREE.LineBasicMaterial({
    color: 0x00ff88,
    linewidth: 2,
    fog: false,
  });

  const mesh = new THREE.LineSegments(geom, material) as unknown as THREE.Object3D;
  mesh.castShadow = false;

  return {
    mesh,
    type: 'tesseract',
    updateState(morale, approval, disobedience) {
      // Color shifts based on approval
      const hue = approval > 0.5 ? 0.3 : 0.7;
      material.color.setHSL(hue, 1.0, 0.5);

      // Rotation speed based on morale
      mesh.rotation.x += morale * 0.001;
      mesh.rotation.y += morale * 0.002;
      mesh.rotation.z += morale * 0.001;

      // Scale pulses with disobedience (chaos!)
      const pulse = 1.0 + disobedience * 0.3 * Math.sin(Date.now() * 0.003);
      mesh.scale.set(pulse, pulse, pulse);
    },
  };
}

export function create4Simplex(): SacredGeometry {
  const { vertices, edges } = generate4Simplex(1.5);
  const geom = createWireframe(vertices, edges);

  const material = new THREE.LineBasicMaterial({
    color: 0xff00ff,
    linewidth: 2,
    fog: false,
  });

  const mesh = new THREE.LineSegments(geom, material) as unknown as THREE.Object3D;
  mesh.castShadow = false;

  return {
    mesh,
    type: '4-simplex',
    updateState(morale, approval, disobedience) {
      // Color shifts with approval/morale combo
      const hue = (approval + morale) * 0.5 > 0.5 ? 0.1 : 0.9;
      material.color.setHSL(hue, 1.0, 0.5);

      // Rotation based on morale
      mesh.rotation.x += morale * 0.0015;
      mesh.rotation.y += morale * 0.001;

      // Scale pulsates
      const pulse = 1.0 + (morale - 0.5) * 0.3;
      mesh.scale.set(pulse, pulse, pulse);
    },
  };
}

/**
 * Create a standard Platonic solid with stat-driven appearance.
 */
export function createPlatonicSolid(type: 'tetra' | 'cube' | 'octa' | 'dodeca' | 'icosa' | 'sphere'): SacredGeometry {
  let geom: THREE.BufferGeometry;
  let shape: THREE.Mesh;

  switch (type) {
    case 'tetra':
      geom = new THREE.TetrahedronGeometry(1, 0);
      break;
    case 'cube':
      geom = new THREE.BoxGeometry(1.5, 1.5, 1.5);
      break;
    case 'octa':
      geom = new THREE.OctahedronGeometry(1, 0);
      break;
    case 'dodeca':
      geom = new THREE.DodecahedronGeometry(1, 0);
      break;
    case 'icosa':
      geom = new THREE.IcosahedronGeometry(1, 0);
      break;
    case 'sphere':
      geom = new THREE.IcosahedronGeometry(1, 4);
      break;
    default:
      geom = new THREE.OctahedronGeometry(1);
  }

  const material = new THREE.MeshStandardMaterial({
    color: 0x2a8f5e,
    metalness: 0.3,
    roughness: 0.4,
    emissive: 0x1a4f3e,
  });

  shape = new THREE.Mesh(geom, material);
  shape.castShadow = true;
  shape.receiveShadow = true;

  return {
    mesh: shape,
    type,
    updateState(morale, approval, disobedience) {
      // Color: approval affects hue, morale affects saturation
      const hue = approval > 0.5 ? 0.4 : 0.6;
      const saturation = Math.max(0.3, morale);
      material.color.setHSL(hue, saturation, 0.3);

      // Emissive glow based on legacy/approval
      material.emissive.setHSL(hue, saturation, Math.max(0.1, approval * 0.3));

      // Rotation based on morale
      shape.rotation.x += morale * 0.002;
      shape.rotation.y += morale * 0.003;
      shape.rotation.z += morale * 0.001;

      // Scale wobbles with disobedience (instability)
      const wobble = 1.0 + disobedience * 0.2 * Math.sin(Date.now() * 0.004);
      shape.scale.set(wobble, wobble, wobble);

      // Position bobs up/down based on morale
      shape.position.y = morale * 0.5 - 0.25;
    },
  };
}
