import * as THREE from 'three';

/**
 * Terrain and world environment for the 2.75D game world.
 * Includes procedural ground, villages, stat-driven ambient effects.
 */
export class WorldEnvironment {
  scene: THREE.Scene;
  terrain!: THREE.Mesh;
  villages: THREE.Group[] = [];
  ambientEffects: THREE.Points[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Create terrain ground plane
    this.createTerrain();

    // Add ambient lighting effects
    this.addAmbientEffects();
  }

  private createTerrain(): void {
    // Large procedural terrain
    const terrainGeom = new THREE.PlaneGeometry(100, 100, 32, 32);
    
    // Apply noise-based height variation
    const positionAttribute = terrainGeom.getAttribute('position');
    const positions = positionAttribute.array as Float32Array;

    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const z = positions[i + 1];
      
      // Simple Perlin-like noise (using sin/cos for performance)
      const height = 
        Math.sin(x * 0.1) * 0.3 +
        Math.cos(z * 0.1) * 0.3 +
        Math.sin(x * 0.05 + z * 0.05) * 0.4;
      
      positions[i + 2] = height;
    }
    terrainGeom.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0x2a4a2a,
      metalness: 0,
      roughness: 0.8,
      wireframe: false,
    });

    this.terrain = new THREE.Mesh(terrainGeom, terrainMat);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);

    // Add a subtle grid overlay for spatial clarity
    const gridHelper = new THREE.GridHelper(100, 20, 0x444444, 0x222222);
    gridHelper.position.y = 0.01;
    this.scene.add(gridHelper);
  }

  private addAmbientEffects(): void {
    // Floating orbs representing villages/points of interest
    for (let i = 0; i < 3; i++) {
      const x = (Math.random() - 0.5) * 60;
      const z = (Math.random() - 0.5) * 60;
      
      this.createVillageMarker(x, z);
    }

    // Ambient floating dust particles
    this.createAmbientParticles();
  }

  private createVillageMarker(x: number, z: number): void {
    const villageGroup = new THREE.Group();
    villageGroup.position.set(x, 1, z);

    // Central glowing orb
    const orbGeom = new THREE.IcosahedronGeometry(0.5, 2);
    const orbMat = new THREE.MeshBasicMaterial({
      color: 0xffcc44,
      fog: false,
    });
    const orb = new THREE.Mesh(orbGeom, orbMat);
    villageGroup.add(orb);

    // Rotating ring around village
    const ringGeom = new THREE.TorusGeometry(1.0, 0.1, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x88ff99,
      transparent: true,
      opacity: 0.5,
      fog: false,
    });
    const ring = new THREE.Mesh(ringGeom, ringMat);
    ring.rotation.x = Math.PI / 3;
    villageGroup.add(ring);

    this.scene.add(villageGroup);
    this.villages.push(villageGroup);
  }

  private createAmbientParticles(): void {
    const particleCount = 50;
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 1] = Math.random() * 50;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 100;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0x88ff99,
      size: 0.3,
      transparent: true,
      opacity: 0.3,
      fog: false,
    });

    const particles = new THREE.Points(geom, mat);
    this.scene.add(particles);
  }

  /**
   * Update terrain and environment based on global game state.
   */
  updateMoodscape(worldMorale: number, worldApproval: number): void {
    // Terrain color shifts with world morale
    const terrainHue = worldApproval > 0.5 ? 0.3 : 0.55;
    const terrainSat = Math.max(0.3, worldMorale);
    (this.terrain.material as THREE.MeshStandardMaterial).color.setHSL(terrainHue, terrainSat, 0.15);

    // Terrain roughness changes with chaos (high disobedience = rougher)
    (this.terrain.material as THREE.MeshStandardMaterial).roughness = Math.max(0.6, 0.8 - worldMorale * 0.2);

    // Village markers rotate and pulse
    for (const village of this.villages) {
      village.rotation.y += 0.002;
      
      const pulse = 1.0 + Math.sin(Date.now() * 0.003 + village.position.x) * 0.2;
      village.scale.set(pulse, pulse, pulse);
    }
  }

  dispose(): void {
    this.terrain.geometry.dispose();
    (this.terrain.material as THREE.Material).dispose();
  }
}
