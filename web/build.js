// Inlines fonts, xterm and app sources into a single dist/index.html
const fs = require('fs');
const path = require('path');
const nm = (p) => path.join(__dirname, 'node_modules', p);
const src = (p) => fs.readFileSync(path.join(__dirname, 'src', p), 'utf8');
const b64 = (p) => fs.readFileSync(p).toString('base64');

const face = (family, file, weight, style = 'normal', range = '') =>
  `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;` +
  `src:url(data:font/woff2;base64,${b64(file)}) format('woff2');${range ? 'unicode-range:' + range + ';' : ''}}`;

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
let fonts = '';
for (const w of [300, 400, 500, 700]) {
  fonts += face('JetBrains Mono NT', nm(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`), w);
  fonts += face('JetBrains Mono NT', nm(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-italic.woff2`), w, 'italic');
}
for (const w of [800, 900]) {
  fonts += face('Doto NT', nm(`@fontsource/doto/files/doto-latin-${w}-normal.woff2`), w, 'normal', LATIN);
}

const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
let html = src('index.html')
  .replace('/*@@FONTS@@*/', () => fonts)
  .replace('/*@@XTERMCSS@@*/', () => fs.readFileSync(nm('@xterm/xterm/css/xterm.css'), 'utf8'))
  .replace('/*@@APPCSS@@*/', () => src('app.css'))
  .replace('/*@@XTERMJS@@*/', () => safe(fs.readFileSync(nm('@xterm/xterm/lib/xterm.js'), 'utf8')))
  .replace('/*@@FITJS@@*/', () => safe(fs.readFileSync(nm('@xterm/addon-fit/lib/addon-fit.js'), 'utf8')))
  .replace('/*@@LINKSJS@@*/', () => safe(fs.readFileSync(nm('@xterm/addon-web-links/lib/addon-web-links.js'), 'utf8')))
  .replace('/*@@APPJS@@*/', () => safe(src('app.js')));

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
