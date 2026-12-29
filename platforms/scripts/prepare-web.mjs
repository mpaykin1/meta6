import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from './build-catalog.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const repoRoot = path.resolve(projectRoot, '..');
const outputRoot = path.join(projectRoot, 'dist', 'www');
const channel = process.argv[2] || 'web';
const native = channel === 'steam' || channel === 'google-play';

if (!['web', 'steam', 'google-play'].includes(channel)) {
  throw new Error('Unsupported channel: ' + channel);
}

const catalog = buildCatalog({ channel });
const entryDirs = catalog.games.map((game) => game.dir);

const includes = new Set(['meta-games', 'meta-games-worlds', 'audio', 'shared']);
for (const entry of entryDirs) includes.add(entry);

const excludedNames = new Set([
  '.git', '.github', 'node_modules', '__pycache__', 'tests',
  'test', 'evidence', 'docs', 'work-notes', '.DS_Store', 'tools'
]);
const excludedFiles = new Set(['playgama-bridge.js']);
const excludedExt = new Set(['.md', '.py', '.ps1', '.bat', '.sh', '.log']);
const excludedFilePatterns = [/\.source\.html$/i, /^ashen-source-/i, /^base-artifact-/i, /^index\.source\.html$/i];

const filter = (src) => {
  const parts = path.relative(repoRoot, src).split(path.sep);
  if (parts.some((part) => excludedNames.has(part))) return false;
  const base = path.basename(src);
  if (excludedFiles.has(base)) return false;
  if (excludedFilePatterns.some((pattern) => pattern.test(base))) return false;
  if (fs.lstatSync(src).isSymbolicLink()) return false;
  if (fs.statSync(src).isFile() && excludedExt.has(path.extname(src).toLowerCase())) return false;
  return true;
};

function copyDir(source, destination) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true, filter });
}

function walkFiles(root, visit) {
  if (!fs.existsSync(root)) return;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) walkFiles(full, visit);
    else if (entry.isFile()) visit(full);
  }
}

function relativeFrom(filePath, targetPath) {
  let rel = path.relative(path.dirname(filePath), targetPath).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}

function vendorOfflineAssets() {
  const threeSource = path.join(repoRoot, 'games', 'twilight-isle-classic', 'lib');
  const threeModule = path.join(threeSource, 'three.module.js');
  const threeJsm = path.join(threeSource, 'jsm');
  if (!fs.existsSync(threeModule) || !fs.existsSync(threeJsm)) {
    throw new Error('Vendored Three.js r160 is missing in games/twilight-isle-classic/lib');
  }
  const threeDest = path.join(outputRoot, 'vendor', 'three');
  fs.mkdirSync(path.join(threeDest, 'build'), { recursive: true });
  fs.copyFileSync(threeModule, path.join(threeDest, 'build', 'three.module.js'));
  fs.cpSync(threeJsm, path.join(threeDest, 'examples', 'jsm'), { recursive: true });

  const fontSources = [
    path.join(repoRoot, 'games', 'twilight-isle-classic', 'fonts'),
    path.join(repoRoot, 'games', 'broken-city', 'fonts')
  ];
  const fontDir = fontSources.find((dir) => fs.existsSync(path.join(dir, 'pixelify-sans-latin-wght-normal.woff2')));
  if (!fontDir) throw new Error('Local Pixelify Sans fonts are missing');
  const fontDest = path.join(outputRoot, 'vendor', 'fonts');
  fs.mkdirSync(fontDest, { recursive: true });
  for (const name of ['pixelify-sans-latin-wght-normal.woff2', 'pixelify-sans-cyrillic-wght-normal.woff2']) {
    fs.copyFileSync(path.join(fontDir, name), path.join(fontDest, name));
  }
  fs.writeFileSync(path.join(fontDest, 'pixelify.css'), [
    '@font-face{font-family:"Pixelify Sans";font-style:normal;font-weight:400 700;font-display:swap;',
    'src:url("./pixelify-sans-cyrillic-wght-normal.woff2") format("woff2-variations");',
    'unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}',
    '@font-face{font-family:"Pixelify Sans";font-style:normal;font-weight:400 700;font-display:swap;',
    'src:url("./pixelify-sans-latin-wght-normal.woff2") format("woff2-variations")}',
    ''
  ].join('\n'));
}

function rewriteText(filePath, text) {
  const threeModule = relativeFrom(filePath, path.join(outputRoot, 'vendor', 'three', 'build', 'three.module.js'));
  const threeAddons = relativeFrom(filePath, path.join(outputRoot, 'vendor', 'three', 'examples', 'jsm')) + '/';
  const fontCss = relativeFrom(filePath, path.join(outputRoot, 'vendor', 'fonts', 'pixelify.css'));
  let next = text
    .replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js', threeModule)
    .replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/', threeAddons)
    .replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm', threeAddons.slice(0, -1));

  next = next.replace(/<link\b[^>]*href=["']https:\/\/fonts\.googleapis\.com[^"']*["'][^>]*>/gi, '');
  next = next.replace(/<link\b[^>]*href=["']https:\/\/fonts\.gstatic\.com[^"']*["'][^>]*>/gi, '');
  if (next !== text && /Pixelify\+Sans|Pixelify Sans/.test(text) && filePath.endsWith('.html') && !next.includes('pixelify.css')) {
    next = next.replace(/<head([^>]*)>/i, '<head$1>\n<link rel="stylesheet" href="' + fontCss + '">');
  }
  return next;
}

