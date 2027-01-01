(() => {
'use strict';

// ============================================================ bridge
// Bound by the Go host in the real app; faked with an echo shell in a browser preview.
const HOST = typeof window.nt_spawn === 'function';
const host = HOST ? {
  shells: () => window.nt_shells(),
  spawn: (s, c, r) => window.nt_spawn(s, c, r, cfg.autocomplete, !!cfg.tabMenu, cfg.startDir || ''),
  write: (id, d) => window.nt_write(id, d),
  resize: (id, c, r) => window.nt_resize(id, c, r),
  kill: (id) => window.nt_kill(id),
  clipGet: () => window.nt_clip_get(),
  clipSet: (s) => window.nt_clip_set(s),
  open: (u) => window.nt_open(u),
  title: (t) => window.nt_title(t),
  chrome: (light) => window.nt_chrome && window.nt_chrome(light),
  quit: () => window.nt_quit && window.nt_quit(),
  frameless: () => (window.nt_frameless ? window.nt_frameless() : false),
  glass: () => (window.nt_glass ? window.nt_glass() : false),
  material: (m) => window.nt_material && window.nt_material(m),
  win: (a) => (window.nt_win ? window.nt_win(a) : false),
  dotbar: () => (window.nt_dotbar ? window.nt_dotbar() : ''),
  load: () => window.nt_config_load(),
  save: (s) => window.nt_config_save(s),
} : (() => {
  let n = 0; const line = {};
  const emit = (id, s) => setTimeout(() => window.nt.out(id, btoa(unescape(encodeURIComponent(s)))), 0);
  const prompt = '\x1b[38;2;215;25;33m●\x1b[0m \x1b[1mPS\x1b[0m C:\\Users\\you> ';
  return {
    shells: async () => [{ id: 'pwsh', name: 'PowerShell 7' }, { id: 'cmd', name: 'Command Prompt' }, { id: 'wsl', name: 'WSL' }],
    spawn: async (s) => { const id = ++n; line[id] = ''; emit(id, 'PowerShell 7.5.4\r\n\r\n' + prompt); return { id, name: s === 'cmd' ? 'Command Prompt' : s === 'wsl' ? 'WSL' : 'PowerShell 7' }; },
    write: async (id, d) => { for (const ch of d) {
      if (ch === '\r') { const l = line[id]; line[id] = ''; emit(id, '\r\n' + (l ? 'echo: ' + l + '\r\n' : '') + prompt); }
      else if (ch === '\x7f') { if (line[id]) { line[id] = line[id].slice(0, -1); emit(id, '\b \b'); } }
      else if (ch === '\x07') emit(id, '\x07');
      else if (ch >= ' ') { line[id] += ch; emit(id, ch); } } },
    resize: async () => {}, kill: async () => {},
    clipGet: async () => (navigator.clipboard ? navigator.clipboard.readText() : ''),
    clipSet: async (s) => navigator.clipboard && navigator.clipboard.writeText(s),
    open: (u) => window.open(u), title: (t) => { document.title = t; }, chrome: () => {}, quit: () => {},
    frameless: async () => true, glass: async () => false, material: () => {},
    dotbar: async () => JSON.stringify({ ThemePreset: 'sakura', Theme: 'Light', AccentColor: '#DB5584' }),
    win: async (a) => (a === 'max' ? !document.body.classList.contains('maximized') : document.body.classList.contains('maximized')),
    load: async () => localStorage.getItem('ntcfg') || '', save: async (s) => localStorage.setItem('ntcfg', s),
  };
})();

// ============================================================ themes, palettes, fonts
const PAL = {
  dark: { black: '#1a1a1a', red: '#d71921', green: '#9ec49a', yellow: '#e0c98f', blue: '#8fa8c8', magenta: '#c4a0c0', cyan: '#94c4c2', white: '#d0d0d0',
    brightBlack: '#5c5c5c', brightRed: '#ff3b43', brightGreen: '#c0e3ba', brightYellow: '#f3e0ad', brightBlue: '#b4c9e4', brightMagenta: '#e0c0dc', brightCyan: '#b8e2df', brightWhite: '#ffffff' },
  dim: { black: '#262626', red: '#e0464d', green: '#a3c49f', yellow: '#d9c591', blue: '#93a9c6', magenta: '#c2a2bf', cyan: '#98c2c0', white: '#c8c8c8',
    brightBlack: '#6a6a6a', brightRed: '#ff5a61', brightGreen: '#bfdcb9', brightYellow: '#ecdbab', brightBlue: '#b2c6e0', brightMagenta: '#dcbfd8', brightCyan: '#b6dcd9', brightWhite: '#f5f5f5' },
  midnight: { black: '#1b2030', red: '#ff5c6c', green: '#8fd3a8', yellow: '#e8cf8a', blue: '#7aa2ff', magenta: '#c49cff', cyan: '#7fd6e0', white: '#c9d1e6',
    brightBlack: '#566080', brightRed: '#ff7b88', brightGreen: '#aee8c2', brightYellow: '#f5e2a8', brightBlue: '#a2bfff', brightMagenta: '#d9bdff', brightCyan: '#a5e8ef', brightWhite: '#ffffff' },
  mono: { black: '#1a1a1a', red: '#d71921', green: '#e6e6e6', yellow: '#c8c8c8', blue: '#a6a6a6', magenta: '#bcbcbc', cyan: '#d6d6d6', white: '#d0d0d0',
    brightBlack: '#5c5c5c', brightRed: '#ff3b43', brightGreen: '#ffffff', brightYellow: '#e6e6e6', brightBlue: '#cfcfcf', brightMagenta: '#dcdcdc', brightCyan: '#f0f0f0', brightWhite: '#ffffff' },
  light: { black: '#111111', red: '#c4141c', green: '#3e7a3a', yellow: '#8a6a14', blue: '#2f5a8c', magenta: '#7d3f78', cyan: '#2d7470', white: '#bdbdb9',
    brightBlack: '#6e6e6a', brightRed: '#e0262e', brightGreen: '#4f9a4a', brightYellow: '#a8841f', brightBlue: '#3d70ad', brightMagenta: '#9a5194', brightCyan: '#3a908b', brightWhite: '#000000' },
};
const THEMES = {
  dark:     { bg: '#000000', fg: '#f2f2f2', pal: 'dark',     light: false },
  dim:      { bg: '#121212', fg: '#e4e4e4', pal: 'dim',      light: false },
  midnight: { bg: '#070912', fg: '#e3e8f4', pal: 'midnight', light: false },
  mono:     { bg: '#000000', fg: '#ededed', pal: 'mono',     light: false },
  light:    { bg: '#ffffff', fg: '#000000', pal: 'light',    light: true },
  paper:    { bg: '#f4f0e7', fg: '#1d1b16', pal: 'light',    light: true },
};
// The 25 colour themes from DotBar 1.0, taken from DotBar itself:
// [id, name, description, mode, accent, panel (terminal background), text]
const DOTBAR = [
  ["nothing", "Nothing", "Light grey, black and Nothing red", "Light", "#D71921", "#F2F2F2", ""],
  ["nothingdark", "Nothing dark", "Black with Nothing red", "Dark", "#D71921", "#0A0A0A", ""],
  ["sakura", "Sakura", "Made for your cherry-blossom wallpaper: blossom pink on soft blush glass, pink widgets", "Light", "#DB5584", "#F7D9E3", "#3B2230"],
  ["sakuraglass", "Sakura glass", "Blossom pink with frosted see-through widgets", "Light", "#DB5584", "#FBEFF3", "#33202A"],
  ["sakuranight", "Sakura night", "Blossom pink on black", "Dark", "#F06C9B", "#2A1620", "#F7E4EB"],
  ["midnight", "Midnight", "Navy and soft blue", "Dark", "#7C9CFF", "#0F1424", "#E8EDF7"],
  ["forest", "Forest", "Dark with a moss green", "Dark", "#6FBF73", "#101A12", "#E6F0E6"],
  ["ocean", "Ocean", "Light with a sea blue", "Light", "#1E88E5", "#E6F1FA", "#132235"],
  ["sunset", "Sunset", "Warm orange on light", "Light", "#FF7A45", "#FFF1E8", "#2E1C12"],
  ["lavender", "Lavender", "Soft purple on light", "Light", "#9C7BE8", "#F1ECFB", "#251D38"],
  ["mono", "Mono", "Black and white only", "Light", "#111111", "#FFFFFF", ""],
  ["monodark", "Mono dark", "White on black", "Dark", "#F5F5F5", "#000000", ""],
  ["gold", "Gold", "Black with warm gold", "Dark", "#E2B355", "#141109", "#F3EBDA"],
  ["mint", "Mint", "Fresh mint on light", "Light", "#2BB59A", "#E7F7F2", "#12302A"],
  ["cherry", "Cherry", "Deep red on dark", "Dark", "#FF3355", "#1A0A0D", "#F6E6E9"],
  ["misty", "Misty forest", "Made for foggy pine wallpapers: deep green-grey with a soft sage accent", "Dark", "#9FB8A8", "#2B302D", "#E6ECE8"],
  ["graphite", "Graphite", "Soft dark grey with Nothing red", "Dark", "#D71921", "#2A2A2A", "#EDEDED"],
  ["paper", "Paper", "Warm paper white with red ink", "Light", "#D71921", "#F3EFE6", "#1C1A17"],
  ["nord", "Nord", "Arctic blue-grey with frost cyan", "Dark", "#88C0D0", "#2E3440", "#ECEFF4"],
  ["dracula", "Dracula", "Night purple with violet", "Dark", "#BD93F9", "#282A36", "#F8F8F2"],
  ["solarized", "Solarized", "Cream with a calm blue", "Light", "#268BD2", "#FDF6E3", "#073642"],
  ["matcha", "Matcha", "Pale green tea with olive", "Light", "#7A9A3A", "#EEF2E4", "#1F2A14"],
  ["coral", "Coral", "Peach white with living coral", "Light", "#FF6B6B", "#FFF0EE", "#2E1614"],
  ["neon", "Neon", "Black with electric mint", "Dark", "#00E5A0", "#050807", "#E8FFF6"],
  ["rosegold", "Rose gold", "Blush with warm copper", "Light", "#C9826B", "#F7EDE8", "#2E1E18"]
];
for (const [id, name, desc, mode, accent, bg, text] of DOTBAR) {
  const light = mode === 'Light';
  THEMES['db-' + id] = { bg, fg: text || (light ? '#111111' : '#F3F3F3'), pal: light ? 'light' : 'dark', light, accent, name, desc, group: 'dotbar' };
}
const OWN_NAMES = { dark: 'Dark', dim: 'Dim', midnight: 'Midnight', mono: 'Mono', light: 'Light', paper: 'Paper' };
for (const [k, n] of Object.entries(OWN_NAMES)) Object.assign(THEMES[k], { name: n, group: 'own' });
const ACCENTS = { theme: null, red: '#d71921', ink: null, amber: '#ff8a00', lime: '#9bd12a', teal: '#14b8a6', blue: '#2f6bff', violet: '#8b5cf6', pink: '#ff3d7f' };
const FONTS = {
  mono:     { family: "'JetBrains Mono NT', Consolas, monospace", lh: 1.25, weights: { light: '300', regular: '400', medium: '500' }, bold: '700' },
  dot:      { family: "'Doto NT', 'JetBrains Mono NT', monospace", lh: 1.15, weights: { light: '800', regular: '800', medium: '900' }, bold: '900' },
  cascadia: { family: "'Cascadia Mono', 'Cascadia Code', Consolas, monospace", lh: 1.2, weights: { light: '300', regular: '400', medium: '600' }, bold: '700' },
  consolas: { family: "Consolas, 'JetBrains Mono NT', monospace", lh: 1.2, weights: { light: '400', regular: '400', medium: '400' }, bold: '700' },
};

// ============================================================ settings schema
const SECTIONS = [
  ['presets', 'Presets', 'One-click looks. Everything stays editable.'],
  ['look', 'Appearance', 'Colour, surface and shape'],
  ['window', 'Window', 'Material, frame and focus'],
  ['bar', 'Bar & tabs', 'What the top bar shows'],
  ['status', 'Status bar', 'The line along the bottom'],
  ['text', 'Text', 'Fonts and spacing'],
  ['cursor', 'Cursor', 'Cursor and scrolling'],
  ['effects', 'Effects', 'Glow, grain and light'],
  ['motion', 'Motion', 'Every animation, tuned'],
  ['sound', 'Bell', 'Alerts from the shell'],
  ['input', 'Copy & paste', 'Clipboard and mouse'],
  ['tabs', 'Behaviour', 'Tabs, windows and startup'],
  ['shell', 'Shell', 'Shells and autocomplete'],
  ['keys', 'Shortcuts', 'Keyboard reference'],
];
const S = (section, key, label, type, def, extra = {}) => ({ section, key, label, type, def, ...extra });
const G = (section, label) => ({ section, type: 'group', label });
const SCHEMA = [
  G('look', 'Colour'),
  S('look', 'theme', 'Theme', 'themes', 'system', { opts: [['system', 'Auto'], ['dotbar', 'Match DotBar'], ...Object.entries(THEMES).map(([k, t]) => [k, t.name])] }),
  S('look', 'accent', 'Accent', 'swatch', 'theme', { opts: [...Object.keys(ACCENTS), 'custom'], hint: 'First dot uses the theme’s own accent' }),
  S('look', 'bgColor', 'Background colour', 'color', '', { hint: 'Overrides the theme' }),
  S('look', 'fgColor', 'Text colour', 'color', '', { hint: 'Overrides the theme' }),
  S('look', 'selection', 'Selection', 'seg', 'neutral', { opts: [['neutral', 'Neutral'], ['accent', 'Accent']] }),
  G('look', 'Surface'),
  S('look', 'background', 'Pattern', 'seg', 'dots', { opts: [['dots', 'Dots'], ['lines', 'Grid'], ['cross', 'Cross'], ['solid', 'None']] }),
  S('look', 'gridSize', 'Pattern size', 'seg', 'medium', { opts: [['small', 'S'], ['medium', 'M'], ['large', 'L']] }),
  S('look', 'gridOpacity', 'Pattern strength', 'range', 50, { min: 0, max: 100, step: 1, unit: '%' }),
  S('look', 'radius', 'Roundness', 'range', 14, { min: 0, max: 20, step: 1, unit: 'px' }),
  S('look', 'density', 'Density', 'seg', 'regular', { opts: [['compact', 'Compact'], ['regular', 'Regular'], ['comfy', 'Comfy']] }),
  S('look', 'padding', 'Terminal padding', 'seg', 'medium', { opts: [['none', 'None'], ['small', 'S'], ['medium', 'M'], ['large', 'L']] }),
  G('look', 'Readability'),
  S('look', 'contrast', 'Boost contrast', 'switch', false, { hint: 'Keeps dim colours readable' }),
  S('look', 'boldBright', 'Bold as bright', 'switch', true),

  S('window', 'material', 'Material', 'seg', 'solid', { opts: [['solid', 'Solid'], ['mica', 'Mica'], ['acrylic', 'Acrylic']], hint: 'Windows 11 glass · first switch needs a restart' }),
  S('window', 'glassOpacity', 'Glass tint', 'range', 55, { min: 0, max: 100, step: 1, unit: '%' }),
  S('window', 'sheetBlur', 'Frosted panels', 'switch', true, { hint: 'Blur behind menus and settings' }),
  S('window', 'dimInactive', 'Fade when unfocused', 'switch', true),
  S('window', 'barLine', 'Hairlines', 'switch', true, { hint: 'Thin lines around the bars' }),
  G('window', 'Frame'),
  S('window', 'nativeTitleBar', 'Windows title bar', 'switch', false, { hint: 'Restart to apply' }),
  S('window', 'winButtons', 'Window buttons', 'seg', 'icons', { opts: [['icons', 'Icons'], ['dots', 'Dots']] }),
  S('window', 'winSide', 'Button side', 'seg', 'right', { opts: [['left', 'Left'], ['right', 'Right']] }),

  G('bar', 'Layout'),
  S('bar', 'chrome', 'Chrome', 'seg', 'minimal', { opts: [['full', 'Full'], ['minimal', 'Minimal'], ['zen', 'Zen']], hint: 'Minimal hides controls until hover · Zen hides the bar' }),
  S('bar', 'barPosition', 'Bar position', 'seg', 'top', { opts: [['top', 'Top'], ['bottom', 'Bottom']] }),
  S('bar', 'tabAlign', 'Tab alignment', 'seg', 'left', { opts: [['left', 'Left'], ['center', 'Centre']] }),
  G('bar', 'Tabs'),
  S('bar', 'tabStyle', 'Tab style', 'seg', 'pill', { opts: [['pill', 'Pill'], ['outline', 'Outline'], ['underline', 'Line'], ['text', 'Dot']] }),
  S('bar', 'tabWidth', 'Tab width', 'seg', 'auto', { opts: [['compact', 'Compact'], ['auto', 'Auto'], ['wide', 'Wide']] }),
  S('bar', 'tabNumbers', 'Tab numbers', 'switch', true),
  S('bar', 'closeButtons', 'Close buttons', 'seg', 'hover', { opts: [['hover', 'On hover'], ['always', 'Always'], ['never', 'Never']] }),
  S('bar', 'hideSingle', 'Hide a lone tab', 'switch', true, { hint: 'No tab chip when only one is open' }),
  G('bar', 'Extras'),
  S('bar', 'brand', 'Accent dot', 'seg', 'still', { opts: [['off', 'Off'], ['still', 'Still'], ['pulse', 'Pulse']] }),
  S('bar', 'clock', 'Clock', 'seg', '24h', { opts: [['off', 'Off'], ['24h', '24h'], ['12h', '12h']] }),
  S('bar', 'clockFont', 'Clock font', 'seg', 'dot', { opts: [['dot', 'Dot'], ['mono', 'Mono']] }),
  S('bar', 'clockSeconds', 'Clock seconds', 'switch', false),
  S('bar', 'titleFromShell', 'Window title from shell', 'switch', true),

  S('status', 'statusBar', 'Status bar', 'switch', false),
  S('status', 'stShell', 'Shell name', 'switch', true),
  S('status', 'stSize', 'Size', 'switch', true),
  S('status', 'glyph', 'Glyph meter', 'switch', true, { hint: 'Dots that light up with output' }),
  S('status', 'stLive', 'Live dot', 'switch', true),
  S('status', 'statusHints', 'Hint', 'switch', false),

  S('text', 'font', 'Font', 'seg', 'mono', { opts: [['mono', 'JetBrains'], ['dot', 'Dot matrix'], ['cascadia', 'Cascadia'], ['consolas', 'Consolas'], ['custom', 'Custom']] }),
  S('text', 'customFont', 'Custom font', 'text', '', { hint: 'Any font installed on Windows', placeholder: 'e.g. Fira Code' }),
  S('text', 'fontSize', 'Size', 'range', 14, { min: 8, max: 32, step: 1, unit: 'px' }),
  S('text', 'fontWeight', 'Weight', 'seg', 'regular', { opts: [['light', 'Light'], ['regular', 'Regular'], ['medium', 'Medium']] }),
  S('text', 'letterSpacing', 'Letter spacing', 'range', 0, { min: -2, max: 6, step: 0.5, unit: 'px' }),
  S('text', 'lineHeight', 'Line height', 'range', 100, { min: 80, max: 180, step: 5, unit: '%' }),

  S('cursor', 'cursor', 'Shape', 'seg', 'block', { opts: [['block', 'Block'], ['bar', 'Bar'], ['underline', 'Line']] }),
  S('cursor', 'blink', 'Blink', 'switch', true),
  S('cursor', 'cursorColor', 'Colour', 'seg', 'accent', { opts: [['accent', 'Accent'], ['text', 'Text']] }),
  S('cursor', 'cursorWidth', 'Bar width', 'range', 2, { min: 1, max: 6, step: 1, unit: 'px' }),
  S('cursor', 'cursorGlow', 'Glow', 'switch', false),
  G('cursor', 'Scrolling'),
  S('cursor', 'scrollback', 'Scrollback', 'seg', '10000', { opts: [['1000', '1K'], ['10000', '10K'], ['50000', '50K'], ['100000', '100K']] }),
  S('cursor', 'scrollSpeed', 'Speed', 'seg', 'normal', { opts: [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']] }),
  S('cursor', 'smoothScroll', 'Smooth scrolling', 'switch', true),
  S('cursor', 'scrollOnInput', 'Jump to bottom on typing', 'switch', true),
  S('cursor', 'scrollbar', 'Scrollbar', 'switch', true),

  S('effects', 'textGlow', 'Text glow', 'range', 0, { min: 0, max: 100, step: 1, unit: '%' }),
  S('effects', 'scanlines', 'Scanlines', 'switch', false),
  S('effects', 'vignette', 'Vignette', 'switch', false),
  S('effects', 'noise', 'Film grain', 'switch', false),
  S('effects', 'spotlight', 'Pattern spotlight', 'switch', true, { hint: 'Dots glow around the mouse' }),
  S('effects', 'drift', 'Drifting pattern', 'switch', false),

  S('motion', 'motion', 'Animations', 'seg', 'auto', { opts: [['auto', 'Auto'], ['off', 'Off'], ['subtle', 'Subtle'], ['full', 'Full']], hint: 'Auto follows Windows animation settings' }),
  S('motion', 'speed', 'Speed', 'range', 100, { min: 25, max: 200, step: 5, unit: '%' }),
  S('motion', 'easing', 'Feel', 'seg', 'smooth', { opts: [['smooth', 'Smooth'], ['snappy', 'Snappy'], ['bouncy', 'Bouncy']] }),
  G('motion', 'Moments'),
  S('motion', 'bootAnim', 'Startup', 'switch', true, { hint: 'Dot-matrix logo on launch' }),
  S('motion', 'themeAnim', 'Theme change', 'seg', 'circle', { opts: [['off', 'Instant'], ['fade', 'Fade'], ['circle', 'Reveal']] }),
  S('motion', 'switchAnim', 'Tab switch', 'seg', 'slide', { opts: [['off', 'None'], ['fade', 'Fade'], ['slide', 'Slide'], ['zoom', 'Zoom'], ['blur', 'Blur']] }),
  S('motion', 'tabAnim', 'Tab open & close', 'switch', true),
  S('motion', 'tabInk', 'Sliding tab highlight', 'switch', true),
  S('motion', 'clockAnim', 'Clock digit flip', 'switch', true),
  G('motion', 'Touch'),
  S('motion', 'ripples', 'Click ripples', 'switch', true),
  S('motion', 'magnetic', 'Magnetic buttons', 'switch', true, { hint: 'Icons lean toward the pointer' }),
  S('motion', 'tooltips', 'Tooltips', 'switch', true),
  S('motion', 'typingPulse', 'Typing pulse', 'switch', true, { hint: 'Live dot reacts to keys' }),

  S('sound', 'bell', 'Bell', 'seg', 'flash', { opts: [['off', 'Off'], ['flash', 'Flash'], ['sound', 'Sound'], ['both', 'Both']] }),
  S('sound', 'bellTone', 'Tone', 'seg', 'blip', { opts: [['blip', 'Blip'], ['glyph', 'Glyph'], ['low', 'Low']] }),
  S('sound', 'bellVolume', 'Volume', 'range', 4, { min: 1, max: 10, step: 1 }),
  S('sound', 'tabBell', 'Mark tab on bell', 'switch', true),

  S('input', 'copyOnSelect', 'Copy on select', 'switch', false),
  S('input', 'trimCopy', 'Trim trailing spaces', 'switch', true),
  S('input', 'pasteWarn', 'Warn on multi-line paste', 'switch', true),
  S('input', 'rightClick', 'Right click', 'seg', 'smart', { opts: [['smart', 'Copy / paste'], ['paste', 'Paste'], ['off', 'Nothing']] }),
  S('input', 'wordSelect', 'Double-click selects', 'seg', 'word', { opts: [['word', 'Words'], ['path', 'Paths']] }),
  S('input', 'altClick', 'Alt+click moves cursor', 'switch', true),

  S('tabs', 'newTabPos', 'Open new tabs', 'seg', 'end', { opts: [['end', 'At end'], ['next', 'Next to current']] }),
  S('tabs', 'dragReorder', 'Drag to reorder', 'switch', true),
  S('tabs', 'confirmClose', 'Confirm closing tabs', 'switch', false),
  S('tabs', 'closeLast', 'Closing the last tab', 'seg', 'quit', { opts: [['quit', 'Quits'], ['new', 'Opens new']] }),
  S('tabs', 'restoreTabs', 'Restore tabs on launch', 'switch', false),
  S('tabs', 'activityDot', 'Activity dot', 'switch', true),
  S('tabs', 'exitAction', 'When a shell exits', 'seg', 'wait', { opts: [['wait', 'Keep tab'], ['close', 'Close tab']] }),

  S('shell', 'shell', 'Default shell', 'shellseg', ''),
  S('shell', 'startDir', 'Start in', 'text', '', { hint: 'Folder for new tabs · blank = home', placeholder: '%USERPROFILE%\\Projects' }),
  S('shell', 'autocomplete', 'Autocomplete', 'seg', 'inline', { opts: [['off', 'Off'], ['inline', 'Inline'], ['list', 'List']], hint: 'PowerShell · new tabs' }),
  S('shell', 'tabMenu', 'Tab menu', 'switch', true, { hint: 'Tab shows a pickable list · new tabs' }),
];
const SETTINGS = SCHEMA.filter((s) => s.type !== 'group');
const DEFAULTS = Object.fromEntries(SETTINGS.map((s) => [s.key, s.def]));
DEFAULTS.customAccent = '#d71921';
const NEW_TAB_ONLY = new Set(['autocomplete', 'tabMenu', 'startDir']);

const EFFECTS_OFF = { textGlow: 0, scanlines: false, vignette: false, noise: false, cursorGlow: false, bgColor: '', fgColor: '', drift: false };
const PRESETS = [
  { id: 'nothing', name: 'Nothing', desc: 'Black, red and a dot grid', cfg: { ...EFFECTS_OFF, theme: 'dark', accent: 'theme', background: 'dots', chrome: 'minimal', tabStyle: 'pill', font: 'mono', statusBar: false, clock: '24h', clockFont: 'dot', brand: 'still', material: 'solid', padding: 'medium', winButtons: 'icons', barLine: true, gridOpacity: 50 } },
  { id: 'void', name: 'Void', desc: 'Only the prompt. Bar appears at the top edge', cfg: { ...EFFECTS_OFF, theme: 'dark', accent: 'ink', background: 'solid', chrome: 'zen', tabStyle: 'text', statusBar: false, clock: 'off', brand: 'off', hideSingle: true, padding: 'large', fontWeight: 'light', winButtons: 'dots', barLine: false } },
  { id: 'glyph', name: 'Glyph', desc: 'Dot matrix everything, meter on', cfg: { ...EFFECTS_OFF, theme: 'dark', accent: 'red', font: 'dot', background: 'dots', gridSize: 'large', gridOpacity: 70, statusBar: true, glyph: true, clockFont: 'dot', brand: 'pulse', chrome: 'full', tabStyle: 'pill', cursorGlow: true, textGlow: 22 } },
  { id: 'paper', name: 'Paper', desc: 'Warm and quiet, in the light', cfg: { ...EFFECTS_OFF, theme: 'paper', accent: 'ink', background: 'lines', gridOpacity: 35, tabStyle: 'underline', chrome: 'minimal', statusBar: false, padding: 'large', winButtons: 'dots' } },
  { id: 'midnight', name: 'Midnight', desc: 'Deep blue, soft glow', cfg: { ...EFFECTS_OFF, theme: 'midnight', accent: 'blue', background: 'cross', gridOpacity: 45, tabStyle: 'outline', chrome: 'minimal', textGlow: 12 } },
  { id: 'retro', name: 'Retro', desc: 'Amber CRT with scanlines', cfg: { ...EFFECTS_OFF, theme: 'mono', accent: 'amber', fgColor: '#ffb000', scanlines: true, vignette: true, noise: true, textGlow: 60, cursorGlow: true, background: 'solid', font: 'mono', tabStyle: 'underline', chrome: 'minimal' } },
  { id: 'dotbar', name: 'DotBar', desc: 'Same theme as your DotBar, always', cfg: { ...EFFECTS_OFF, theme: 'dotbar', accent: 'theme', background: 'dots', chrome: 'minimal', tabStyle: 'pill', font: 'mono', clockFont: 'dot', brand: 'still', gridOpacity: 50 } },
  { id: 'glass', name: 'Glass', desc: 'Windows Mica behind everything', cfg: { ...EFFECTS_OFF, theme: 'system', accent: 'red', material: 'mica', glassOpacity: 40, background: 'solid', sheetBlur: true, chrome: 'minimal', tabStyle: 'pill' } },
];
const SHORTCUTS = [
  ['Ctrl+Shift+P', 'Command palette'], ['Ctrl+Shift+T', 'New tab'], ['Ctrl+Shift+W', 'Close tab'], ['Ctrl+Tab', 'Next tab'], ['Alt+1…9', 'Jump to tab'],
  ['Drag a tab', 'Reorder tabs'], ['Ctrl+Shift+Z', 'Zen mode'], ['Ctrl+Shift+L', 'Light / dark'], ['Ctrl+,', 'Settings'],
  ['Ctrl+C / Ctrl+V', 'Copy selection / paste'], ['Right click', 'Copy or paste'], ['Ctrl+= / Ctrl+−', 'Font size'], ['Ctrl+0', 'Reset font size'],
  ['Ctrl+Shift+F', 'Clear screen'], ['→ / End', 'Accept suggestion'], ['Ctrl+F', 'Accept next word'], ['F2', 'Inline / list suggestions'], ['Tab · Ctrl+Space', 'Completion menu'],
];

let cfg = { ...DEFAULTS };
let session = [];
let saveTimer;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => host.save(JSON.stringify({ ...cfg, _session: session })), 250); };

// ============================================================ helpers
const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const pad2 = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const X_SVG = '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
const later = (ms) => new Promise((r) => setTimeout(r, ms));
const sysDark = window.matchMedia('(prefers-color-scheme: dark)');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
let dotbarTheme = null, dotbarAccent = null; // what DotBar is using right now
const themeId = () => {
  if (cfg.theme === 'dotbar') return dotbarTheme && THEMES[dotbarTheme] ? dotbarTheme : (sysDark.matches ? 'dark' : 'light');
  if (cfg.theme === 'system') return sysDark.matches ? 'dark' : 'light';
  return THEMES[cfg.theme] ? cfg.theme : 'dark';
};
const isLight = () => THEMES[themeId()].light;
const motionLevel = () => (cfg.motion === 'auto' ? (reduceMQ.matches ? 'subtle' : 'full') : cfg.motion);
const motionOn = () => motionLevel() !== 'off';
const fancy = () => motionLevel() === 'full';
const M = () => (100 / (+cfg.speed || 100)) * (motionLevel() === 'subtle' ? 0.7 : 1);
const isHex = (s) => /^#[0-9a-f]{6}$/i.test(s || '');
const bgHex = () => (isHex(cfg.bgColor) ? cfg.bgColor : THEMES[themeId()].bg);
const fgHex = () => (isHex(cfg.fgColor) ? cfg.fgColor : THEMES[themeId()].fg);
const themeAccent = () => (cfg.theme === 'dotbar' && dotbarAccent) || THEMES[themeId()].accent || '#d71921';
const accentHex = () => (cfg.accent === 'custom' ? (isHex(cfg.customAccent) ? cfg.customAccent : '#d71921') : cfg.accent === 'ink' ? fgHex() : cfg.accent === 'theme' ? themeAccent() : (ACCENTS[cfg.accent] || '#d71921'));
const label = (o) => (Array.isArray(o) ? o[1] : o);
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

// body state classes that survive a full className rebuild
const state = new Set();
function setState(c, on) { if (on) state.add(c); else state.delete(c); document.body.classList.toggle(c, !!on); }

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1500);
}
function b64bytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

// open/close any overlay with an entrance and an exit animation
function openLayer(node) {
  clearTimeout(node._t); node.classList.remove('closing'); node.hidden = false;
  if (motionOn()) {
    node.classList.remove('opening'); void node.offsetWidth; node.classList.add('opening');
    const done = (e) => { if (e.target === node) { node.classList.remove('opening'); node.removeEventListener('animationend', done); } };
    node.addEventListener('animationend', done);
  }
  syncUiOpen();
}
function closeLayer(node, after) {
  if (node.hidden || node.classList.contains('closing')) return;
  const finish = () => { node.hidden = true; node.classList.remove('closing', 'opening'); syncUiOpen(); if (after) after(); };
  if (!motionOn()) { finish(); return; }
  node.classList.remove('opening'); node.classList.add('closing');
  clearTimeout(node._t); node._t = setTimeout(finish, 210 * M());
}
const isOpen = (node) => !node.hidden && !node.classList.contains('closing');
function syncUiOpen() { setState('ui-open', isOpen($('#menu')) || isOpen($('#settings')) || isOpen($('#palette'))); }

function confirmBox(title, text, yes = 'OK') {
  return new Promise((resolve) => {
    $('#modal-title').textContent = title; $('#modal-text').textContent = text; $('#modal-yes').textContent = yes;
    const m = $('#modal'); openLayer(m); $('#modal-yes').focus();
    const done = (v) => { closeLayer(m); $('#modal-yes').onclick = $('#modal-no').onclick = null; window.removeEventListener('keydown', key, true); resolve(v); if (active) active.term.focus(); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); } };
    window.addEventListener('keydown', key, true);
    $('#modal-yes').onclick = () => done(true); $('#modal-no').onclick = () => done(false);
  });
}

