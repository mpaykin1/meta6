import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const args = process.argv.slice(2);

function argValue(name, fallback) {
  const index = args.indexOf(name);
  if (index >= 0 && args[index + 1]) return path.resolve(projectRoot, args[index + 1]);
  return fallback;
}

const wwwRoot = argValue('--www', path.join(projectRoot, 'dist', 'www'));
const unpackedRoot = args.includes('--unpacked')
  ? argValue('--unpacked', path.join(projectRoot, 'release', 'win-unpacked'))
  : null;

const failures = [];
function fail(message) { failures.push(message); }
function mustExist(filePath, label) {
  if (!fs.existsSync(filePath)) fail('missing ' + label + ': ' + filePath);
}

mustExist(wwwRoot, 'web bundle');
mustExist(path.join(wwwRoot, 'channel.json'), 'channel.json');
mustExist(path.join(wwwRoot, 'catalog.json'), 'catalog.json');
mustExist(path.join(wwwRoot, 'meta-games', 'index.html'), 'catalog page');
mustExist(path.join(wwwRoot, 'vendor', 'three', 'build', 'three.module.js'), 'vendored Three.js');
mustExist(path.join(wwwRoot, 'vendor', 'fonts', 'pixelify.css'), 'vendored fonts');

let channel = {};
let catalog = { games: [] };
try { channel = JSON.parse(fs.readFileSync(path.join(wwwRoot, 'channel.json'), 'utf8')); }
catch { fail('channel.json is not valid JSON'); }
try { catalog = JSON.parse(fs.readFileSync(path.join(wwwRoot, 'catalog.json'), 'utf8')); }
catch { fail('catalog.json is not valid JSON'); }

if (channel.channel !== 'steam') fail('expected steam channel, got ' + channel.channel);
if (channel.adsEnabled !== false) fail('adsEnabled must be false');
if (!Array.isArray(catalog.games) || catalog.games.length === 0) fail('catalog has no games');

for (const game of catalog.games || []) {
  mustExist(path.join(wwwRoot, game.entry), 'game entry ' + game.entry);
  const html = fs.existsSync(path.join(wwwRoot, game.entry))
    ? fs.readFileSync(path.join(wwwRoot, game.entry), 'utf8')
    : '';
  if (html && !html.includes('META_GAMES_NATIVE')) fail('native flag missing in ' + game.entry);
}

const catalogHtml = fs.existsSync(path.join(wwwRoot, 'meta-games', 'index.html'))
  ? fs.readFileSync(path.join(wwwRoot, 'meta-games', 'index.html'), 'utf8')
  : '';
for (const game of catalog.games || []) {
  if (catalogHtml && !catalogHtml.includes('../' + game.dir + '/')) {
    fail('catalog page does not link ' + game.dir);
  }
}

const banned = [
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'googlesyndication.com',
  'doubleclick.net',
  'api.playgama.com'
];
const textExt = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json']);

function walk(root) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && textExt.has(path.extname(entry.name).toLowerCase())) {
      const text = fs.readFileSync(full, 'utf8');
      const rel = path.relative(wwwRoot, full);
      if (entry.name === 'playgama-bridge.js' && /showRewarded|api\.playgama\.com|googlesyndication/.test(text) && !text.includes("id: 'meta-games'")) {
        fail('Playgama ads SDK still packaged: ' + rel);
      }
      if (rel.startsWith('vendor' + path.sep)) continue;
      for (const token of banned) {
        if (text.includes(token) && !rel.endsWith('audio/manifest.json')) {
          fail(rel + ' still references ' + token);
        }
      }
    }
  }
}
if (fs.existsSync(wwwRoot)) walk(wwwRoot);

if (unpackedRoot) {
  mustExist(unpackedRoot, 'SteamPipe folder');
  const exeCandidates = ['META GAMES.exe', 'META GAMES'];
  if (!exeCandidates.some((name) => fs.existsSync(path.join(unpackedRoot, name)))) {
    fail('unpacked build has no META GAMES executable');
  }
  mustExist(path.join(unpackedRoot, 'resources', 'web', 'meta-games', 'index.html'), 'packaged catalog');
  mustExist(path.join(unpackedRoot, 'resources', 'app.asar'), 'app.asar');
  const portable = fs.readdirSync(path.join(projectRoot, 'release')).filter((name) => name.endsWith('.exe') && !name.includes('win-unpacked'));
  if (portable.length) fail('portable exe should not be the SteamPipe deliverable: ' + portable.join(', '));
}

if (failures.length) {
  console.error('Steam pack verification failed:');
  for (const item of failures) console.error(' - ' + item);
  process.exit(1);
}

console.log('Steam pack verification passed: ' + catalog.games.length + ' games, ads off, offline bundle' + (unpackedRoot ? ', unpacked dir ready' : ''));
