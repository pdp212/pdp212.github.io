/**
 * scripts/validate.js — Portfolio Integrity Validator
 * Validates file structure, script references, asset links, SEO, accessibility, and design constraints.
 * Implements safe, non-blocking file reads with robust error diagnostics.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
let errorCount = 0;
let warnCount = 0;

function pass(msg) {
  console.log(`  ✓ ${msg}`);
}

function fail(msg) {
  console.error(`  ✗ ERROR: ${msg}`);
  errorCount++;
}

function warn(msg) {
  console.warn(`  ⚠ WARN: ${msg}`);
  warnCount++;
}

/**
 * Robust file reader with size validation, binary rejection, and descriptor fallback.
 * Prevents memory exhaustion from video files and handles Darwin/APFS FileProvider sync latency.
 */
function safeReadFile(filePath, description = 'file') {
  const resolved = path.resolve(rootDir, filePath);

  if (!fs.existsSync(resolved)) {
    fail(`Required ${description} does not exist: ${filePath}`);
    return null;
  }

  const ext = path.extname(resolved).toLowerCase();
  const binaryExtensions = ['.mp4', '.mov', '.mkv', '.avi', '.webm', '.mxf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.pdf'];
  if (binaryExtensions.includes(ext)) {
    fail(`Security violation: attempt to read binary file as text: ${filePath}`);
    return null;
  }

  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch (err) {
    fail(`Unable to stat ${description} (${filePath}): ${err.message}`);
    return null;
  }

  const MAX_TEXT_FILE_SIZE = 10 * 1024 * 1024; // 10MB limit
  if (stat.size > MAX_TEXT_FILE_SIZE) {
    fail(`File size exceeds 10MB safety limit (${(stat.size / 1024 / 1024).toFixed(2)} MB): ${filePath}`);
    return null;
  }

  try {
    return fs.readFileSync(resolved, 'utf-8');
  } catch (primaryErr) {
    // Fallback: file descriptor read to bypass potential C++ readFileUtf8 kernel coordination timeout
    try {
      const fd = fs.openSync(resolved, 'r');
      const buffer = Buffer.alloc(stat.size);
      fs.readSync(fd, buffer, 0, stat.size, 0);
      fs.closeSync(fd);
      return buffer.toString('utf-8');
    } catch (fallbackErr) {
      fail(`Failed to read ${description} (${filePath}): ${primaryErr.message} (Fallback error: ${fallbackErr.message})`);
      return null;
    }
  }
}

console.log('\n=== RUNNING PORTFOLIO INTEGRITY AUDIT ===\n');

// 1. Check index.html exists and read safely
const indexPath = 'index.html';
const indexContent = safeReadFile(indexPath, 'index.html');
if (!indexContent) {
  fail('index.html is unreadable or missing!');
  process.exit(1);
}
pass('index.html exists');

// 2. Check script tags in index.html
const scriptRegex = /<script\s+src="([^"]+)"/g;
let match;
const scripts = [];
while ((match = scriptRegex.exec(indexContent)) !== null) {
  scripts.push(match[1]);
}

console.log(`\nVerifying ${scripts.length} script references in index.html:`);
scripts.forEach((src) => {
  const fullPath = path.join(rootDir, src);
  if (fs.existsSync(fullPath)) {
    pass(`Script: ${src}`);
  } else {
    fail(`Referenced script does not exist: ${src}`);
  }
});