// ============================================================ terminal options
function termOptions() {
  const custom = cfg.font === 'custom' && cfg.customFont.trim();
  const f = FONTS[cfg.font] || FONTS.mono;
  const family = custom ? `'${cfg.customFont.trim().replace(/'/g, '')}', 'JetBrains Mono NT', monospace` : f.family;
  const light = isLight(), fg = fgHex(), acc = accentHex();
  const a = (hex, al) => hex + al;
  const theme = {
    ...PAL[THEMES[themeId()].pal],
    background: '#00000000', foreground: fg,
    cursor: cfg.cursorColor === 'text' ? fg : acc, cursorAccent: bgHex(),
    selectionBackground: cfg.selection === 'accent' ? a(acc, '59') : (light ? '#00000026' : '#ffffff38'),
    selectionInactiveBackground: cfg.selection === 'accent' ? a(acc, '30') : (light ? '#00000014' : '#ffffff20'),
    scrollbarSliderBackground: cfg.scrollbar ? a(fg, '22') : '#00000000',
    scrollbarSliderHoverBackground: cfg.scrollbar ? a(fg, '44') : '#00000000',
    scrollbarSliderActiveBackground: cfg.scrollbar ? a(fg, '66') : '#00000000',
  };
  const ss = { slow: 0.5, normal: 1, fast: 2.2 }[cfg.scrollSpeed] || 1;
  return {
    allowTransparency: true, theme,
    fontFamily: family, fontWeight: custom ? '400' : (f.weights[cfg.fontWeight] || '400'), fontWeightBold: custom ? '700' : f.bold,
    lineHeight: +((custom ? 1.2 : f.lh) * (+cfg.lineHeight || 100) / 100).toFixed(3), letterSpacing: +cfg.letterSpacing || 0, fontSize: +cfg.fontSize,
    cursorStyle: cfg.cursor, cursorBlink: !!cfg.blink, cursorWidth: +cfg.cursorWidth || 2, cursorInactiveStyle: 'outline',
    scrollback: +cfg.scrollback || 10000, smoothScrollDuration: cfg.smoothScroll && motionOn() ? Math.round(110 * M()) : 0,
    scrollSensitivity: ss, fastScrollSensitivity: 5 * ss, scrollOnUserInput: !!cfg.scrollOnInput,
    drawBoldTextInBrightColors: !!cfg.boldBright, minimumContrastRatio: cfg.contrast ? 4.5 : 1,
    altClickMovesCursor: !!cfg.altClick, rightClickSelectsWord: false,
    wordSeparator: cfg.wordSelect === 'path' ? ' ()[]{}\'",;<>|`' : ' ()[]{}\',"`─:;<>|\\/=',
    allowProposedApi: true,
  };
}

