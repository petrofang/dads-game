# Mobile-First Implementation Guide

## Architecture Overview

The game has been completely restructured to prioritize mobile devices while maintaining full desktop support. The key philosophy is: **the game board is always visible and interactive**.

## Layout System

### Component Hierarchy

```
shell (main container, position: absolute, full viewport)
├── game-board (canvas, position: absolute, fill entire viewport)
├── hud-bar (position: fixed, bottom on mobile / top-right on desktop)
│   ├── tab-life (button with aria-pressed)
│   ├── tab-party (button with aria-pressed)
│   ├── tab-politics (button with aria-pressed)
│   └── tab-log (button with aria-pressed)
├── panel-life (position: fixed, slides in from right)
├── panel-party (position: fixed, slides in from right)
├── panel-politics (position: fixed, slides in from right)
├── panel-log (position: fixed, slides in from right)
└── [modals] (position: fixed, appear above all, z-index: 90+)
    ├── modal (events/choices)
    ├── death (heir selection)
    └── combat (spell pad)
```

### Responsive Breakpoints

**Mobile (<481px)**
- Panels: 100% width, full screen overlay
- HUD: Bottom tab bar, 60px height
- Touch targets: 48px minimum
- Fonts: Optimized for small screens

**Tablet (481px - 1024px)**
- Panels: 320px side panels
- HUD: Bottom tab bar
- Touch targets: 48px+ (comfortable for fingers)
- Landscape and portrait support

**Desktop (>1024px)**
- Panels: 360px sidebar, top-right positioned
- HUD: 50px icons in vertical column, top-right
- Panels show/hide with smooth slide animation
- Keyboard shortcuts supported

## CSS Variables

```css
--panel-width: 85vw (scales on mobile)
--panel-max-width: 360px (desktop maximum)
--hud-height: 60px (mobile) / auto (desktop)
--transition-speed: 180ms (smooth but snappy)
--touch-target: 48px (Apple HIG standard)
--safe-area-left/right: env() (notch support)
```

## Panel Management

### Panel States

Each panel has two states:

**Inactive (closed)**
- `right: -100%` (off-screen to the right)
- `aria-pressed="false"` on button
- Not interactable

**Active (open)**
- `right: 0` (visible)
- `aria-pressed="true"` on button  
- Full focus and interaction

### Transitions

- Slide animation: `cubic-bezier(0.4, 0, 0.2, 1)` (material motion)
- Duration: 180ms (feels responsive)
- Semi-transparent backdrop when active (30% overlay)
- Uses `backdrop-filter: blur()` for depth

### Content Structure

Each panel contains:

```html
<aside class="panel panel-{name}" data-panel="{name}">
  <h2>Panel Title</h2>
  
  <!-- Content rows -->
  <div class="panel-row">
    <span>Label</span>
    <b>Value</b>
  </div>
  
  <!-- Action buttons -->
  <div class="panel-actions">
    <button>Action 1</button>
    <button class="primary">Primary Action</button>
  </div>
</aside>
```

## Touch and Input

### Supported Gestures

**Tap**
- Single finger touch < 30px distance
- Used for: selection, button clicks, moving to tile

**Swipe**
- Single finger touch > 30px distance
- Angle-based: vertical vs horizontal
- Used for: map navigation, panel dismissal

**Long-Press** (500ms+)
- Single finger held in place
- Used for: context menus, alternate actions

**Pointer Events** (mouse + touch)
- Using `pointer*` events (not separate mouse/touch)
- Fallback for desktop mouse input
- Touch action: `none` on canvas to prevent scroll

### Canvas Interaction

```typescript
canvas.addEventListener('pointerdown', handleCanvasClick);
canvas.addEventListener('pointermove', handleCanvasMove);
canvas.addEventListener('pointerup', handleCanvasRelease);
```

Properties:
- `touch-action: none` - Prevent browser defaults
- `pointer-events: auto` - Capture all pointer events
- Coordinates: `clientX/Y` (device pixels)

