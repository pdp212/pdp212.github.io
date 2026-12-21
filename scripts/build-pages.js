/**
 * scripts/build-pages.js — Public Static Site Artifact Builder
 * Builds `_site/` containing ONLY allowlisted public web assets for Cloudflare deployment:
 *   - Bundles & safely minifies local JS from index.html into app.bundle.min.js (verified via vm.Script)
 *   - Minifies style.css into style.min.css
 *   - Copies allowlisted assets, data/work-manifest.json, _headers, .nojekyll, robots.txt, sitemap.xml, 404.html
 *   - Excludes video-pipeline/, scripts/, wrangler.jsonc, .env*, docs, unused images, and local dev artifacts
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, '_site');

const ALLOWED_ASSETS = [
  'assets/images/profile/background-home-1920x1080.webp',
  'assets/images/profile/logo-pdp-white.png',
  'assets/images/profile/og-cover.jpg',
  'assets/icon/Gmail_icon-01.png',
  'assets/icon/Google_Maps_icon-01.png',
  'assets/icon/Logo_FPT_Polytechnic-01.png',
  'assets/icon/Logo_dtu-01.png',
  'assets/icon/Behance_logo/Behance_logo_white.png',
  'assets/icon/LinkedIn_Logo/LinkedIn_Logo_White.png',
  'assets/images/projects/phia-sau-con-mua.webp',
  'assets/images/projects/don-xuan.webp',
  'assets/images/projects/twinkling-yuletide.webp',
  'assets/images/projects/green-christmas.webp',
  'assets/images/projects/sao-cha-khong.webp',
  'assets/images/projects/bts-mv-set.webp',
  'assets/images/projects/bts-christmas-lighting.webp',
  'assets/images/projects/bts-christmas-camera.webp',
];

const EXCLUDED_IMAGES = [
  'assets/images/profile/Filming-1920.1080.webp',
  'assets/images/profile/img-pdp-filming-banner.png',
  'assets/images/profile/img-pdp.png',
  'assets/images/profile/img-pdp.001.png',
  'assets/images/profile/img-pdp.002.png',
  'assets/images/profile/logo-pdp-black-boder.png',
  'assets/icon/Behance_logo/Behance_logo_black.png',
  'assets/icon/LinkedIn_Logo/LinkedIn_Logo_Black.png',
];

function stripJsCommentsSafely(code) {
  let out = '';
  let i = 0;
  const len = code.length;
  let state = 'code'; // 'code' | 'single' | 'double' | 'template' | 'regex' | 'regex_class' | 'line_comment' | 'block_comment'
  let prevSignificantChar = '';

  const regexPredecessors = new Set(['(', '[', '{', ',', ';', ':', '=', '!', '&', '|', '?', '+', '-', '*', '%', '~', '^', '<', '>', '\n']);

  function isKeywordBeforeRegex(pos) {
    const slice = code.slice(Math.max(0, pos - 16), pos);
    return /\b(return|case|throw|in|of|typeof|void|delete|else|do|new|yield|await)\s*$/.test(slice);
  }

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line_comment';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'block_comment';
        i += 2;
        continue;
      }
      if (ch === '\'') {
        state = 'single';
        out += ch;
        prevSignificantChar = ch;
        i++;
        continue;
      }
      if (ch === '"') {
        state = 'double';
        out += ch;
        prevSignificantChar = ch;
        i++;
        continue;
      }
      if (ch === '`') {
        state = 'template';
        out += ch;
        prevSignificantChar = ch;
        i++;
        continue;
      }
      if (ch === '/' && (prevSignificantChar === '' || regexPredecessors.has(prevSignificantChar) || isKeywordBeforeRegex(i))) {
        state = 'regex';
        out += ch;
        i++;
        continue;
      }
      out += ch;
      if (!/\s/.test(ch)) {
        prevSignificantChar = ch;
      } else if (ch === '\n' && prevSignificantChar !== ';') {
        // Keep newline awareness for regex heuristic
      }
      i++;
      continue;
    }

    if (state === 'line_comment') {
      if (ch === '\n') {
        out += '\n';
        state = 'code';
      }
      i++;
      continue;
    }

    if (state === 'block_comment') {
      if (ch === '*' && next === '/') {
        out += ' ';
        state = 'code';
        i += 2;
      } else {
        i++;
      }
      continue;
    }

    if (state === 'single' || state === 'double' || state === 'template') {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if ((state === 'single' && ch === '\'') || (state === 'double' && ch === '"') || (state === 'template' && ch === '`')) {
        state = 'code';
      }
      i++;
      continue;
    }

    if (state === 'regex') {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '[') {
        state = 'regex_class';
      } else if (ch === '/') {
        state = 'code';
        prevSignificantChar = '/';
      }
      i++;
      continue;
    }

    if (state === 'regex_class') {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === ']') {
        state = 'regex';
      }
      i++;
    }
  }

  return out
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

function minifyCssSafely(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*{\s*/g, '{')
    .replace(/\s*}\s*/g, '}')
    .replace(/\s*;\s*/g, ';')
    .replace(/\s*,\s*/g, ',')
    .replace(/;}/g, '}')
    .trim();
}