// ============================================================ tabs
let shells = [];
const tabs = [];
const byId = new Map();
let active = null;

async function newTab(shellId, opts = {}) {
  closeMenu();
  shellId = shellId || cfg.shell || (shells[0] && shells[0].id) || '';
  const hostEl = el('div', 'term-host');
  hostEl.appendChild(el('div', 'bellflash'));
  $('#stage').insertBefore(hostEl, $('#fx'));

  const term = new Terminal(termOptions());
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new WebLinksAddon.WebLinksAddon((e, uri) => host.open(uri)));
  term.open(hostEl);

  const tab = { term, fit, hostEl, id: null, name: '', shellId, exited: false, btn: null, title: '', lastNum: '' };
  const at = cfg.newTabPos === 'next' && active && !opts.append ? tabs.indexOf(active) + 1 : tabs.length;
  tabs.splice(at, 0, tab);
  buildTabButton(tab, at);
  setState('single-tab', tabs.length === 1);
  activate(tab);
  try { fit.fit(); } catch (_) {}

  let res;
  try { res = await host.spawn(shellId, term.cols, term.rows); }
  catch (err) {
    term.write('\x1b[38;2;215;25;33m●\x1b[0m could not start shell: ' + err + '\r\n');
    tab.exited = true; tab.name = 'ERROR'; renderTabs(); return tab;
  }
  tab.id = res.id; tab.name = res.name; byId.set(tab.id, tab);
  renderTabs(); updateStatus(); rememberSession(); followInk();

  term.onData((d) => {
    if (tab.exited) { handleExitedKey(tab, d); return; }
    host.write(tab.id, d);
    if (cfg.typingPulse && motionOn()) kick();
  });
  term.onBinary((d) => { if (!tab.exited) host.write(tab.id, d); });
  term.onResize(({ cols, rows }) => { if (!tab.exited) host.resize(tab.id, cols, rows); if (tab === active) updateStatus(); });
  term.onTitleChange((t) => { tab.title = t; if (tab === active) setWinTitle(tab); });
  term.onSelectionChange(() => { if (cfg.copyOnSelect && term.hasSelection()) host.clipSet(cleanCopy(term.getSelection())); });
  term.onBell(() => bell(tab));
  term.attachCustomKeyEventHandler((e) => keyHandler(e, tab));
  hostEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (cfg.rightClick === 'smart') copyOrPaste(tab); else if (cfg.rightClick === 'paste') paste(tab);
  });
  return tab;
}