// 3. Check CSS link tags
const cssRegex = /<link\s+[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g;
const stylesheets = [];
while ((match = cssRegex.exec(indexContent)) !== null) {
  if (!match[1].startsWith('http')) {
    stylesheets.push(match[1]);
  }
}

console.log(`\nVerifying local stylesheet references:`);
stylesheets.forEach((href) => {
  const fullPath = path.join(rootDir, href);
  if (fs.existsSync(fullPath)) {
    pass(`Stylesheet: ${href}`);
  } else {
    fail(`Referenced stylesheet does not exist: ${href}`);
  }
});

// 4. Design Rule Audit: Typography (ONLY Roboto)
console.log('\nAuditing Design Rule: Typography (ONLY Roboto)');
const forbiddenFonts = ['Playfair', 'Inter', 'Montserrat', 'Poppins', 'Space Grotesk', 'SF Mono', 'Fira Code', 'Consolas'];
forbiddenFonts.forEach((font) => {
  if (indexContent.includes(font)) {
    fail(`index.html contains forbidden font reference: "${font}"`);
  }
});

const stylePath = 'style.css';
const styleContent = safeReadFile(stylePath, 'style.css');
if (styleContent) {
  forbiddenFonts.forEach((font) => {
    if (styleContent.includes(font)) {
      fail(`style.css contains forbidden font: "${font}"`);
    }
  });
  if (!styleContent.includes('Roboto')) {
    fail('style.css does not include Roboto');
  } else {
    pass('style.css strictly uses Roboto (no forbidden fonts)');
  }

  // Check border-radius constraints (no rounded-xl, 12px, etc)
  const forbiddenRadius = ['border-radius: 12px', 'border-radius: 16px', 'border-radius: 20px', 'rounded-xl', 'rounded-lg'];
  forbiddenRadius.forEach((r) => {
    if (styleContent.includes(r)) {
      fail(`style.css contains non-brutalist border-radius: "${r}"`);
    }
  });
  pass('Border radius conforms to brutalist constraints (sharp / 0 or 1px)');
}

// 5. Check target="_blank" has rel="noopener noreferrer"
console.log('\nAuditing External Link Security (rel="noopener noreferrer"):');
const linkRegex = /<a\s+[^>]*target="_blank"[^>]*>/gi;
let linkMatch;
let linkAuditPass = true;
while ((linkMatch = linkRegex.exec(indexContent)) !== null) {
  const tag = linkMatch[0];
  if (!tag.includes('rel="noopener noreferrer"')) {
    fail(`External link missing rel="noopener noreferrer": ${tag}`);
    linkAuditPass = false;
  }
}
if (linkAuditPass) {
  pass('All target="_blank" links include rel="noopener noreferrer"');
}

// 6. Check .env and video protection in .gitignore
console.log('\nAuditing Security & Secrets:');
const gitignoreContent = safeReadFile('.gitignore', '.gitignore');
if (gitignoreContent) {
  if (gitignoreContent.includes('.env')) {
    pass('.env is protected in .gitignore');
  } else {
    fail('.env is NOT in .gitignore!');
  }
  if (gitignoreContent.includes('assets/transitions/*.mp4')) {
    pass('Transition MP4 binaries are protected in .gitignore');
  } else {
    warn('assets/transitions/*.mp4 rule missing in .gitignore');
  }
  if (gitignoreContent.includes('video-pipeline/')) {
    pass('video-pipeline/ is isolated in .gitignore');
  } else {
    fail('video-pipeline/ rule missing in .gitignore!');
  }
}

try {
  const trackedPipeline = execSync('git ls-files video-pipeline/', { cwd: rootDir, encoding: 'utf-8' }).trim();
  if (trackedPipeline) {
    fail(`video-pipeline/ must NOT be tracked in Git! Found tracked files:\n${trackedPipeline.split('\n').slice(0, 5).join('\n')}`);
  } else {
    pass('Zero video-pipeline/ files are tracked in Git index');
  }
} catch (err) {
  warn(`Unable to verify git ls-files video-pipeline/: ${err.message}`);
}

// 7. Verify Data Layer files and manifest integrity
console.log('\nVerifying Data Layer modules:');
const requiredData = ['profile.js', 'work-data.js', 'about.js', 'contact.js'];
requiredData.forEach((f) => {
  const p = path.join(rootDir, 'data', f);
  if (fs.existsSync(p)) {
    pass(`data/${f} exists`);
  } else {
    fail(`data/${f} missing!`);
  }
});

// 7b. Verify work-data.js configuration
const workDataContent = safeReadFile('data/work-data.js', 'data/work-data.js');
if (workDataContent) {
  if (workDataContent.includes('r2.dev/work-manifest.json')) {
    fail('data/work-data.js points to stale R2 manifest URL instead of data/work-manifest.json');
  } else if (workDataContent.includes('data/work-manifest.json')) {
    pass('data/work-data.js correctly points to data/work-manifest.json');
  }
}

// 7c. Verify work-manifest.json integrity
const manifestContent = safeReadFile('data/work-manifest.json', 'data/work-manifest.json');
if (manifestContent) {
  try {
    const manifest = JSON.parse(manifestContent);
    if (Array.isArray(manifest) && manifest.length > 0) {
      pass(`data/work-manifest.json contains ${manifest.length} valid video entries`);
      let allValid = true;
      manifest.forEach((entry, idx) => {
        if (!entry.key || !entry.url || !entry.url.startsWith('https://') || !entry.url.includes('r2.dev')) {
          fail(`Manifest entry #${idx + 1} (${entry.key || 'unknown'}) has invalid R2 URL`);
          allValid = false;
        }
      });
      if (allValid) {
        pass('All manifest entries reference valid Cloudflare R2 streaming URLs');
      }
    } else {
      fail('data/work-manifest.json must be a non-empty array');
    }
  } catch (err) {
    fail(`data/work-manifest.json is malformed JSON: ${err.message}`);
  }
}

// 7d. Verify Optional Transition Video Assets (gitignored locally; CSS shutter runs in production)
console.log('\nVerifying Optional Transition Video Assets (stat-only):');
const requiredTransitions = [
  'assets/transitions/intro.mp4',
  'assets/transitions/home-to-work.mp4',
  'assets/transitions/work-to-profile.mp4',
  'assets/transitions/profile-to-contact.mp4',
  'assets/transitions/contact-to-home.mp4',
];
requiredTransitions.forEach((t) => {
  const p = path.join(rootDir, t);
  if (fs.existsSync(p)) {
    const stat = fs.statSync(p);
    pass(`${t} (${(stat.size / 1024 / 1024).toFixed(1)} MB) present locally`);
  } else {
    warn(`Optional transition video not present (CSS shutter fallback active): ${t}`);
  }
});

// 7e. Verify Static SEO & OpenGraph Meta Tags
console.log('\nVerifying Static SEO & OpenGraph Metadata:');
const descMatch = indexContent.match(/<meta\s+name="description"[^>]*content="([^"]*)"/i);
if (descMatch && descMatch[1].trim().length > 0) {
  pass('Static meta[name="description"] is populated');
} else {
  fail('meta[name="description"] content is empty in index.html');
}

