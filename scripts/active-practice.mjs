import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');

function htmlFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(target);
    return entry.isFile() && entry.name === 'index.html' ? [target] : [];
  });
}

function addModuleScript(file, src) {
  if (!fs.existsSync(file)) return false;
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes(`src="${src}"`)) return false;
  if (!html.includes('</body>')) throw new Error(`Missing </body> in ${file}`);
  html = html.replace('</body>', `  <script type="module" src="${src}"></script>\n</body>`);
  fs.writeFileSync(file, html);
  return true;
}

function ensureStylesheet(file, href) {
  if (!fs.existsSync(file)) return false;
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes(`href="${href}"`)) return true;
  if (!html.includes('</head>')) throw new Error(`Missing </head> in ${file}`);
  html = html.replace('</head>', `  <link rel="stylesheet" href="${href}">\n</head>`);
  fs.writeFileSync(file, html);
  return true;
}

let practicePages = 0;
let patternPages = 0;

for (const locale of ['en', 'ru']) {
  for (const file of htmlFiles(path.join(DIST, locale, 'practice'))) {
    const isPatternPage = file.includes(`${path.sep}patterns${path.sep}`);
    if (isPatternPage) {
      const hasStyles = ensureStylesheet(file, '/assets/pattern-reading.css');
      const hasControls = addModuleScript(file, '/assets/pattern-reading.js') || fs.readFileSync(file, 'utf8').includes('src="/assets/pattern-reading.js"');
      if (hasStyles && hasControls) patternPages += 1;
      continue;
    }

    if (file === path.join(DIST, locale, 'practice', 'index.html')) {
      addModuleScript(file, '/assets/practice-loop.js');
      practicePages += 1;
    }
  }
}

if (practicePages !== 2) throw new Error('Both practice indexes must load the local review queue');
if (!patternPages) throw new Error('Pattern reading assets were not attached to any pattern pages');
console.log(`Review queue wired into ${practicePages} practice indexes; reading assets wired into ${patternPages} pattern pages.`);
