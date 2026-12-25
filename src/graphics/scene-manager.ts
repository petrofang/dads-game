import * as THREE from 'three';

/**
 * Manages the Three.js scene for 2.75D rendering.
 * Sets up 3D world with isometric-style camera, lighting, and environment.
 */
export class SceneManager {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;

  private dirLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1a0d);
    this.scene.fog = new THREE.Fog(0x0a1a0d, 100, 300);

    // 2.75D camera: orthographic with isometric projection
    // This gives the isometric look while rendering true 3D
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = 50;
    
    this.camera = new THREE.OrthographicCamera(
      -width / scale,
      width / scale,
      height / scale,
      -height / scale,
      0.1,
      1000
    );

    // Isometric angle: rotate around y-axis then x-axis
    this.camera.position.set(30, 25, 30);
    this.camera.lookAt(0, 5, 0);

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Lighting setup for dramatic stat-driven visuals
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    this.dirLight.position.set(40, 40, 40);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.left = -60;
    this.dirLight.shadow.camera.right = 60;
    this.dirLight.shadow.camera.top = 60;
    this.dirLight.shadow.camera.bottom = -60;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 500;
    this.scene.add(this.dirLight);

    // Add a subtle rim light for depth
    const rimLight = new THREE.DirectionalLight(0x4488ff, 0.3);
    rimLight.position.set(-30, 20, -40);
    this.scene.add(rimLight);

    // Handle window resize
    window.addEventListener('resize', () => this.onWindowResize());
  }

  onWindowResize(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const scale = 50;

    this.camera.left = -width / scale;
    this.camera.right = width / scale;
    this.camera.top = height / scale;
    this.camera.bottom = -height / scale;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  /**
   * Update lighting based on game state (e.g., morale, approval).
   */
  updateMoodLighting(morale: number, approval: number): void {
    // Morale affects ambient brightness (0-1)
    const moodBrightness = 0.4 + morale * 0.3;
    this.ambientLight.intensity = Math.min(1.0, moodBrightness);

    // Approval affects rim light color (happy = warm gold, sad = cool blue)
    const approvalHue = approval > 0.5 ? 0.1 : 0.6; // 0.1 = gold, 0.6 = cyan
    this.scene.fog!.color.setHSL(approvalHue, 0.5, 0.05);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
