import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const platformsRoot = path.resolve(here, '..');
const repoRoot = path.resolve(platformsRoot, '..');

const SKIP_GAME_DIRS = new Set(['skin-trainer']);

function readTitle(indexPath, fallback) {
  try {
    const html = fs.readFileSync(indexPath, 'utf8');
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (match) return match[1].replace(/\s+/g, ' ').trim();
  } catch { /* keep fallback */ }
  return fallback;
}

function isInsideRepo(dir) {
  return dir === repoRoot || dir.startsWith(repoRoot + path.sep);
}

function resolveGameDir(href) {
  const url = new URL(href, 'https://metagames.invalid/meta-games/index.html');
  if (url.origin !== 'https://metagames.invalid') return null;
  const rel = decodeURIComponent(url.pathname).replace(/^\//, '').replace(/\/$/, '');
  if (!rel || rel.includes('..')) return null;
  const dir = path.resolve(repoRoot, rel);
  if (!isInsideRepo(dir) || dir === repoRoot) return null;
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
  if (!fs.existsSync(path.join(dir, 'index.html'))) return null;
  return rel.split(path.sep).join('/');
}

function catalogLinks() {
  const indexPath = path.join(repoRoot, 'meta-games', 'index.html');
  const html = fs.readFileSync(indexPath, 'utf8');
  const matches = [...html.matchAll(/<a\b[^>]*class=["'][^"']*\bgame\b[^"']*["'][^>]*href=["']([^"']+)["']/gi)];
  const dirs = [];
  for (const [, href] of matches) {
    const rel = resolveGameDir(href);
    if (rel) dirs.push(rel);
  }
  return dirs;
}

function scanChildGames(parentRel) {
  const parent = path.join(repoRoot, parentRel);
  if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) return [];
  const found = [];
  for (const name of fs.readdirSync(parent).sort()) {
    if (name.startsWith('.') || SKIP_GAME_DIRS.has(name)) continue;
    const rel = parentRel + '/' + name;
    const dir = path.join(repoRoot, rel);
    if (!fs.statSync(dir).isDirectory()) continue;
    if (!fs.existsSync(path.join(dir, 'index.html'))) continue;
    found.push(rel);
  }
  return found;
}

export function discoverGames() {
  const ordered = [];
  const seen = new Set();
  const add = (rel, source) => {
    if (!rel || seen.has(rel)) return;
    const indexPath = path.join(repoRoot, rel, 'index.html');
    if (!fs.existsSync(indexPath)) return;
    seen.add(rel);
    const id = rel.replaceAll('/', '-');
    ordered.push({
      id,
      title: readTitle(indexPath, id),
      dir: rel,
      entry: rel + '/index.html',
      source,
      steamEligible: true,
      androidEligible: true,
      rightsStatus: source === 'catalog' ? 'catalog-linked' : 'auto-discovered',
      botStatus: 'not-run'
    });
  };

  for (const rel of catalogLinks()) add(rel, 'catalog');
  for (const rel of scanChildGames('games')) add(rel, 'games');

  return ordered;
}

export function buildCatalog(options = {}) {
  const games = discoverGames().filter((game) => {
    if (options.channel === 'steam') return game.steamEligible;
    if (options.channel === 'google-play') return game.androidEligible;
    return true;
  });
  if (games.length === 0) throw new Error('No suitable games discovered for the native catalog');
  return {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    channel: options.channel || 'all',
    adsEnabled: false,
    games
  };
}

function writeCatalog(targetPath, catalog) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(catalog, null, 2) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const channel = process.argv[2] || 'all';
  const catalog = buildCatalog({ channel });
  writeCatalog(path.join(platformsRoot, 'catalog.json'), catalog);
  console.log('catalog: ' + catalog.games.length + ' games -> platforms/catalog.json');
}
