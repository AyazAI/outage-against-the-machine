// Packs src/ and font/ into one index.html.  node build.js
const fs = require('fs'), read = f => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(`${__dirname}/font/${file}`).toString('base64')}) format("woff2")}`;
const css = [face('Baloo 2', 800, 'baloo-2-latin-800-normal.woff2'), face('Mukta', 400, 'mukta-latin-400-normal.woff2'), face('Mukta', 700, 'mukta-latin-700-normal.woff2'), read('src/style.css')].join('\n');
const js = '{\n' + ['times', 'plan', 'house', 'app'].map(f => read(`src/${f}.js`).replace(/^if \(typeof module.*$/m, '')).join('\n') + '\n}';
fs.writeFileSync(`${__dirname}/index.html`, read('src/page.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js));
console.log('index.html', Math.round(fs.statSync(`${__dirname}/index.html`).size / 1024), 'KB');