function getDirStats(dirPath) {
  let fileCount = 0;
  let totalBytes = 0;
  for (const entry of fs.readdirSync(dirPath)) {
    const full = path.join(dirPath, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      const sub = getDirStats(full);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else {
      fileCount++;
      totalBytes += stat.size;
    }
  }
  return { fileCount, totalBytes };
}

function main() {
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Copy root static files
  for (const file of ['.nojekyll', '_headers', 'robots.txt', 'sitemap.xml', '404.html']) {
    const src = path.join(rootDir, file);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required root file: ${file}`);
    }
    fs.copyFileSync(src, path.join(outDir, file));
  }

  // 2. Copy data/work-manifest.json
  fs.mkdirSync(path.join(outDir, 'data'), { recursive: true });
  const manifestSrc = path.join(rootDir, 'data', 'work-manifest.json');
  if (!fs.existsSync(manifestSrc)) {
    throw new Error('Missing required data/work-manifest.json');
  }
  fs.copyFileSync(manifestSrc, path.join(outDir, 'data', 'work-manifest.json'));

  // 3. Copy allowlisted images & icons only
  for (const rel of ALLOWED_ASSETS) {
    const src = path.join(rootDir, rel);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing allowlisted asset: ${rel}`);
    }
    const dest = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }

  // 3b. Copy admin/ static dashboard files and generate _site/admin/defaults.json
  const adminSrcDir = path.join(rootDir, 'admin');
  const adminOutDir = path.join(outDir, 'admin');
  if (fs.existsSync(adminSrcDir)) {
    fs.mkdirSync(adminOutDir, { recursive: true });
    for (const file of ['index.html', 'admin.css', 'admin.js']) {
      const src = path.join(adminSrcDir, file);
      if (!fs.existsSync(src)) {
        throw new Error(`Missing admin file: admin/${file}`);
      }
      fs.copyFileSync(src, path.join(adminOutDir, file));
    }

    // Build defaults.json cleanly from data/*.js via isolated VM sandbox
    const sandbox = {
      PORTFOLIO_DATA: {},
      window: { location: { search: '' } },
      fetch: () => Promise.resolve({ ok: false, status: 0, json: () => Promise.resolve([]) }),
      console: { log() {}, warn() {}, error() {} },
    };
    sandbox.window.window = sandbox.window;
    vm.createContext(sandbox);
    for (const dataFile of ['data/profile.js', 'data/about.js', 'data/contact.js', 'data/work-data.js']) {
      const code = fs.readFileSync(path.join(rootDir, dataFile), 'utf-8');
      vm.runInContext(code, sandbox, { filename: dataFile });
    }
    const r2Manifest = JSON.parse(fs.readFileSync(manifestSrc, 'utf-8'));
    const projectsSnap = sandbox.window.WorkData && typeof sandbox.window.WorkData.getCmsSnapshot === 'function'
      ? sandbox.window.WorkData.getCmsSnapshot()
      : { r2Meta: {}, externalProjects: [] };
    const defaultsPayload = {
      generatedAt: new Date().toISOString(),
      r2Manifest,
      content: {
        profile: sandbox.PORTFOLIO_DATA.profile || {},
        about: sandbox.PORTFOLIO_DATA.about || {},
        contact: sandbox.PORTFOLIO_DATA.contact || {},
        projects: projectsSnap,
      },
    };
    fs.writeFileSync(path.join(adminOutDir, 'defaults.json'), JSON.stringify(defaultsPayload, null, 2), 'utf-8');
  }

  // 4. Minify style.css -> style.min.css
  const rawCss = fs.readFileSync(path.join(rootDir, 'style.css'), 'utf-8');
  const minCss = minifyCssSafely(rawCss);
  fs.writeFileSync(path.join(outDir, 'style.min.css'), minCss, 'utf-8');

  // 5. Extract local scripts from index.html, bundle, minify, and syntax-check
  const rawHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
  const scriptTagRegex = /<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/gi;
  const scriptSources = [];
  let match;
  while ((match = scriptTagRegex.exec(rawHtml)) !== null) {
    const src = match[1];
    if (!/^https?:\/\//i.test(src)) {
      scriptSources.push(src);
    }
  }
  if (scriptSources.length === 0) {
    throw new Error('No local <script src="..."> tags found in index.html');
  }

  const rawChunks = scriptSources.map((rel) => {
    const fullPath = path.join(rootDir, rel);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing referenced script: ${rel}`);
    }
    return fs.readFileSync(fullPath, 'utf-8');
  });

  let bundledJs = rawChunks.map(stripJsCommentsSafely).join('\n;\n');
  try {
    new vm.Script(bundledJs, { filename: 'app.bundle.min.js' });
  } catch (err) {
    console.warn(`Comment-stripped bundle failed vm.Script check (${err.message}); falling back to unstripped bundle.`);
    bundledJs = rawChunks.join('\n;\n');
    new vm.Script(bundledJs, { filename: 'app.bundle.min.js' });
  }
  fs.writeFileSync(path.join(outDir, 'app.bundle.min.js'), bundledJs, 'utf-8');

  // 6. Rewrite _site/index.html to use style.min.css and single app.bundle.min.js
  let outHtml = rawHtml.replace(
    /<link\s+rel="stylesheet"\s+href="style\.css"\s*\/?>/i,
    '<link rel="stylesheet" href="style.min.css" />'
  );

  let injectedBundle = false;
  outHtml = outHtml.replace(/^[ \t]*<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>[ \t]*\r?\n?/gim, (full, src) => {
    if (/^https?:\/\//i.test(src)) return full;
    if (!injectedBundle) {
      injectedBundle = true;
      return '  <script src="app.bundle.min.js" defer></script>\n';
    }
    return '';
  });

  if (!injectedBundle) {
    throw new Error('Failed to inject app.bundle.min.js into _site/index.html');
  }
  fs.writeFileSync(path.join(outDir, 'index.html'), outHtml, 'utf-8');

  // 7. Post-build assertions
  const requiredOutputs = [
    'index.html',
    'style.min.css',
    'app.bundle.min.js',
    'data/work-manifest.json',
    'admin/index.html',
    'admin/admin.css',
    'admin/admin.js',
    'admin/defaults.json',
    '_headers',
    'robots.txt',
    'sitemap.xml',
    '404.html',
  ];
  for (const rel of requiredOutputs) {
    if (!fs.existsSync(path.join(outDir, rel))) {
      throw new Error(`Post-build verification failed: missing _site/${rel}`);
    }
  }

  const forbiddenOutputs = [
    'worker.js',
    'video-pipeline',
    'scripts',
    'wrangler.jsonc',
    'deploy.sh',
    '.env',
    '.env.example',
    'package.json',
    'assets/transitions',
    ...EXCLUDED_IMAGES,
  ];
  for (const rel of forbiddenOutputs) {
    if (fs.existsSync(path.join(outDir, rel))) {
      throw new Error(`Post-build verification failed: forbidden path present in _site/${rel}`);
    }
  }

  const stats = getDirStats(outDir);
  console.log(
    `Built _site/ successfully: ${stats.fileCount} files (${(stats.totalBytes / 1024).toFixed(1)} KB). ` +
    `CSS: ${(rawCss.length / 1024).toFixed(1)} KB -> ${(minCss.length / 1024).toFixed(1)} KB, ` +
    `JS (${scriptSources.length} files): ${(bundledJs.length / 1024).toFixed(1)} KB.`
  );
}

main();