function injectNative(filePath, html) {
  if (!filePath.endsWith('.html') && !filePath.endsWith('.htm')) return html;
  let next = html;
  const flag = '<script>window.META_GAMES_NATIVE=Object.freeze({platform:' + JSON.stringify(channel) + ',adsEnabled:false});<\/script>';
  if (!next.includes('META_GAMES_NATIVE')) {
    next = next.replace(/<head([^>]*)>/i, '<head$1>\n' + flag);
  }
  const dir = path.dirname(filePath);
  const stubTarget = path.join(dir, 'playgama-bridge.js');
  if (next.includes('playgama-bridge.js') || fs.existsSync(path.join(repoRoot, path.relative(outputRoot, dir), 'playgama-bridge.js'))) {
    fs.copyFileSync(path.join(projectRoot, 'runtime', 'no-ads-bridge.js'), stubTarget);
    if (!next.includes('playgama-bridge.js')) {
      next = next.replace(/<head([^>]*)>/i, '<head$1>\n<script src="playgama-bridge.js"><\/script>');
    }
  }
  return next;
}

function applyNativePatches() {
  const textExt = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json']);
  walkFiles(outputRoot, (filePath) => {
    if (!textExt.has(path.extname(filePath).toLowerCase())) return;
    const original = fs.readFileSync(filePath, 'utf8');
    let next = rewriteText(filePath, original);
    next = injectNative(filePath, next);
    if (next !== original) fs.writeFileSync(filePath, next);
  });

  for (const game of catalog.games) {
    const gameRoot = path.join(repoRoot, game.dir);
    if (fs.existsSync(path.join(gameRoot, 'playgama-bridge.js'))) {
      const dest = path.join(outputRoot, game.dir, 'playgama-bridge.js');
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(projectRoot, 'runtime', 'no-ads-bridge.js'), dest);
    }
  }
}

function injectCatalogCards(html) {
  const linked = new Set();
  for (const match of html.matchAll(/<a\b[^>]*class=["'][^"']*\bgame\b[^"']*["'][^>]*href=["']([^"']+)["']/gi)) {
    try {
      const url = new URL(match[1], 'https://metagames.invalid/meta-games/index.html');
      linked.add(decodeURIComponent(url.pathname).replace(/^\//, '').replace(/\/$/, ''));
    } catch { /* ignore malformed catalog hrefs in the bundled copy */ }
  }

  const extras = catalog.games.filter((game) => !linked.has(game.dir));
  let next = html;
  if (extras.length) {
    const cards = extras.map((game, index) => {
      const realm = String(linked.size + index + 1).padStart(2, '0');
      const title = game.title.replaceAll('"', '&quot;');
      return '<a class="game" href="../' + game.dir + '/" aria-label="Play ' + title + '"><div class="art veil"><div class="orb"></div><div class="spire"></div><div class="spire"></div></div><div class="game-content"><div class="game-tag">Realm ' + realm + ' · META GAMES</div><h3>' + title + '</h3><p class="game-desc">Local world packaged with this META GAMES build.</p><div class="game-foot"><span>Enter game</span><i aria-hidden="true">↗</i></div></div></a>';
    }).join('\n ');
    next = next.replace(/(<div class="games">[\s\S]*?)(\n <\/div>\n <footer class="bottom">)/, '$1\n ' + cards + '$2');
  }

  const count = catalog.games.length;
  next = next.replace(/Eleven self-hosted game entrypoints\. No Playgama redirect\./, count + ' self-hosted game entrypoints. No Playgama redirect.');
  next = next
    .replaceAll('href="../playgama-catalog/"', 'href="#worlds"')
    .replaceAll('Explore full catalog', 'Explore worlds')
    .replaceAll('Full catalog', 'Worlds')
    .replaceAll('directly on our own website.', 'directly in this app.')
    .replaceAll('All games launch under our GitHub Pages domain.', 'All games launch from this local package.');
  return next;
}

fs.rmSync(outputRoot, { recursive: true, force: true });
fs.mkdirSync(outputRoot, { recursive: true });
for (const rel of [...includes].sort()) {
  const source = path.join(repoRoot, rel);
  if (!fs.existsSync(source)) continue;
  copyDir(source, path.join(outputRoot, rel));
}

if (native) {
  vendorOfflineAssets();
  applyNativePatches();
}

const bundledIndex = path.join(outputRoot, 'meta-games', 'index.html');
let bundledHtml = fs.readFileSync(bundledIndex, 'utf8');
if (native) bundledHtml = injectCatalogCards(bundledHtml);
fs.writeFileSync(bundledIndex, bundledHtml);

fs.writeFileSync(path.join(outputRoot, 'index.html'), [
  '<!doctype html><html><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<meta name="theme-color" content="#050a12"></head>',
  '<body style="margin:0;background:#050a12">',
  '<script>location.replace("./meta-games/index.html");<\/script>',
  '</body></html>'
].join(''));

const channelDoc = {
  channel,
  adsEnabled: false,
  games: catalog.games.map((game) => game.dir),
  catalog
};
fs.writeFileSync(path.join(outputRoot, 'channel.json'), JSON.stringify(channelDoc, null, 2) + '\n');
fs.writeFileSync(path.join(outputRoot, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
if (native) {
  fs.writeFileSync(path.join(projectRoot, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
}

console.log('META GAMES ' + channel + ': packaged ' + catalog.games.length + ' games in ' + outputRoot);