## Component Integration

### Tab Button System

```typescript
// Get all tab buttons
const buttons = shell.querySelectorAll('.tab-button');

// Get panels
const panels = new Map([
  ['life', shell.querySelector('.panel-life')],
  ['party', shell.querySelector('.panel-party')],
  // ...
]);

// On button click
buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    // Toggle panel
    const panelName = btn.getAttribute('data-panel');
    const isActive = btn.getAttribute('aria-pressed') === 'true';
    
    // Close all
    buttons.forEach(b => b.setAttribute('aria-pressed', 'false'));
    panels.forEach(p => p.classList.remove('active'));
    
    // Open clicked panel
    if (!isActive) {
      btn.setAttribute('aria-pressed', 'true');
      panels.get(panelName).classList.add('active');
    }
  });
});
```

## Mobile-Specific Features

### Safe Area Insets

```css
padding-right: max(8px, var(--safe-area-right, 0));
```

This ensures UI stays clear of notches and rounded corners on modern phones.

### Touch-Optimized Buttons

```css
button {
  min-height: var(--touch-target); /* 48px */
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
```

### Viewport Configuration

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="theme-color" content="#071019" />
```

Ensures proper scaling and status bar coloring.

## Performance Considerations

### CSS Optimization

- Use `transform: translateX()` for panel sliding (GPU accelerated)
- Avoid layout thrashing with panel transitions
- Minimal repaints during animation

### Touch Performance

- Passive event listeners where possible
- Debounce frequent events
- Use `requestAnimationFrame` for smooth animations

### Canvas Rendering

- Only redraw when game state changes
- Use `image-rendering: crisp-edges` for pixel art
- Optimize for 60fps on mobile devices

## Accessibility

### Semantic HTML

- Use `<aside>` for panel containers
- Use `<button>` with proper `aria-*` attributes
- Label interactive elements

### Keyboard Navigation

- Tab through buttons in order
- Enter/Space to activate buttons
- Escape to close panels (future enhancement)

### Screen Readers

- `aria-pressed` indicates button state
- `aria-label` describes panel purpose
- Skip links for quick navigation (future)

## Testing

### Mobile Testing

```bash
# Remote testing on mobile browser
npm run dev  # Then visit http://[your-ip]:5173 on phone

# Browser DevTools mobile emulation
# Chrome: F12 > toggle device toolbar
```

### Touch Event Testing

- Use browser touch emulation in DevTools
- Test on actual devices (gestures feel different)
- Verify buttons are accessible with thumb

### Responsive Testing

- Test all three breakpoints
- Verify no content overflow
- Check panel transitions smoothly
- Validate touch targets are reachable

## Future Enhancements

### Planned Features

- [ ] Swipe-to-close panels
- [ ] Gesture-based map pan/zoom
- [ ] Haptic feedback on mobile
- [ ] Landscape/portrait orientation handling
- [ ] Bottom sheet pattern for some panels
- [ ] Voice control integration

### Browser Compatibility

- Chrome/Edge: Full support
- Firefox: Full support  
- Safari iOS: Full support (test safe areas)
- Samsung Internet: Full support

## Troubleshooting

### Panel Won't Close

- Check `aria-pressed` state
- Verify panel has `active` class
- Ensure click handler is bound

### Touch Not Responsive

- Verify `touch-action: none` on canvas
- Check pointer event listeners
- Test in DevTools with touch emulation

### Canvas Blurry on Mobile

- Use `image-rendering: crisp-edges`
- Verify device pixel ratio handling
- Test on actual device (emulation differs)

## References

- [MDN: Touch Events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events)
- [Apple HIG: Touch Targets](https://developer.apple.com/design/human-interface-guidelines/)
- [CSS Containment for Performance](https://developer.mozilla.org/en-US/docs/Web/CSS/contain)
- [Mobile Web Best Practices](https://web.dev/mobile-web-best-practices/)