function buildTabButton(tab, at) {
  const b = el('button', 'pill tab enter');
  b.addEventListener('mousedown', (e) => { if (e.button === 1) { e.preventDefault(); closeTab(tab); } });
  b.addEventListener('click', (e) => {
    if (tab.justDragged) return;
    if (e.target.closest('.x')) closeTab(tab); else activate(tab);
  });
  b.addEventListener('animationend', () => b.classList.remove('enter'), { once: true });
  tab.btn = b;
  const list = $('#tabs');
  const others = [...list.querySelectorAll('.tab')];
  list.insertBefore(b, others[at] || null);
  setupTabDrag(tab);
}

function shortName(name) {
  const map = { 'PowerShell 7': 'PWSH', 'Windows PowerShell': 'POWERSHELL', 'Command Prompt': 'CMD', 'Git Bash': 'BASH', 'WSL': 'WSL' };
  return map[name] || (name || '…').toUpperCase();
}

function renderTabs() {
  tabs.forEach((t, i) => {
    const num = pad2(i + 1);
    const roll = t.lastNum && t.lastNum !== num && motionOn();
    t.btn.innerHTML = `<span class="num${roll ? ' roll' : ''}">${num}</span><span class="nm">${esc(shortName(t.name))}</span><span class="act"></span><span class="x" data-tip="Close tab">${X_SVG}</span>`;
    t.lastNum = num;
    t.btn.dataset.tip = (t.title || t.name || '') + (i < 9 ? `  ·  Alt+${i + 1}` : '');
    t.btn.classList.toggle('active', t === active);
    t.btn.classList.toggle('exited', t.exited);
  });
  followInk(120);
}

// sliding highlight under the active tab
let inkRaf = 0, inkUntil = 0;
function placeInk() {
  const ink = $('#tab-ink');
  if (!active || !active.btn || !active.btn.isConnected || active.closing) { ink.classList.remove('on'); return; }
  const b = active.btn;
  const w = b.offsetWidth;
  const x = document.body.classList.contains('tabs-text') ? b.offsetLeft + w / 2 - 2 : b.offsetLeft;
  if (!ink.placed) { ink.style.transition = 'none'; }
  ink.style.width = w + 'px';
  ink.style.transform = `translateX(${x}px)`;
  if (!ink.placed) { void ink.offsetWidth; ink.style.transition = ''; ink.placed = true; }
  ink.classList.add('on');
}
function followInk(ms = 650) {
  inkUntil = Math.max(inkUntil, performance.now() + ms * M());
  if (inkRaf) return;
  const loop = () => { placeInk(); inkRaf = performance.now() < inkUntil ? requestAnimationFrame(loop) : 0; };
  loop();
}

// drag tabs to reorder (with FLIP so everything glides into place)
function setupTabDrag(tab) {
  const b = tab.btn;
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.x') || !cfg.dragReorder || tabs.length < 2) return;
    const startX = e.clientX, idx0 = tabs.indexOf(tab), gap = 4;
    let dragging = false, rects = null, newIdx = idx0, cdx = 0;
    const move = (ev) => {
      const dx = ev.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) < 6) return;
        dragging = true; b.setPointerCapture(ev.pointerId); hideTip();
        rects = tabs.map((t) => ({ t, l: t.btn.offsetLeft, w: t.btn.offsetWidth }));
        b.classList.add('dragging');
        tabs.forEach((t) => { if (t !== tab) t.btn.classList.add('shifting'); });
      }
      const me = rects[idx0], last = rects[rects.length - 1];
      cdx = Math.max(rects[0].l - me.l, Math.min(last.l + last.w - (me.l + me.w), dx));
      b.style.transform = `translateX(${cdx}px) scale(1.04)`;
      const center = me.l + cdx + me.w / 2;
      newIdx = idx0;
      rects.forEach((r, i) => { const c = r.l + r.w / 2; if (i > idx0 && center > c) newIdx = Math.max(newIdx, i); if (i < idx0 && center < c) newIdx = Math.min(newIdx, i); });
      rects.forEach((r, i) => {
        if (i === idx0) return;
        let s = 0;
        if (idx0 < newIdx && i > idx0 && i <= newIdx) s = -(me.w + gap);
        if (idx0 > newIdx && i < idx0 && i >= newIdx) s = me.w + gap;
        r.t.btn.style.transform = s ? `translateX(${s}px)` : '';
      });
      if (tab === active) { const ink = $('#tab-ink'); ink.style.transform = `translateX(${me.l + cdx}px)`; }
    };
    const up = () => {
      b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up);
      if (!dragging) return;
      tab.justDragged = true; setTimeout(() => { tab.justDragged = false; }, 0);
      const visualLeft = b.getBoundingClientRect().left;
      tabs.splice(idx0, 1); tabs.splice(newIdx, 0, tab);
      const list = $('#tabs');
      tabs.forEach((t) => list.appendChild(t.btn));
      tabs.forEach((t) => { t.btn.classList.remove('shifting'); t.btn.style.transition = 'none'; t.btn.style.transform = ''; });
      b.classList.remove('dragging');
      const newLeft = b.getBoundingClientRect().left;
      b.style.transform = `translateX(${visualLeft - newLeft}px)`;
      void b.offsetWidth;
      requestAnimationFrame(() => { tabs.forEach((t) => { t.btn.style.transition = ''; }); b.style.transform = ''; });
      renderTabs(); followInk(700); rememberSession(); updateStatus();
    };
    b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
}

function setWinTitle(tab) { host.title(cfg.titleFromShell && tab.title ? 'Terminal — ' + tab.title : 'Terminal'); }

function activate(tab) {
  if (!tab) return;
  const prev = active;
  active = tab;
  tabs.forEach((t) => t.hostEl.classList.toggle('active', t === tab));
  if (prev && prev !== tab && motionOn()) {
    const dir = tabs.indexOf(tab) > tabs.indexOf(prev) ? 'in-r' : 'in-l';
    tab.hostEl.classList.remove('in', 'in-r', 'in-l'); void tab.hostEl.offsetWidth;
    tab.hostEl.classList.add('in', dir);
  }
  tab.btn.classList.remove('activity');
  renderTabs();
  requestAnimationFrame(() => { try { tab.fit.fit(); } catch (_) {} tab.term.focus(); updateStatus(); });
  setWinTitle(tab);
  tab.btn.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' });
}

async function closeTab(tab, force = false) {
  const i = tabs.indexOf(tab);
  if (i < 0 || tab.closing) return;
  if (!force && cfg.confirmClose && !tab.exited) {
    if (!(await confirmBox('CLOSE TAB?', `${tab.name || 'This shell'} is still running.`, 'Close'))) return;
  }
  tab.closing = true;
  if (tab.id != null && !tab.exited) host.kill(tab.id);
  byId.delete(tab.id);
  tabs.splice(i, 1);
  setState('single-tab', tabs.length === 1);
  const finish = () => { tab.term.dispose(); tab.hostEl.remove(); tab.btn.remove(); followInk(200); };
  if (cfg.tabAnim && motionOn()) { tab.btn.classList.add('leave'); tab.hostEl.style.visibility = 'hidden'; setTimeout(finish, 330 * M()); }
  else finish();
  rememberSession();
  if (!tabs.length) { if (cfg.closeLast === 'quit' && HOST) host.quit(); else newTab(); return; }
  if (tab === active) activate(tabs[Math.min(i, tabs.length - 1)]); else renderTabs();
  followInk(500);
}

function handleExitedKey(tab, d) {
  if (d === 'r' || d === 'R') { const s = tab.shellId; closeTab(tab, true); newTab(s); }
  else closeTab(tab, true);
}

function rememberSession() { session = tabs.filter((t) => !t.exited).map((t) => t.shellId); save(); }

function updateStatus() {
  if (!active) return;
  $('#st-shell').textContent = shortName(active.name);
  $('#st-size').textContent = `${active.term.cols}×${active.term.rows}`;
  $('#st-live').classList.toggle('off', active.exited);
  $('#st-live .t').textContent = active.exited ? 'ENDED' : 'LIVE';
}

// ============================================================ host callbacks
let outBytes = 0;
window.nt = {
  out(id, b64) {
    const tab = byId.get(id); if (!tab) return;
    const bytes = b64bytes(b64);
    tab.term.write(bytes);
    if (tab === active) outBytes += bytes.length;
    else if (cfg.activityDot) tab.btn.classList.add('activity');
  },
  exit(id, code) {
    const tab = byId.get(id); if (!tab) return;
    tab.exited = true; tab.hostEl.classList.add('exited');
    if (cfg.exitAction === 'close') { closeTab(tab, true); return; }
    tab.term.write(`\r\n\x1b[0m\x1b[38;2;122;122;122m── process exited · code ${code} · press R to restart, any key to close\x1b[0m`);
    renderTabs(); updateStatus(); rememberSession();
  },
};