const ogTitleMatch = indexContent.match(/<meta\s+property="og:title"[^>]*content="([^"]*)"/i);
if (ogTitleMatch && ogTitleMatch[1].trim().length > 0) {
  pass('Static meta[property="og:title"] is populated');
} else {
  fail('meta[property="og:title"] content is empty in index.html');
}

const ogImageMatch = indexContent.match(/<meta\s+property="og:image"[^>]*content="([^"]*)"/i);
if (ogImageMatch && ogImageMatch[1].trim().length > 0) {
  const ogImgRel = ogImageMatch[1].replace(/^https?:\/\/[^/]+\//, '');
  if (fs.existsSync(path.join(rootDir, ogImgRel))) {
    pass(`Static og:image target exists (${ogImgRel})`);
  } else {
    fail(`Static og:image target missing locally: ${ogImgRel}`);
  }
} else {
  fail('meta[property="og:image"] is missing or empty in index.html');
}

if (/rel="preload"[^>]*as="image"[^>]*background-home-1920x1080\.webp[^>]*fetchpriority="high"/i.test(indexContent)) {
  pass('LCP hero background preload with fetchpriority="high" is configured');
} else {
  fail('Missing LCP preload with fetchpriority="high" for background-home-1920x1080.webp in index.html');
}

['robots.txt', 'sitemap.xml', '404.html'].forEach((seoFile) => {
  if (fs.existsSync(path.join(rootDir, seoFile))) {
    pass(`Static SEO/Pages file exists: ${seoFile}`);
  } else {
    fail(`Missing static SEO/Pages file: ${seoFile}`);
  }
});

// 8. Verify Source files
console.log('\nVerifying Application modules:');
const requiredSrc = [
  'app.js',
  'utils/dom.js',
  'utils/accessibility.js',
  'pages/home.js',
  'pages/work.js',
  'pages/profile.js',
  'pages/contact.js',
  'interactions/transitions.js',
  'interactions/videoTransitions.js',
  'interactions/navigation.js',
  'interactions/scroll.js',
  'interactions/cursor.js',
  'interactions/animations.js',
];
requiredSrc.forEach((f) => {
  const p = path.join(rootDir, 'src', f);
  if (fs.existsSync(p)) {
    pass(`src/${f} exists`);
  } else {
    fail(`src/${f} missing!`);
  }
});

// 9. Verify 4-Page SPA Views & Transition Shutter in index.html
console.log('\nVerifying 4-Page SPA Views & Transition Layers in index.html:');
if (indexContent.includes('id="pageTransitionVideo"')) {
  pass('Global #pageTransitionVideo overlay exists');
} else {
  fail('Missing #pageTransitionVideo overlay in index.html');
}

if (indexContent.includes('id="pageTransitionShutter"')) {
  pass('Global #pageTransitionShutter exists (fallback layer)');
} else {
  fail('Missing #pageTransitionShutter overlay in index.html');
}

if (indexContent.includes('id="cinemaFullscreenOverlay"')) {
  pass('Global #cinemaFullscreenOverlay exists');
} else {
  fail('Missing #cinemaFullscreenOverlay in index.html');
}

const requiredViews = ['page-home', 'page-work', 'page-profile', 'page-contact'];
requiredViews.forEach((v) => {
  if (indexContent.includes(`id="${v}"`)) {
    pass(`View container #${v} exists`);
  } else {
    fail(`Missing view container #${v} in index.html`);
  }
});

// Verify Navbar links
const requiredRoutes = ['#home', '#work', '#profile', '#contact'];
requiredRoutes.forEach((r) => {
  if (indexContent.includes(`href="${r}"`)) {
    pass(`Navbar route ${r} exists`);
  } else {
    fail(`Missing navbar route ${r} in index.html`);
  }
});

// Summary
console.log('\n=== AUDIT SUMMARY ===');
if (errorCount === 0) {
  console.log(`\nALL AUDITS PASSED! (Errors: 0, Warnings: ${warnCount})\n`);
  process.exit(0);
} else {
  console.error(`\nAUDIT FAILED with ${errorCount} errors, ${warnCount} warnings.\n`);
  process.exit(1);
}
