/**
 * Mobile touch gesture support for Ember Atlas
 * Handles swipe-to-move, tap-to-select, and long-press for context menus
 */

export interface TouchGesture {
  type: 'swipe' | 'tap' | 'long-press' | 'pinch';
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  distance: number;
  angle: number;
  duration: number;
  isVertical: boolean;
  isHorizontal: boolean;
}

export class TouchGestureHandler {
  private touchStart: { x: number; y: number; t: number } | null = null;
  private longPressTimer: number | null = null;
  private minSwipeDistance = 30;
  private longPressDuration = 500;
  
  onGesture: (gesture: TouchGesture) => void = () => {};
  
  constructor(element: HTMLElement) {
    element.addEventListener('touchstart', this.handleTouchStart.bind(this));
    element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    element.addEventListener('touchend', this.handleTouchEnd.bind(this));
  }
  
  private handleTouchStart(e: TouchEvent): void {
    if (e.touches.length !== 1) {
      this.reset();
      return;
    }
    
    const touch = e.touches[0];
    this.touchStart = {
      x: touch.clientX,
      y: touch.clientY,
      t: performance.now()
    };
    
    // Set long-press timer
    this.longPressTimer = window.setTimeout(() => {
      if (this.touchStart) {
        this.onGesture({
          type: 'long-press',
          startX: this.touchStart.x,
          startY: this.touchStart.y,
          endX: this.touchStart.x,
          endY: this.touchStart.y,
          distance: 0,
          angle: 0,
          duration: performance.now() - this.touchStart.t,
          isVertical: false,
          isHorizontal: false
        });
        this.reset();
      }
    }, this.longPressDuration);
  }
  
  private handleTouchMove(e: TouchEvent): void {
    // Cancel long-press if finger moves
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }
  
  private handleTouchEnd(e: TouchEvent): void {
    if (!this.touchStart) return;
    
    // Clear long-press timer if it's still active
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
    
    const endX = e.changedTouches[0]?.clientX ?? this.touchStart.x;
    const endY = e.changedTouches[0]?.clientY ?? this.touchStart.y;
    const duration = performance.now() - this.touchStart.t;
    
    const deltaX = endX - this.touchStart.x;
    const deltaY = endY - this.touchStart.y;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
    
    if (distance < this.minSwipeDistance) {
      // Treat as tap
      this.onGesture({
        type: 'tap',
        startX: this.touchStart.x,
        startY: this.touchStart.y,
        endX,
        endY,
        distance,
        angle,
        duration,
        isVertical: false,
        isHorizontal: false
      });
    } else {
      // Treat as swipe
      const isVertical = Math.abs(deltaY) > Math.abs(deltaX);
      this.onGesture({
        type: 'swipe',
        startX: this.touchStart.x,
        startY: this.touchStart.y,
        endX,
        endY,
        distance,
        angle,
        duration,
        isVertical,
        isHorizontal: !isVertical
      });
    }
    
    this.reset();
  }
  
  private reset(): void {
    this.touchStart = null;
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }
}