// ============================================================ bell, pulse, glyph meter
let audioCtx;
function beep() {
  try {
    audioCtx = audioCtx || new AudioContext();
    const now = audioCtx.currentTime, vol = (+cfg.bellVolume || 4) / 10 * 0.25;
    const tones = { blip: [[1320, 0, 0.07]], glyph: [[988, 0, 0.06], [1480, 0.07, 0.08]], low: [[440, 0, 0.12]] }[cfg.bellTone] || [[1320, 0, 0.07]];
    for (const [f, t0, d] of tones) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0, now + t0); g.gain.linearRampToValueAtTime(vol, now + t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + d);
      o.start(now + t0); o.stop(now + t0 + d + 0.02);
    }
  } catch (_) {}
}
let lastBell = 0;
function bell(tab) {
  const now = Date.now(); if (now - lastBell < 120) return; lastBell = now;
  if (cfg.bell === 'flash' || cfg.bell === 'both') { const f = tab.hostEl.querySelector('.bellflash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  if (cfg.bell === 'sound' || cfg.bell === 'both') beep();
  if (cfg.tabBell && tab !== active) tab.btn.classList.add('activity');
}
let kickTimer;
function kick() { const d = $('#st-live .dot'); d.classList.add('kick'); clearTimeout(kickTimer); kickTimer = setTimeout(() => d.classList.remove('kick'), 110); }

const GLYPH_N = 14;
const glyphEl = $('#glyph');
for (let i = 0; i < GLYPH_N; i++) glyphEl.appendChild(el('i'));
let glyphLevel = 0;
setInterval(() => {
  if (!cfg.glyph || !cfg.statusBar) { outBytes = 0; return; }
  const target = outBytes ? Math.min(GLYPH_N, Math.ceil(Math.log2(outBytes + 1) * 1.15)) : 0;
  outBytes = 0;
  glyphLevel = motionOn() ? Math.max(target, glyphLevel - 1) : target;
  [...glyphEl.children].forEach((d, i) => { d.classList.toggle('on', i < glyphLevel); d.classList.toggle('hot', glyphLevel > 0 && i === glyphLevel - 1); });
}, 70);

// ============================================================ clipboard + keys
const cleanCopy = (s) => (cfg.trimCopy ? s.split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '') : s);
async function paste(tab) {
  let t = await host.clipGet();
  if (!t || tab.exited) return;
  t = t.replace(/\r\n/g, '\n');
  if (cfg.pasteWarn && t.includes('\n') && t.trim().includes('\n')) {
    const lines = t.split('\n');
    const preview = lines.slice(0, 6).join('\n') + (lines.length > 6 ? `\n… ${lines.length - 6} more lines` : '');
    if (!(await confirmBox(`PASTE ${lines.length} LINES?`, preview, 'Paste'))) return;
  }
  tab.term.paste(t);
}
function copy(tab) {
  if (!tab.term.hasSelection()) return false;
  host.clipSet(cleanCopy(tab.term.getSelection())); tab.term.clearSelection(); toast('Copied');
  return true;
}
function copyOrPaste(tab) { if (!copy(tab)) paste(tab); }

function globalShortcut(e) {
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
  if (ctrl && e.shiftKey) {
    if (k === 'p') { togglePalette(); return true; }
    if (k === 't') { newTab(); return true; }
    if (k === 'l') { toggleTheme(); return true; }
    if (k === 'z') { toggleZen(); return true; }
  }
  if (ctrl && !e.shiftKey && k === ',') { toggleSettings(); return true; }
  if (e.ctrlKey && k === 'tab') { cycle(e.shiftKey ? -1 : 1); return true; }
  return false;
}
function keyHandler(e, tab) {
  if (e.type !== 'keydown') return true;
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
  const stop = () => { e.preventDefault(); e.stopPropagation(); return false; };
  if (globalShortcut(e)) return stop();
  if (ctrl && e.shiftKey) {
    if (k === 'w') { closeTab(tab); return stop(); }
    if (k === 'c') { copy(tab); return stop(); }
    if (k === 'v') { paste(tab); return stop(); }
    if (k === 'f') { tab.term.clear(); return stop(); }
  }
  if (ctrl && !e.shiftKey) {
    if (k === 'c' && tab.term.hasSelection()) { copy(tab); return stop(); }
    if (k === 'v') { paste(tab); return stop(); }
    if (k === '=' || k === '+') { setFontSize(+cfg.fontSize + 1); return stop(); }
    if (k === '-') { setFontSize(+cfg.fontSize - 1); return stop(); }
    if (k === '0') { setFontSize(DEFAULTS.fontSize); return stop(); }
  }
  if (e.altKey && !e.ctrlKey && /^[1-9]$/.test(e.key) && tabs[+e.key - 1]) { activate(tabs[+e.key - 1]); return stop(); }
  return true;
}
function cycle(dir) { if (tabs.length < 2) return; const i = tabs.indexOf(active); activate(tabs[(i + dir + tabs.length) % tabs.length]); }

window.addEventListener('keydown', (e) => {
  if (!$('#modal').hidden) return;
  if (isOpen($('#palette'))) return; // palette handles its own keys
  const k = e.key.toLowerCase();
  if (e.key === 'Escape' && (isOpen($('#settings')) || isOpen($('#menu')))) { closeSettings(); closeMenu(); e.preventDefault(); return; }
  if (e.target.closest && e.target.closest('.xterm')) return;
  if (globalShortcut(e)) { e.preventDefault(); return; }
  const inField = e.target.tagName === 'INPUT';
  if (e.ctrlKey && k === 'f' && isOpen($('#settings'))) { e.preventDefault(); $('#set-search').focus(); return; }
  if (e.key === 'F5' || (e.ctrlKey && !inField && ['r', 'p', 'f', 'g', 'u', 'j', 'h', 'o', 's', 'n', '=', '-', '+', '0'].includes(k)) || (e.ctrlKey && inField && ['r', 'p', 'g', 'u', 'j', 'h', 'o', 's', 'n'].includes(k))) e.preventDefault();
}, true);
window.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setFontSize(+cfg.fontSize + (e.deltaY < 0 ? 1 : -1)); } }, { passive: false });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const files = [...(e.dataTransfer.files || [])].map((f) => f.path || f.name).filter(Boolean);
  if (files.length && active && !active.exited) host.write(active.id, files.map((p) => (/\s/.test(p) ? `"${p}"` : p)).join(' '));
});

// ============================================================ shell menu
function openMenu() {
  const m = $('#menu'); m.innerHTML = '';
  shells.forEach((s, i) => {
    const b = el('button', null, `<span class="num">${pad2(i + 1)}</span><span>${esc(s.name)}</span>${s.id === (cfg.shell || shells[0].id) ? '<span class="k">DEFAULT</span>' : ''}`);
    b.style.setProperty('--i', i);
    b.onclick = () => newTab(s.id);
    m.appendChild(b);
  });
  const r = $('#btn-menu').getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(innerWidth - 240, r.left - 6)) + 'px';
  openLayer(m); $('#btn-menu').classList.add('open');
}
function closeMenu() { closeLayer($('#menu')); $('#btn-menu').classList.remove('open'); }
document.addEventListener('mousedown', (e) => {
  if (!$('#modal').hidden) return;
  if (isOpen($('#menu')) && !e.target.closest('#menu') && !e.target.closest('#btn-menu')) closeMenu();
  if (isOpen($('#settings')) && !e.target.closest('#settings') && !e.target.closest('#btn-settings') && !e.target.closest('#palette')) closeSettings();
  if (isOpen($('#palette')) && !e.target.closest('.pal-box')) closePalette();
});

// ============================================================ apply settings
function bodyClass() {
  const c = [
    `theme-${isLight() ? 'light' : 'dark'}`,
    `bg-${cfg.background}`, `grid-${cfg.gridSize}`, `density-${cfg.density}`, `pad-${cfg.padding}`,
    `tabs-${cfg.tabStyle}`, `tw-${cfg.tabWidth}`, `close-${cfg.closeButtons}`, `chrome-${cfg.chrome}`, `barpos-${cfg.barPosition}`,
    `align-${cfg.tabAlign}`, `motion-${motionLevel()}`, `sw-${cfg.switchAnim}`, `ease-${cfg.easing}`,
    `wbtn-${cfg.winButtons}`, `wside-${cfg.winSide}`, `clockfont-${cfg.clockFont}`,
    cfg.tabNumbers ? '' : 'no-tabnum',
    cfg.brand === 'off' ? 'no-brand' : cfg.brand === 'pulse' ? 'brand-pulse' : '',
    cfg.clock === 'off' ? 'no-clock' : '',
    cfg.statusBar ? '' : 'no-status', cfg.statusHints ? '' : 'no-hints', cfg.glyph ? '' : 'no-glyph',
    cfg.stShell ? '' : 'no-stshell', cfg.stSize ? '' : 'no-stsize', cfg.stLive ? '' : 'no-stlive',
    cfg.tabAnim ? 'tab-anim' : '', cfg.tabInk ? 'tab-ink' : '', cfg.spotlight && fancy() ? 'spot-on' : '', cfg.drift && motionOn() ? 'bg-drift' : '',
    cfg.scanlines ? 'fx-scan' : '', cfg.vignette ? 'fx-vignette' : '', cfg.noise ? 'fx-noise' : '', cfg.cursorGlow ? 'cursor-glow' : '',
    cfg.dimInactive ? 'dim-inactive' : '', cfg.hideSingle ? 'hide-single' : '', cfg.sheetBlur ? 'sheet-blur' : '',
    cfg.barLine ? '' : 'no-bar-line', cfg.tooltips ? 'tips-on' : '',
    ...state,
  ];
  document.body.className = c.filter(Boolean).join(' ');
  const st = document.body.style;
  st.setProperty('--bg', bgHex());
  st.setProperty('--fg', fgHex());
  st.setProperty('--red', accentHex());
  st.setProperty('--m', M().toFixed(3));
  st.setProperty('--grid-pct', (2 + (+cfg.gridOpacity) * 0.18).toFixed(1));
  st.setProperty('--radius', +cfg.radius);
  st.setProperty('--glow', ((+cfg.textGlow) / 100).toFixed(2));
  st.setProperty('--surface-pct', glassStart && cfg.material !== 'solid' ? +cfg.glassOpacity : 100);
  host.chrome(isLight());
  if (glassStart) host.material(cfg.material);
}
let lastTermSig = '';
function applyAll() {
  bodyClass();
  const o = termOptions();
  const sig = JSON.stringify(o);
  if (sig !== lastTermSig) {
    lastTermSig = sig;
    tabs.forEach((t) => { for (const [k, v] of Object.entries(o)) { if (k !== 'allowProposedApi' && k !== 'allowTransparency') try { t.term.options[k] = v; } catch (_) {} } try { t.fit.fit(); } catch (_) {} });
  }
  renderClock(true);
  syncSettingsUI(); updateStatus(); followInk(500);
  if (active) setWinTitle(active);
}
function setFontSize(n) { set('fontSize', Math.max(8, Math.min(32, n)), { quiet: true }); toast(`Size ${cfg.fontSize}`); }
function set(key, val, opts = {}) {
  const prev = cfg[key];
  cfg[key] = val;
  if (key === 'theme') withThemeTransition(() => applyAll());
  else applyAll();
  save();
  if (opts.quiet) return;
  if (NEW_TAB_ONLY.has(key)) toast('Applies to new tabs');
  if (key === 'nativeTitleBar') toast('Restart to apply');
  if (key === 'material' && val !== 'solid' && !glassStart && prev !== val) toast('Restart to turn on glass');
  if (key === 'font' && val === 'custom' && !cfg.customFont) toast('Type a font name below');
}
// rAF-throttled live updates for sliders and colour pickers
let liveRaf = 0;
function setLive(key, val) { cfg[key] = val; if (!liveRaf) liveRaf = requestAnimationFrame(() => { liveRaf = 0; applyAll(); save(); }); }

// theme change animations
let themeOrigin = null;
function withThemeTransition(fn) {
  const mode = motionOn() ? cfg.themeAnim : 'off';
  if (mode === 'circle' && fancy() && document.startViewTransition) {
    const r = (themeOrigin && themeOrigin.isConnected ? themeOrigin : $('#btn-theme')).getBoundingClientRect();
    const x = r.left + r.width / 2 || innerWidth - 60, y = r.top + r.height / 2 || 20;
    const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    setState('no-color-trans', true);
    const vt = document.startViewTransition(() => { fn(); return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); });
    vt.ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
      { duration: 720 * M(), easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    vt.finished.finally(() => setState('no-color-trans', false));
  } else if (mode === 'off') {
    setState('no-color-trans', true); fn(); requestAnimationFrame(() => setState('no-color-trans', false));
  } else fn(); // 'fade' (and reveal fallbacks): the registered colour properties glide on their own
  themeOrigin = null;
}
function toggleTheme() { const goLight = !isLight(); set('theme', goLight ? 'light' : 'dark'); toast(goLight ? 'Light' : 'Dark'); }
let zenFrom = 'minimal';
function toggleZen() {
  if (cfg.chrome === 'zen') set('chrome', zenFrom === 'zen' ? 'minimal' : zenFrom, { quiet: true });
  else { zenFrom = cfg.chrome; set('chrome', 'zen', { quiet: true }); }
  toast(cfg.chrome === 'zen' ? 'Zen · move to the top edge for the bar' : 'Zen off');
}
sysDark.addEventListener('change', () => { if (cfg.theme === 'system') withThemeTransition(() => applyAll()); });
reduceMQ.addEventListener('change', () => applyAll());

// follow DotBar's theme while "Match DotBar" is selected
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function pollDotbar(force) {
  if (cfg.theme !== 'dotbar' && !force) return;
  let info = {};
  try { const raw = await host.dotbar(); info = raw ? JSON.parse(raw) : {}; } catch (_) { info = {}; }
  let next = null;
  const p = norm(info.ThemePreset);
  if (p) { const hit = DOTBAR.find(([id, name]) => norm(id) === p || norm(name) === p); if (hit) next = 'db-' + hit[0]; }
  if (!next) { const t = norm(info.Theme); next = t === 'dark' ? 'db-nothingdark' : t === 'light' ? 'db-nothing' : null; }
  const acc = isHex(info.AccentColor) && !info.UseWindowsAccent && !p ? info.AccentColor : null;
  if (next !== dotbarTheme || acc !== dotbarAccent) {
    dotbarTheme = next; dotbarAccent = acc;
    if (cfg.theme === 'dotbar') { withThemeTransition(() => applyAll()); if (isOpen($('#settings'))) renderBody(); }
  }
}
setInterval(pollDotbar, 4000);

