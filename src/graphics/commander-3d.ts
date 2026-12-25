import * as THREE from 'three';

/**
 * 3D Commander entity that visually reflects morale, approval, and disobedience.
 * Uses a procedural character built from geometric shapes.
 */
export class Commander3D {
  mesh: THREE.Group;
  position: THREE.Vector3;
  
  private body: THREE.Mesh;
  private head: THREE.Mesh;
  private aura: THREE.Mesh;
  private disobedienceParticles: THREE.Points | null = null;

  morale: number = 0.5;
  approval: number = 0.5;
  disobedience: number = 0;

  constructor(x: number, z: number, commanderName: string) {
    this.mesh = new THREE.Group();
    this.position = new THREE.Vector3(x, 0, z);
    this.mesh.position.copy(this.position);

    // Body: capsule-like shape
    const bodyGeom = new THREE.CapsuleGeometry(0.3, 1.0, 4, 8);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x4a7c59,
      metalness: 0.2,
      roughness: 0.6,
    });
    this.body = new THREE.Mesh(bodyGeom, bodyMat);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.position.y = 0.5;
    this.mesh.add(this.body);

    // Head: sphere, positioned on top
    const headGeom = new THREE.IcosahedronGeometry(0.25, 2);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x8b7355,
      metalness: 0.1,
      roughness: 0.5,
    });
    this.head = new THREE.Mesh(headGeom, headMat);
    this.head.castShadow = true;
    this.head.receiveShadow = true;
    this.head.position.y = 1.3;
    this.mesh.add(this.head);

    // Aura: glowing sphere around commander
    const auraGeom = new THREE.IcosahedronGeometry(0.6, 3);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.3,
      fog: false,
    });
    this.aura = new THREE.Mesh(auraGeom, auraMat);
    this.aura.position.y = 0.6;
    this.mesh.add(this.aura);

    // Add a name label (using sprite for efficiency)
    this.addLabel(commanderName);
  }

  private addLabel(name: string): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, 256, 64);
    
    ctx.fillStyle = '#f0dfab';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.y = 2.0;
    sprite.scale.set(1.5, 0.4, 1);
    this.mesh.add(sprite);
  }

  /**
   * Update the commander's appearance based on game state.
   */
  updateState(morale: number, approval: number, disobedience: number): void {
    this.morale = morale;
    this.approval = approval;
    this.disobedience = disobedience;

    // Body color: approval affects hue (green = happy, blue = sad)
    const bodyHue = approval > 0.5 ? 0.3 : 0.55;
    const bodySat = Math.max(0.4, morale);
    (this.body.material as THREE.MeshStandardMaterial).color.setHSL(bodyHue, bodySat, 0.3);

    // Head color shifts with morale
    const headBrightness = Math.max(0.2, morale * 0.5);
    (this.head.material as THREE.MeshStandardMaterial).color.setHSL(0.03, 0.4, headBrightness + 0.3);

    // Aura: approval and legacy affect color and brightness
    const auraHue = disobedience > 0.5 ? 0.0 : (approval > 0.5 ? 0.3 : 0.6);
    (this.aura.material as THREE.MeshBasicMaterial).color.setHSL(auraHue, 1.0, 0.5);
    (this.aura.material as THREE.MeshBasicMaterial).opacity = 0.2 + morale * 0.3;

    // Body deformations: low morale = slouch, high disobedience = twitchy
    this.body.scale.y = 1.0 - disobedience * 0.2;
    this.body.scale.x = 1.0 + disobedience * 0.1;
    this.body.scale.z = 1.0 + disobedience * 0.1;

    // Head rotation: low approval = looking down, high disobedience = erratic
    this.head.rotation.x = approval < 0.3 ? -0.3 : (disobedience > 0.5 ? Math.sin(Date.now() * 0.01) * 0.3 : 0);
    this.head.rotation.z = disobedience * 0.3 * Math.sin(Date.now() * 0.005);

    // Position bobs with morale
    this.mesh.position.y = morale * 0.3;

    // Create particles for high disobedience
    if (disobedience > 0.6 && !this.disobedienceParticles) {
      this.createDisobedienceParticles();
    } else if (disobedience < 0.4 && this.disobedienceParticles) {
      this.mesh.remove(this.disobedienceParticles);
      this.disobedienceParticles = null;
    }

    // Update particle positions
    if (this.disobedienceParticles) {
      this.updateDisobedienceParticles();
    }

    // Overall rotation: subtle animation
    this.mesh.rotation.y += 0.0005;
  }

  private createDisobedienceParticles(): void {
    const particleCount = 20;
    const positions = new Float32Array(particleCount * 3);
    
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 1.0;
      positions[i * 3 + 1] = Math.random() * 1.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.0;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xff3333,
      size: 0.1,
      transparent: true,
      opacity: 0.6,
      fog: false,
    });

    this.disobedienceParticles = new THREE.Points(geom, mat);
    this.mesh.add(this.disobedienceParticles);
  }

  private updateDisobedienceParticles(): void {
    if (!this.disobedienceParticles) return;

    const positions = (this.disobedienceParticles.geometry as THREE.BufferGeometry).attributes.position.array as Float32Array;
    const time = Date.now() * 0.005;

    for (let i = 0; i < positions.length / 3; i++) {
      positions[i * 3] += Math.sin(time + i) * 0.02;
      positions[i * 3 + 1] += 0.01;
      positions[i * 3 + 2] += Math.cos(time + i) * 0.02;

      // Wrap around
      if (positions[i * 3 + 1] > 2.0) {
        positions[i * 3 + 1] = 0;
      }
    }

    (this.disobedienceParticles.geometry as THREE.BufferGeometry).attributes.position.needsUpdate = true;

    // Fade out as disobedience decreases
    (this.disobedienceParticles.material as THREE.PointsMaterial).opacity = Math.max(0, this.disobedience - 0.3);
  }

  dispose(): void {
    this.mesh.traverse((child: THREE.Object3D) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
      if (child instanceof THREE.Points) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    });
  }
}
