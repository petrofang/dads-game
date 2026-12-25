/**
 * Mobile-first layout system
 * Game board is always primary and visible.
 * Menus are toggle-able panels that overlay or sit beside.
 */

export function createMobileLayout(): {
  shell: HTMLElement;
  gameBoard: HTMLCanvasElement;
  hudBar: HTMLElement;
  panels: Map<string, HTMLElement>;
} {
  const shell = document.createElement('main');
  shell.className = 'shell';

  // Game board - always visible, always primary
  const gameBoard = document.createElement('canvas');
  gameBoard.className = 'game-board';
  gameBoard.setAttribute('width', '1440');
  gameBoard.setAttribute('height', '900');
  
  // HUD bar at bottom (mobile) or top-right (desktop)
  const hudBar = createHudBar();
  
  // Create named panels for menus
  const panelNames = ['life', 'party', 'politics', 'log'];
  const panels = new Map<string, HTMLElement>();
  
  panelNames.forEach(name => {
    const panel = document.createElement('aside');
    panel.className = `panel panel-${name}`;
    panel.setAttribute('data-panel', name);
    panel.setAttribute('aria-label', name);
    panels.set(name, panel);
  });

  // Assemble layout
  shell.appendChild(gameBoard);
  shell.appendChild(hudBar);
  panels.forEach(panel => shell.appendChild(panel));

  return { shell, gameBoard, hudBar, panels };
}

function createHudBar(): HTMLElement {
  const hudBar = document.createElement('div');
  hudBar.className = 'hud-bar';
  
  // Mobile: bottom tab bar with icons
  // Desktop: top-right corner buttons
  
  const tabs = [
    { id: 'tab-life', label: '♥', panel: 'life' },
    { id: 'tab-party', label: '⚔', panel: 'party' },
    { id: 'tab-politics', label: '👥', panel: 'politics' },
    { id: 'tab-log', label: '📜', panel: 'log' },
  ];
  
  tabs.forEach(tab => {
    const btn = document.createElement('button');
    btn.id = tab.id;
    btn.className = 'tab-button';
    btn.setAttribute('data-panel', tab.panel);
    btn.textContent = tab.label;
    btn.setAttribute('aria-pressed', 'false');
    hudBar.appendChild(btn);
  });

  return hudBar;
}

export function setupPanelToggle(hudBar: HTMLElement, panels: Map<string, HTMLElement>): void {
  const buttons = hudBar.querySelectorAll<HTMLButtonElement>('.tab-button');
  
  let activePanel: string | null = null;

  buttons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const panelName = btn.getAttribute('data-panel');
      if (!panelName) return;

      const panel = panels.get(panelName);
      if (!panel) return;

      const isActive = btn.getAttribute('aria-pressed') === 'true';
      
      // Close all other panels
      buttons.forEach(b => b.setAttribute('aria-pressed', 'false'));
      panels.forEach(p => p.classList.remove('active'));

      // Toggle the clicked panel
      if (!isActive) {
        btn.setAttribute('aria-pressed', 'true');
        panel.classList.add('active');
        activePanel = panelName;
      } else {
        activePanel = null;
      }
    });
  });
}