function applyPreset(p, origin) {
  themeOrigin = origin || null;
  for (const [k, v] of Object.entries(p.cfg)) cfg[k] = v;
  withThemeTransition(() => applyAll());
  save();
  if (isOpen($('#settings'))) renderBody();
  toast(`${p.name}`);
  if (p.cfg.material && p.cfg.material !== 'solid' && !glassStart) setTimeout(() => toast('Restart to turn on glass'), 1600);
}

// ============================================================ settings panel
let currentSection = 'presets';
function rangePct(s, v) { return ((v - s.min) / (s.max - s.min)) * 100; }
function fmt(s, v) { return `${+v}${s.unit || ''}`; }
function control(s) {
  const v = cfg[s.key];
  if (s.type === 'switch') return `<button class="switch${v ? ' on' : ''}" data-k="${s.key}" data-t="switch"><i></i></button>`;
  if (s.type === 'seg') return `<div class="seg">${s.opts.map(([ov, ol]) => `<button data-k="${s.key}" data-t="seg" data-v="${ov}" class="${String(v) === ov ? 'on' : ''}">${ol}</button>`).join('')}</div>`;
  if (s.type === 'shellseg') { const cur = v || (shells[0] && shells[0].id); return `<div class="seg">${shells.map((sh) => `<button data-k="${s.key}" data-t="seg" data-v="${sh.id}" data-tip="${esc(sh.name)}" class="${cur === sh.id ? 'on' : ''}">${esc(shortName(sh.name))}</button>`).join('') || '<span class="dim">—</span>'}</div>`; }
  if (s.type === 'themes') {
    const chip = (k, name, t, extra = '') => `<button class="tchip${String(v) === k ? ' on' : ''}" data-k="theme" data-t="seg" data-v="${k}" data-tip="${esc(t.desc || name)}" style="--tb:${t.bg};--tf:${t.fg};--ta:${t.accent || '#d71921'}"><span class="tl"><i></i><i></i></span><span class="tn">${esc(name)}</span>${extra}</button>`;
    const sys = { bg: sysDark.matches ? '#000000' : '#ffffff', fg: sysDark.matches ? '#f2f2f2' : '#000000', desc: 'Follows Windows light / dark' };
    const db = dotbarTheme && THEMES[dotbarTheme] ? THEMES[dotbarTheme] : { bg: '#121212', fg: '#f3f3f3', accent: '#d71921' };
    const own = Object.entries(THEMES).filter(([, t]) => t.group === 'own');
    const dbs = Object.entries(THEMES).filter(([, t]) => t.group === 'dotbar');
    return `<div class="tgroups">
      <div class="tgrid">${chip('system', 'Auto', sys)}${chip('dotbar', 'Match DotBar', { ...db, desc: dotbarTheme ? 'Following DotBar: ' + THEMES[dotbarTheme].name : 'Follows whatever theme DotBar uses' }, '<span class="tlive"></span>')}${own.map(([k, t]) => chip(k, t.name, t)).join('')}</div>
      <div class="tglabel">FROM DOTBAR 1.0 · ${dbs.length}</div>
      <div class="tgrid">${dbs.map(([k, t]) => chip(k, t.name, t)).join('')}</div></div>`;
  }
  if (s.type === 'swatch') return `<div class="swatches">${s.opts.map((o) => o === 'custom'
    ? `<button class="custom${v === 'custom' ? ' on' : ''}" data-k="accent" data-t="accent-custom" data-tip="Pick any colour"${v === 'custom' ? ` style="background:${esc(cfg.customAccent)}"` : ''}></button>`
    : o === 'theme'
      ? `<button class="themeacc${v === o ? ' on' : ''}" data-k="${s.key}" data-t="seg" data-v="theme" data-tip="Theme accent" style="--ta:${themeAccent()}"></button>`
      : `<button data-k="${s.key}" data-t="seg" data-v="${o}" data-tip="${cap(o)}" class="${v === o ? 'on' : ''}" style="background:${ACCENTS[o] || 'var(--fg)'}"></button>`).join('')}</div>`;
  if (s.type === 'range') return `<div class="range"><input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}" data-k="${s.key}" data-t="range" style="--p:${rangePct(s, v)}%"><span class="val ndot" data-val="${s.key}">${fmt(s, v)}</span></div>`;
  if (s.type === 'color') return `<div class="colorctl"><span class="hex" data-hex="${s.key}">${v ? esc(v.toUpperCase()) : 'THEME'}</span><button class="chip${v ? '' : ' unset'}" data-k="${s.key}" data-t="color" data-tip="Pick a colour" style="${v ? `background:${esc(v)}` : ''}"></button><button class="pill icon" data-k="${s.key}" data-t="color-reset" data-tip="Back to theme colour">${X_SVG}</button></div>`;
  if (s.type === 'text') return `<input class="txt" data-k="${s.key}" data-t="text" value="${esc(v)}" placeholder="${esc(s.placeholder || '')}" spellcheck="false">`;
  return '';
}
function rowHTML(s, i) {
  if (s.type === 'group') return `<div class="group" style="--i:${i}">${esc(s.label)}</div>`;
  if (s.type === 'themes') return `<div class="row col" data-row="${s.key}" style="--i:${i}"><label>${esc(s.label)}</label>${control(s)}</div>`;
  return `<div class="row" data-row="${s.key}" style="--i:${i}"><label>${esc(s.label)}${s.hint ? `<span class="hint">${esc(s.hint)}</span>` : ''}</label>${control(s)}</div>`;
}
function presetCard(p, i) {
  const tid = p.cfg.theme === 'system' ? (sysDark.matches ? 'dark' : 'light') : p.cfg.theme === 'dotbar' ? (dotbarTheme || 'db-nothingdark') : p.cfg.theme;
  const t = THEMES[tid] || THEMES.dark;
  const bg = p.cfg.bgColor || t.bg, fg = p.cfg.fgColor || t.fg;
  const acc = p.cfg.accent === 'ink' ? fg : p.cfg.accent === 'theme' ? (t.accent || '#d71921') : (ACCENTS[p.cfg.accent] || '#d71921');
  const glass = p.cfg.material && p.cfg.material !== 'solid';
  const pat = p.cfg.background === 'dots' ? `radial-gradient(circle, ${fg}33 .8px, transparent 1px) 0 0/8px 8px` : p.cfg.background === 'lines' ? `linear-gradient(${fg}1c 1px, transparent 1px) 0 0/12px 12px, linear-gradient(90deg, ${fg}1c 1px, transparent 1px) 0 0/12px 12px` : 'none';
  const lines = [[24, 58], [36, 40], [48, 66], [60, 30]].map(([y, w], j) => `<span class="ml" style="top:${y}px;width:${w}%;background:${j === 3 ? acc : fg};opacity:${j === 3 ? .9 : .55 - j * .08}"></span>`).join('');
  return `<button class="preset" data-preset="${p.id}" style="--i:${i}">
    <div class="mini" style="background:${glass ? `linear-gradient(135deg, ${bg}cc, ${acc}22)` : bg};${p.cfg.textGlow ? `box-shadow: inset 0 0 30px ${acc}22;` : ''}">
      <div style="position:absolute;inset:0;background:${pat}"></div>
      ${p.cfg.chrome === 'zen' ? '' : `<div class="mb" style="border-bottom:1px solid ${fg}1a"><b style="background:${acc}"></b><i style="background:${p.cfg.tabStyle === 'pill' ? fg : 'transparent'};border-bottom:${p.cfg.tabStyle === 'underline' ? `2px solid ${acc}` : 'none'}"></i><i style="background:${fg}22"></i></div>`}
      ${lines}<span class="mc" style="left:calc(30% + 8px);top:58px;background:${acc}"></span>
    </div>
    <div class="pn ndot">${esc(p.name.toUpperCase())}</div><div class="pd">${esc(p.desc)}</div></button>`;
}
function renderNav() {
  const q = $('#set-search').value;
  const nav = $('#set-nav');
  nav.querySelectorAll('button').forEach((b) => b.remove());
  nav.insertAdjacentHTML('beforeend', SECTIONS.map(([id, name], i) => `<button data-sec="${id}" class="${id === currentSection && !q ? 'on' : ''}"><span class="n">${pad2(i + 1)}</span>${name}</button>`).join(''));
  placeNavInk();
}
function placeNavInk() {
  const ink = $('#nav-ink'), on = $('#set-nav button.on');
  if (!on) { ink.classList.remove('on'); return; }
  if (!ink.placed) ink.style.transition = 'none';
  ink.style.transform = `translateY(${on.offsetTop}px)`; ink.style.height = on.offsetHeight + 'px';
  if (!ink.placed) { void ink.offsetWidth; ink.style.transition = ''; ink.placed = true; }
  ink.classList.add('on');
}
function renderBody(dir) {
  const q = $('#set-search').value.trim().toLowerCase();
  let html = '';
  if (q) {
    const words = q.split(/\s+/);
    const hits = SETTINGS.filter((s) => { const hay = (s.label + ' ' + (s.hint || '') + ' ' + s.section + ' ' + (s.opts || []).map(label).join(' ')).toLowerCase(); return words.every((w) => hay.includes(w)); });
    html = `<div class="sec"><div class="ndot big sec-title">${hits.length} RESULT${hits.length === 1 ? '' : 'S'}</div><div class="sec-sub">for “${esc(q)}”</div>` + (hits.length ? hits.map(rowHTML).join('') : `<div class="empty">NOTHING FOUND</div>`) + '</div>';
  } else if (currentSection === 'keys') {
    html = `<div class="sec keys"><div class="ndot big sec-title">SHORTCUTS</div><div class="sec-sub">Keyboard reference</div><dl>${SHORTCUTS.map(([a, b], i) => `<dt style="--i:${i}"><kbd>${esc(a)}</kbd></dt><dd style="--i:${i}">${esc(b)}</dd>`).join('')}</dl></div>`;
  } else if (currentSection === 'presets') {
    html = `<div class="sec"><div class="ndot big sec-title">PRESETS</div><div class="sec-sub">${SECTIONS[0][2]}</div><div class="presets">${PRESETS.map(presetCard).join('')}</div></div>`;
  } else {
    const [, name, sub] = SECTIONS.find((x) => x[0] === currentSection);
    html = `<div class="sec"><div class="ndot big sec-title">${name.toUpperCase()}</div><div class="sec-sub">${sub}</div>${SCHEMA.filter((s) => s.section === currentSection).map(rowHTML).join('')}</div>`;
  }
  const body = $('#set-body');
  body.classList.remove('swap-in-down', 'swap-in-up');
  body.innerHTML = html;
  if (dir && motionOn()) { void body.offsetWidth; body.classList.add(dir > 0 ? 'swap-in-down' : 'swap-in-up'); }
  requestAnimationFrame(() => placeThumbs(body));
}
function placeThumb(seg) {
  let th = seg.querySelector(':scope > .thumb');
  if (!th) { th = el('span', 'thumb'); seg.prepend(th); }
  const on = seg.querySelector('button.on');
  if (!on) { th.classList.remove('on'); return; }
  if (!th.placed) th.style.transition = 'none';
  th.style.width = on.offsetWidth + 'px'; th.style.height = on.offsetHeight + 'px';
  th.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
  if (!th.placed) { void th.offsetWidth; th.style.transition = ''; th.placed = true; }
  th.classList.add('on');
}
function placeThumbs(root) { root.querySelectorAll('.seg').forEach(placeThumb); }
function syncSettingsUI() {
  if (!isOpen($('#settings'))) return;
  const body = $('#set-body');
  body.querySelectorAll('[data-k]').forEach((c) => {
    const k = c.dataset.k, v = cfg[k], t = c.dataset.t;
    if (t === 'switch') c.classList.toggle('on', !!v);
    else if (t === 'seg') { const cur = k === 'shell' ? (v || (shells[0] && shells[0].id)) : v; c.classList.toggle('on', String(cur) === c.dataset.v); }
    else if (t === 'accent-custom') { c.classList.toggle('on', v === 'custom'); c.style.background = v === 'custom' ? cfg.customAccent : ''; }
    else if (t === 'text' && document.activeElement !== c) c.value = v || '';
    else if (t === 'range' && document.activeElement !== c) { const s = SETTINGS.find((x) => x.key === k); c.value = v; c.style.setProperty('--p', rangePct(s, v) + '%'); }
    else if (t === 'color') { c.classList.toggle('unset', !v); c.style.background = v || ''; }
    if (c.classList.contains('themeacc')) c.style.setProperty('--ta', themeAccent());
  });
  body.querySelectorAll('[data-val]').forEach((sp) => { const s = SETTINGS.find((x) => x.key === sp.dataset.val); sp.textContent = fmt(s, cfg[s.key]); });
  body.querySelectorAll('[data-hex]').forEach((sp) => { const v = cfg[sp.dataset.hex]; sp.textContent = v ? v.toUpperCase() : 'THEME'; });
  placeThumbs(body);
}
function openSettings(section, flashKey) {
  closeMenu();
  if (section) currentSection = section;
  if (flashKey) $('#set-search').value = '';
  openLayer($('#settings')); $('#btn-settings').classList.add('open');
  renderNav(); renderBody(1);
  if (flashKey) setTimeout(() => { const r = $(`[data-row="${flashKey}"]`); if (r) { r.scrollIntoView({ block: 'center', behavior: motionOn() ? 'smooth' : 'auto' }); r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); } }, 260 * M());
}
function closeSettings() { if (!isOpen($('#settings'))) return; closeLayer($('#settings')); $('#btn-settings').classList.remove('open'); if (active) active.term.focus(); }
function toggleSettings() { isOpen($('#settings')) ? closeSettings() : openSettings(); }
function goSection(id) {
  const from = SECTIONS.findIndex((x) => x[0] === currentSection), to = SECTIONS.findIndex((x) => x[0] === id);
  const searching = !!$('#set-search').value;
  if (id === currentSection && !searching) return;
  $('#set-search').value = '';
  currentSection = id; renderNav();
  const body = $('#set-body');
  const swap = () => { body.classList.remove('swap-out'); renderBody(to >= from ? 1 : -1); $('#settings .pane').scrollTop = 0; };
  if (motionOn()) { body.classList.add('swap-out'); setTimeout(swap, 130 * M()); } else swap();
}

