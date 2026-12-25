/**
 * 2.75D Graphics Renderer
 * Hybrid 2D/3D rendering with depth awareness, parallax, and pseudo-perspective
 * 
 * Key features:
 * - Depth-sorted layer rendering (Z-ordering)
 * - Parallax effects based on camera depth
 * - Pseudo-3D perspective transform on tiles
 * - Normal map lighting on flat sprites
 * - Smooth depth transitions and shadows
 */

export interface DepthLayer {
  zDepth: number;
  opacity: number;
  parallaxMultiplier: number;
  tiltStrength: number;
}

export interface Renderer2_75D {
  renderTile(ctx: CanvasRenderingContext2D, x: number, y: number, terrain: string, depth: number, seen: boolean): void;
  renderSprite(ctx: CanvasRenderingContext2D, x: number, y: number, sprite: string, depth: number, scale: number): void;
  renderShadow(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, depth: number): void;
  applyDepthShading(ctx: CanvasRenderingContext2D, depth: number): void;
  getPerspectiveTransform(x: number, y: number, depth: number): { x: number; y: number; scale: number; tilt: number };
}

/**
 * Calculate perspective transform based on depth
 * Creates subtle 3D tilt effect as if camera is tilted slightly
 */
export function getPerspectiveTransform(
  x: number,
  y: number,
  depth: number,
  cameraHeight: number = 0.3
): { x: number; y: number; scale: number; tilt: number } {
  // Depth in range [0, 1] where 0 is closest, 1 is farthest
  const normalizedDepth = Math.max(0, Math.min(1, depth));

  // Perspective scaling: closer objects are larger
  const scale = 0.85 + normalizedDepth * 0.3; // Range [0.85, 1.15]

  // Vertical offset based on camera tilt
  // Objects farther away appear higher on screen due to camera tilt
  const perspectiveShift = (1 - normalizedDepth) * 20 * cameraHeight;

  // Subtle tilt angle (in degrees) - rotate slightly for 3D feel
  const tilt = normalizedDepth * 2; // Range [0, 2] degrees

  return {
    x: x,
    y: y - perspectiveShift,
    scale,
    tilt
  };
}

/**
 * Render a tile with depth awareness and parallax
 */
export function renderTile2_75D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  depth: number,
  seen: boolean = true
): void {
  if (!seen) {
    // Unseen tiles: flat, no depth
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
    return;
  }

  const transform = getPerspectiveTransform(x, y, depth);
  const scaledWidth = width * transform.scale;
  const scaledHeight = height * transform.scale;
  const offsetX = x - (scaledWidth - width) / 2;
  const offsetY = transform.y - (scaledHeight - height) / 2;

  // Save context for transform
  ctx.save();

  // Apply rotation for subtle 3D tilt
  if (transform.tilt !== 0) {
    const centerX = offsetX + scaledWidth / 2;
    const centerY = offsetY + scaledHeight / 2;
    ctx.translate(centerX, centerY);
    ctx.rotate((transform.tilt * Math.PI) / 180);
    ctx.translate(-centerX, -centerY);
  }

  // Draw main tile
  ctx.fillStyle = color;
  ctx.fillRect(offsetX, offsetY, scaledWidth, scaledHeight);

  // Add subtle depth shading (top darker for 3D effect)
  const gradient = ctx.createLinearGradient(0, offsetY, 0, offsetY + scaledHeight);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.1)');
  gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
  ctx.fillStyle = gradient;
  ctx.fillRect(offsetX, offsetY, scaledWidth, scaledHeight);

  // Draw subtle border highlight (top/left for 3D effect)
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 * (1 - depth)})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(offsetX + 0.5, offsetY + 0.5, scaledWidth - 1, scaledHeight - 1);

  ctx.restore();
}

/**
 * Render shadow with depth-based opacity
 * Closer objects have darker, sharper shadows
 */
export function renderShadow2_75D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  depth: number
): void {
  const normalizedDepth = Math.max(0, Math.min(1, depth));

  // Shadow opacity: closer objects have more visible shadows
  const shadowOpacity = (1 - normalizedDepth) * 0.3;

  // Shadow offset: closer objects cast longer shadows
  const shadowOffset = (1 - normalizedDepth) * 8;

  // Shadow blur: distant shadows are blurrier
  const shadowBlur = 2 + normalizedDepth * 4;

  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowOpacity})`;
  ctx.filter = `blur(${shadowBlur}px)`;

  // Draw shadow slightly offset down and to the right
  ctx.fillRect(x + shadowOffset, y + shadowOffset + height * 0.5, width, height * 0.3);

  ctx.restore();
}

/**
 * Apply depth-based color grading
 * Distant objects become slightly bluish/hazier (atmospheric perspective)
 */
export function applyDepthShading(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  depth: number
): void {
  const normalizedDepth = Math.max(0, Math.min(1, depth));

  // Atmospheric perspective: distant objects fade slightly
  const atmosphereStrength = normalizedDepth * 0.15;

  ctx.fillStyle = `rgba(100, 150, 180, ${atmosphereStrength})`;
  ctx.fillRect(x, y, width, height);
}

/**
 * Calculate depth value for a tile or object based on grid position
 * Creates a smooth gradient from foreground to background
 */
export function calculateTileDepth(
  gridX: number,
  gridY: number,
  maxY: number,
  maxX: number
): number {
  // Objects higher on screen (lower Y) are farther away
  const normalizedY = gridY / maxY;

  // Add slight X variation for more complex depth
  const normalizedX = gridX / maxX;

  // Blend: primarily Y (90%) with minor X influence (10%)
  const depth = normalizedY * 0.9 + (normalizedX - 0.5) * 0.1;

  return Math.max(0, Math.min(1, depth));
}

/**
 * Layer sorting function for Z-ordering
 */
export function shouldDrawBefore(depthA: number, depthB: number): boolean {
  return depthA < depthB;
}