$('#set-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-sec]'); if (b) goSection(b.dataset.sec); });
$('#set-search').addEventListener('input', () => { renderNav(); renderBody(); });
const picker = $('#color-picker');
function pickColor(anchor, start, onPick) {
  const r = anchor.getBoundingClientRect();
  picker.style.left = r.left + 'px'; picker.style.top = r.bottom + 'px';
  picker.value = isHex(start) ? start : '#d71921';
  picker.oninput = () => onPick(picker.value);
  picker.click();
}
$('#set-body').addEventListener('click', (e) => {
  const card = e.target.closest('[data-preset]');
  if (card) { applyPreset(PRESETS.find((p) => p.id === card.dataset.preset), card); return; }
  const c = e.target.closest('[data-t]'); if (!c) return;
  const k = c.dataset.k, t = c.dataset.t;
  if (t === 'switch') set(k, !cfg[k]);
  else if (t === 'seg') {
    if (k === 'theme') { themeOrigin = c; if (cfg.accent !== 'custom' && (THEMES[c.dataset.v]?.accent || c.dataset.v === 'dotbar')) cfg.accent = 'theme'; }
    set(k, c.dataset.v);
    if (k === 'theme' && c.dataset.v === 'dotbar') pollDotbar(true);
  }
  else if (t === 'accent-custom') pickColor(c, cfg.customAccent, (v) => { cfg.accent = 'custom'; setLive('customAccent', v); });
  else if (t === 'color') pickColor(c, cfg[k] || (k === 'bgColor' ? bgHex() : fgHex()), (v) => setLive(k, v));
  else if (t === 'color-reset') { themeOrigin = c; set(k, ''); }
  if (k === 'bell' && (cfg.bell === 'sound' || cfg.bell === 'both')) beep();
  if (k === 'bellTone') beep();
});
$('#set-body').addEventListener('input', (e) => {
  const c = e.target;
  if (c.dataset.t === 'range') {
    const s = SETTINGS.find((x) => x.key === c.dataset.k), v = +c.value;
    c.style.setProperty('--p', rangePct(s, v) + '%');
    const sp = $(`[data-val="${s.key}"]`); if (sp) sp.textContent = fmt(s, v);
    setLive(s.key, v);
    if (s.key === 'bellVolume') { clearTimeout(c._b); c._b = setTimeout(beep, 120); }
  } else if (c.dataset.t === 'text') {
    clearTimeout(c._t); c._t = setTimeout(() => set(c.dataset.k, c.value), 450);
  }
});
$('#set-body').addEventListener('change', (e) => { if (e.target.dataset.t === 'range') { const sp = $(`[data-val="${e.target.dataset.k}"]`); if (sp && motionOn()) { sp.classList.remove('bump'); void sp.offsetWidth; sp.classList.add('bump'); } } });
$('#settings').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSettings(); });
$('#btn-reset').onclick = async () => {
  if (!(await confirmBox('RESET SETTINGS?', 'Every setting goes back to its default.', 'Reset'))) return;
  cfg = { ...DEFAULTS }; withThemeTransition(() => applyAll()); save(); renderBody(); toast('Defaults restored');
};
$('#btn-export').onclick = async () => { await host.clipSet(JSON.stringify(cfg, null, 2)); toast('Settings copied'); };
$('#btn-import').onclick = async () => {
  try {
    const obj = JSON.parse(await host.clipGet());
    if (!obj || typeof obj !== 'object') throw 0;
    for (const k of Object.keys(DEFAULTS)) if (k in obj) cfg[k] = obj[k];
    withThemeTransition(() => applyAll()); save(); renderBody(); toast('Settings imported');
  } catch (_) { toast('No settings on clipboard'); }
};

// ============================================================ command palette
let palItems = [], palSel = 0, palAll = [];
function paletteCommands() {
  const cmds = [];
  const add = (kind, text, run, right = '', on = false) => cmds.push({ kind, text, run, right, on });
  shells.forEach((s) => add('Tab', `New ${s.name} tab`, () => newTab(s.id)));
  add('Tab', 'Close tab', () => active && closeTab(active), 'Ctrl+Shift+W');
  add('Tab', 'Next tab', () => cycle(1), 'Ctrl+Tab');
  add('Tab', 'Previous tab', () => cycle(-1));
  add('Tab', 'Clear screen', () => active && active.term.clear(), 'Ctrl+Shift+F');
  add('View', 'Toggle light / dark', () => toggleTheme(), 'Ctrl+Shift+L');
  add('View', cfg.chrome === 'zen' ? 'Leave zen mode' : 'Enter zen mode', () => toggleZen(), 'Ctrl+Shift+Z');
  add('View', 'Bigger text', () => setFontSize(+cfg.fontSize + 1), 'Ctrl+=');
  add('View', 'Smaller text', () => setFontSize(+cfg.fontSize - 1), 'Ctrl+−');
  if (frameless) { add('Window', 'Minimize', () => host.win('min')); add('Window', maximized ? 'Restore' : 'Maximize', () => winAct('max')); }
  SECTIONS.forEach(([id, name]) => add('Settings', `Open ${name}`, () => openSettings(id), 'Ctrl+,'));
  PRESETS.forEach((p) => add('Preset', `${p.name} — ${p.desc}`, () => applyPreset(p)));
  SETTINGS.forEach((s) => {
    if (s.type === 'themes') s.opts.forEach(([v, l]) => add('Theme', `${l}${THEMES[v]?.group === 'dotbar' ? ' · DotBar' : ''}`, () => { themeOrigin = null; if (cfg.accent !== 'custom' && (THEMES[v]?.accent || v === 'dotbar')) cfg.accent = 'theme'; set('theme', v); if (v === 'dotbar') pollDotbar(true); }, cfg.theme === v ? 'CURRENT' : '', cfg.theme === v));
    else if (s.type === 'seg' || s.type === 'swatch') s.opts.forEach((o) => { const v = Array.isArray(o) ? o[0] : o; if (v === 'custom' && s.type === 'swatch') return; add('Setting', `${s.label}: ${cap(label(o))}`, () => set(s.key, v), String(cfg[s.key]) === String(v) ? 'CURRENT' : '', String(cfg[s.key]) === String(v)); });
    else if (s.type === 'switch') add('Setting', `${s.label}: turn ${cfg[s.key] ? 'off' : 'on'}`, () => set(s.key, !cfg[s.key]), cfg[s.key] ? 'ON' : 'OFF', !!cfg[s.key]);
    else add('Setting', `${s.label}…`, () => openSettings(s.section, s.key));
  });
  return cmds;
}
function renderPalette() {
  const q = $('#pal-input').value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  let list = palAll;
  if (words.length) {
    list = palAll.map((c) => { const h = (c.kind + ' ' + c.text).toLowerCase(); if (!words.every((w) => h.includes(w))) return null; return { c, score: (c.text.toLowerCase().startsWith(words[0]) ? 0 : 1) + (c.kind === 'Setting' ? 0.5 : 0) }; })
      .filter(Boolean).sort((a, b) => a.score - b.score).map((x) => x.c);
  }
  palItems = list.slice(0, 80);
  palSel = 0;
  const hl = (t) => { let s = esc(t); words.forEach((w) => { s = s.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<b>$1</b>'); }); return s; };
  const box = $('#pal-list');
  box.querySelectorAll('.pal-item, .empty').forEach((n) => n.remove());
  box.insertAdjacentHTML('beforeend', palItems.length ? palItems.map((c, i) => `<button class="pal-item" data-i="${i}" style="--i:${i}"><span class="pk">${c.kind}</span><span class="pt">${hl(c.text)}</span><span class="pr${c.on ? ' on' : ''}">${esc(c.right)}</span></button>`).join('') : '<div class="empty">NOTHING FOUND</div>');
  $('#pal-ink').style.display = palItems.length ? '' : 'none';
  movePal(0, true);
}
function movePal(i, instant) {
  if (!palItems.length) return;
  palSel = (i + palItems.length) % palItems.length;
  const items = $('#pal-list').querySelectorAll('.pal-item');
  items.forEach((n, j) => n.classList.toggle('sel', j === palSel));
  const it = items[palSel], ink = $('#pal-ink');
  if (instant) ink.style.transition = 'none';
  ink.style.transform = `translateY(${it.offsetTop}px)`;
  if (instant) { void ink.offsetWidth; ink.style.transition = ''; }
  const box = $('#pal-list');
  if (it.offsetTop < box.scrollTop) box.scrollTop = it.offsetTop - 6;
  else if (it.offsetTop + it.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = it.offsetTop + it.offsetHeight - box.clientHeight + 6;
}
function runPal(i) {
  const c = palItems[i]; if (!c) return;
  closePalette(true);
  setTimeout(() => c.run(), 60);
}
function openPalette() {
  closeMenu();
  palAll = paletteCommands();
  $('#pal-input').value = '';
  openLayer($('#palette'));
  renderPalette();
  setTimeout(() => $('#pal-input').focus(), 0);
}
function closePalette(keepFocus) { closeLayer($('#palette')); if (!keepFocus && active && !isOpen($('#settings'))) active.term.focus(); }
function togglePalette() { isOpen($('#palette')) ? closePalette() : openPalette(); }
$('#pal-input').addEventListener('input', renderPalette);
$('#pal-input').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); movePal(palSel + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); movePal(palSel - 1); }
  else if (e.key === 'Enter') { e.preventDefault(); runPal(palSel); }
  else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
  else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'p') { e.preventDefault(); closePalette(); }
});
$('#pal-list').addEventListener('mousemove', (e) => { const it = e.target.closest('.pal-item'); if (it && +it.dataset.i !== palSel) movePal(+it.dataset.i); });
$('#pal-list').addEventListener('click', (e) => { const it = e.target.closest('.pal-item'); if (it) runPal(+it.dataset.i); });

// ============================================================ touch: ripples, magnetism, tooltips
const RIPPLE_SEL = '.pill, .wbtn, .seg button, .stepper button, #set-nav button, .pal-item, .preset, #menu button, .switch';
document.addEventListener('pointerdown', (e) => {
  if (!cfg.ripples || !fancy() || e.button !== 0) return;
  const t = e.target.closest(RIPPLE_SEL); if (!t) return;
  const r = t.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.4;
  const s = el('span', 'ripple');
  s.style.width = s.style.height = size + 'px';
  s.style.left = (e.clientX - r.left - size / 2) + 'px'; s.style.top = (e.clientY - r.top - size / 2) + 'px';
  t.appendChild(s); s.addEventListener('animationend', () => s.remove());
}, true);

let magEl = null;
document.addEventListener('pointermove', (e) => {
  const t = cfg.magnetic && fancy() ? e.target.closest('.mag') : null;
  if (magEl && magEl !== t) { magEl.style.removeProperty('--tx'); magEl.style.removeProperty('--ty'); magEl = null; }
  if (!t) return;
  magEl = t;
  const r = t.getBoundingClientRect();
  t.style.setProperty('--tx', ((e.clientX - (r.left + r.width / 2)) * 0.3).toFixed(1) + 'px');
  t.style.setProperty('--ty', ((e.clientY - (r.top + r.height / 2)) * 0.3).toFixed(1) + 'px');
});
document.addEventListener('pointerleave', () => { if (magEl) { magEl.style.removeProperty('--tx'); magEl.style.removeProperty('--ty'); magEl = null; } });

const tipEl = $('#tip');
let tipT, tipFor = null;
function hideTip() { clearTimeout(tipT); tipEl.classList.remove('show'); tipFor = null; }
function showTip(t) {
  if (!t.isConnected || !t.dataset.tip) return;
  tipFor = t; tipEl.textContent = t.dataset.tip;
  const r = t.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
  const x = Math.max(6, Math.min(innerWidth - tw - 6, r.left + r.width / 2 - tw / 2));
  const y = r.bottom + 8 + th < innerHeight ? r.bottom + 8 : r.top - 8 - th;
  tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  tipEl.classList.remove('show'); void tipEl.offsetWidth; tipEl.classList.add('show');
}
document.addEventListener('pointerover', (e) => {
  const t = e.target.closest('[data-tip]');
  if (!t || !cfg.tooltips) return;
  if (t === tipFor) return;
  clearTimeout(tipT);
  tipT = setTimeout(() => showTip(t), tipEl.classList.contains('show') ? 60 : 480);
});
document.addEventListener('pointerout', (e) => { const t = e.target.closest('[data-tip]'); if (t && !t.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('pointerdown', hideTip, true);

// ============================================================ zen peek + focus dim
let peekT;
$('#peek-zone').addEventListener('pointerenter', () => { clearTimeout(peekT); setState('bar-peek', true); });
window.addEventListener('pointermove', (e) => {
  if (cfg.chrome !== 'zen' || state.has('bar-peek')) return;
  const edge = cfg.barPosition === 'bottom' ? e.clientY > innerHeight - 10 : e.clientY < 10;
  if (edge) { clearTimeout(peekT); setState('bar-peek', true); peekT = setTimeout(() => { if (!$('#bar').matches(':hover')) setState('bar-peek', false); }, 1500); }
});
$('#bar').addEventListener('pointerenter', () => clearTimeout(peekT));
$('#bar').addEventListener('pointerleave', () => { clearTimeout(peekT); peekT = setTimeout(() => setState('bar-peek', false), 380); });
window.addEventListener('blur', () => setState('blurred', true));
window.addEventListener('focus', () => { setState('blurred', false); if (active && !isOpen($('#settings')) && !isOpen($('#palette')) && $('#modal').hidden) active.term.focus(); });
$('#stage').addEventListener('mouseup', () => { if (active && !window.getSelection().toString()) active.term.focus(); });

// ============================================================ bar buttons
$('#btn-new').onclick = () => newTab();
$('#btn-menu').onclick = () => (isOpen($('#menu')) ? closeMenu() : openMenu());
$('#btn-settings').onclick = toggleSettings;
$('#btn-palette').onclick = togglePalette;
$('#btn-theme').onclick = (e) => { themeOrigin = e.currentTarget; toggleTheme(); };
$('#clock').addEventListener('click', () => set('clock', cfg.clock === '24h' ? '12h' : '24h', { quiet: true }));

// ============================================================ frameless window
let frameless = false, maximized = false, glassStart = false;
function setMax(v) { maximized = !!v; setState('maximized', maximized); $('#win-max').dataset.tip = maximized ? 'Restore' : 'Maximize'; followInk(300); }
const winAct = async (a) => setMax(await host.win(a));
$('#win-min').onclick = () => host.win('min');
$('#win-max').onclick = () => winAct('max');
$('#win-close').onclick = () => host.win('close');
const NO_DRAG = 'button, .tab, input, #clock, .sheet';
let dragStart = null;
$('#bar').addEventListener('mousedown', (e) => {
  if (!frameless || e.button !== 0 || e.target.closest(NO_DRAG)) return;
  dragStart = { x: e.screenX, y: e.screenY };
});
window.addEventListener('mousemove', (e) => {
  if (!dragStart) return;
  if (!(e.buttons & 1)) { dragStart = null; return; }
  if (Math.abs(e.screenX - dragStart.x) + Math.abs(e.screenY - dragStart.y) > 3) { dragStart = null; host.win('drag'); }
});
window.addEventListener('mouseup', () => { dragStart = null; });
$('#bar').addEventListener('dblclick', (e) => { if (frameless && !e.target.closest(NO_DRAG)) winAct('max'); });
$('#edges').addEventListener('mousedown', (e) => { const d = e.target.dataset.e; if (d && e.button === 0) { e.preventDefault(); host.win('resize-' + d); } });
let maxTimer;
window.addEventListener('resize', () => { followInk(300); if (!frameless) return; clearTimeout(maxTimer); maxTimer = setTimeout(() => winAct('state'), 60); });

// ============================================================ spotlight
const spot = $('#spot');
$('#app').addEventListener('mousemove', (e) => {
  if (!cfg.spotlight || !fancy()) return;
  const r = spot.getBoundingClientRect();
  spot.style.setProperty('--mx', (e.clientX - r.left) + 'px'); spot.style.setProperty('--my', (e.clientY - r.top) + 'px');
  spot.classList.add('on');
});
$('#app').addEventListener('mouseleave', () => spot.classList.remove('on'));

// ============================================================ resize + clock
let fitRaf;
new ResizeObserver(() => {
  cancelAnimationFrame(fitRaf);
  fitRaf = requestAnimationFrame(() => { if (active) { try { active.fit.fit(); } catch (_) {} updateStatus(); } });
}).observe($('#stage'));

let lastClock = '';
function renderClock(force) {
  if (cfg.clock === 'off') return;
  const d = new Date();
  let h = d.getHours(); let suffix = '';
  if (cfg.clock === '12h') { suffix = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; }
  const str = pad2(h) + pad2(d.getMinutes()) + (cfg.clockSeconds ? pad2(d.getSeconds()) : '');
  const c = $('#clock');
  if (force || str.length !== lastClock.length || suffix !== c.dataset.sfx) {
    c.innerHTML = `<span class="d"></span><span class="d"></span><span class="colon">:</span><span class="d"></span><span class="d"></span>` +
      (cfg.clockSeconds ? `<span class="colon">:</span><span class="d"></span><span class="d"></span>` : '') + (suffix ? `<span class="sec">${suffix}</span>` : '');
    c.dataset.sfx = suffix; lastClock = '';
  }
  const digits = c.querySelectorAll('.d');
  [...str].forEach((ch, i) => {
    if (lastClock[i] !== ch) {
      digits[i].textContent = ch;
      if (lastClock && cfg.clockAnim && motionOn()) { digits[i].classList.remove('flip'); void digits[i].offsetWidth; digits[i].classList.add('flip'); }
    }
  });
  lastClock = str;
  c.classList.toggle('tick', d.getSeconds() % 2 === 1);
}
setInterval(() => renderClock(false), 1000);

// ============================================================ boot animation
function bootAnimation() {
  return new Promise((resolve) => {
    const cv = $('#boot-canvas');
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) { resolve(); return; }
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const word = 'TERMINAL', rows = 11;
    const off = document.createElement('canvas'); const o = off.getContext('2d');
    o.font = `700 ${rows}px 'JetBrains Mono NT', monospace`;
    const cols = Math.ceil(o.measureText(word).width) + 4;
    off.width = cols; off.height = rows + 2;
    o.font = `700 ${rows}px 'JetBrains Mono NT', monospace`; o.textBaseline = 'top'; o.fillStyle = '#fff';
    o.fillText(word, 2, 1);
    const px = o.getImageData(0, 0, cols, rows + 2).data;
    const step = Math.min(W / cols, H / (rows + 2));
    const ox = (W - cols * step) / 2, oy = (H - (rows + 2) * step) / 2;
    const cs = getComputedStyle(document.body);
    const fg = cs.getPropertyValue('--fg').trim(), faint = cs.getPropertyValue('--grid').trim(), red = cs.getPropertyValue('--red').trim();
    const dots = [];
    for (let y = 0; y < rows + 2; y++) for (let x = 0; x < cols; x++) {
      const lit = px[(y * cols + x) * 4 + 3] > 110;
      dots.push({ x: ox + x * step + step / 2, y: oy + y * step + step / 2, lit, delay: lit ? (x / cols) * 520 + Math.random() * 220 : Math.random() * 300 });
    }
    const speed = M();
    const total = 1050 * speed, t0 = performance.now();
    const r = step * 0.36;
    function frame(now) {
      const t = (now - t0);
      ctx.clearRect(0, 0, W, H);
      for (const d of dots) {
        const k = Math.max(0, Math.min(1, (t - d.delay * speed) / (180 * speed)));
        if (d.lit) {
          const e = 1 - Math.pow(1 - k, 3);
          ctx.fillStyle = faint; ctx.beginPath(); ctx.arc(d.x, d.y, r * 0.45, 0, 7); ctx.fill();
          if (e > 0) { ctx.globalAlpha = e; ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(d.x, d.y, r * (0.4 + 0.6 * e) * (1 + 0.25 * Math.sin(e * Math.PI)), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
        } else { ctx.globalAlpha = k * 0.9; ctx.fillStyle = faint; ctx.beginPath(); ctx.arc(d.x, d.y, r * 0.45, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      }
      const rk = Math.max(0, Math.min(1, (t - 760 * speed) / (260 * speed)));
      if (rk > 0) {
        const s = rk < 0.7 ? rk / 0.7 * 1.3 : 1.3 - (rk - 0.7) / 0.3 * 0.3;
        ctx.fillStyle = red; ctx.beginPath(); ctx.arc(ox + (cols - 0.5) * step, oy + (rows) * step + step / 2, r * 1.25 * s, 0, 7); ctx.fill();
      }
      if (t < total) requestAnimationFrame(frame); else resolve();
    }
    requestAnimationFrame(frame);
    setTimeout(resolve, total + 1500); // never get stuck if frames are paused
  });
}

// ============================================================ boot
(async function boot() {
  try { frameless = !!(await host.frameless()); } catch (_) { frameless = false; }
  try { glassStart = !!(await host.glass()); } catch (_) { glassStart = false; }
  setState('frameless', frameless);
  if (frameless) { try { setMax(await host.win('state')); } catch (_) {} }
  bodyClass();
  try {
    const raw = await host.load();
    if (raw) {
      const saved = JSON.parse(raw);
      // migrations from older versions
      if (saved.grid === false && !('background' in saved)) saved.background = 'solid';
      if (saved.spacing && !('lineHeight' in saved)) saved.lineHeight = { tight: 90, normal: 100, airy: 118 }[saved.spacing] || 100;
      if (saved.corners && !('radius' in saved)) saved.radius = { round: 14, soft: 8, square: 2 }[saved.corners] || 14;
      if (saved.tabStyle === 'minimal') saved.tabStyle = 'text';
      for (const k of Object.keys(DEFAULTS)) if (k in saved) cfg[k] = saved[k];
      if (Array.isArray(saved._session)) session = saved._session;
    }
  } catch (_) {}
  try { shells = (await host.shells()) || []; } catch (_) { shells = []; }
  await pollDotbar(true);
  if (cfg.shell && !shells.some((s) => s.id === cfg.shell)) cfg.shell = '';
  setState('no-color-trans', true);
  bodyClass(); renderClock(true);
  requestAnimationFrame(() => requestAnimationFrame(() => setState('no-color-trans', false)));
  try {
    await Promise.all(['300', '400', '500', '700'].map((w) => document.fonts.load(`${w} 14px 'JetBrains Mono NT'`)).concat(
      ['800', '900'].map((w) => document.fonts.load(`${w} 14px 'Doto NT'`))));
  } catch (_) {}

  const anim = cfg.bootAnim && motionOn() ? bootAnimation() : Promise.resolve();
  const restore = cfg.restoreTabs && session.length ? session.filter((id) => shells.some((s) => s.id === id)) : [];
  if (restore.length) { for (const id of restore) await newTab(id, { append: true }); activate(tabs[0]); }
  else await newTab();
  await anim;
  if (cfg.bootAnim && motionOn()) await later(100);
  $('#boot').classList.add('gone');
  if (motionOn()) $('#app').classList.add('enter');
  setTimeout(() => { $('#boot').remove(); $('#app').classList.remove('enter'); }, 900);
  followInk(600);
  if (active) active.term.focus();
})();
})();
