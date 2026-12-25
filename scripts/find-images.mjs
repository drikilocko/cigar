// Cherche sur Wikimedia Commons une VRAIE photo de chaque cigare (liens seulement, rien n'est téléchargé).
// Une photo n'est gardée que si le nom du fichier contient la marque ET la ligne du cigare.
// Usage : node scripts/find-images.mjs  →  écrit src/data/cigar-image-links.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://commons.wikimedia.org/w/api.php';
const UA = 'SeaCaveCatalog/1.0 (catalogue photo lookup)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');
const GENERIC = new Set(['no', 'de', 'la', 'el', 'y', 'the', 'serie', 'series', 'edicion', 'reserva', 'tubo', 'tubos']);

// Cigares : fiches détaillées + dictionnaire (toutes sources).
const cigars = [];
const cat = readFileSync(join(ROOT, 'src/data/catalog.ts'), 'utf8');
for (const m of cat.matchAll(/id: '([^']+)', brand: '([^']+)', line: '([^']+)'/g)) cigars.push({ id: m[1], brand: m[2].replace(/\\'/g, "'"), line: m[3].replace(/\\'/g, "'") });
for (const f of process.argv.includes('--all') ? ['catalog-world.ts', 'catalog-gen.ts'] : ['catalog-world.ts']) {
  let src = '';
  try { src = readFileSync(join(ROOT, 'src/data', f), 'utf8'); } catch { continue; }
  for (const raw of src.split('\n')) {
    const p = raw.trim().split('|');
    if (p.length === 11) cigars.push({ id: slug(`${p[0]} ${p[1]}`), brand: p[0], line: p[1] });
  }
}

async function api(params) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(`${API}?${new URLSearchParams({ format: 'json', ...params })}`, { headers: { 'User-Agent': UA } });
    const j = await r.json().catch(() => null);
    if (j && !j.error) return j;
    await sleep(1500 * (i + 1)); // cirrussearch-too-busy-error : on patiente
  }
  return null;
}

function matches(title, c) {
  const t = ` ${norm(title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''))} `;
  if (!t.includes(` ${norm(c.brand)} `) && !t.replace(/ /g, '').includes(norm(c.brand).replace(/ /g, ''))) return false;
  const tokens = norm(c.line).split(' ').filter((w) => w && !GENERIC.has(w));
  if (!tokens.length || !tokens.every((w) => t.includes(` ${w} `))) return false;
  // Ligne uniquement chiffrée (« No. 2 ») : le fichier doit parler d'un cigare.
  if (!tokens.some((w) => /[a-z]/.test(w)) && !/ (cigar|cigars|cigare|cigares|puro|puros|habano|habanos|zigarre) /.test(t)) return false;
  return !/ (island|eiland|isola|ile|beach|ship|boat|street|church|castle) /.test(t);
}

const CACHE = join(ROOT, '.gen-cache', 'images.json');
mkdirSync(dirname(CACHE), { recursive: true });
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}; // id → lien ou null (déjà cherché)
const save = () => {
  writeFileSync(CACHE, JSON.stringify(cache));
  const out = Object.fromEntries(Object.entries(cache).filter(([, v]) => v));
  writeFileSync(
    join(ROOT, 'src/data/cigar-image-links.ts'),
    `// Généré par scripts/find-images.mjs — liens vers de vraies photos du cigare (Wikimedia Commons, licences libres).\nexport type CigarImageLink = { url: string; sourceUrl: string; license: string; author: string };\nexport const CIGAR_IMAGE_LINKS: Record<string, CigarImageLink> = ${JSON.stringify(out, null, 1)};\n`,
  );
  return out;
};

async function find(c) {
  const s = await api({ action: 'query', list: 'search', srnamespace: '6', srlimit: '10', srsearch: `filetype:bitmap ${c.brand} ${c.line}` });
  if (!s) return undefined; // Commons indisponible : on retentera au prochain lancement
  const hit = (s.query?.search ?? []).map((x) => x.title).find((t) => matches(t, c));
  if (!hit) return null;
  const info = await api({ action: 'query', titles: hit, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '640' });
  const ii = Object.values(info?.query?.pages ?? {})[0]?.imageinfo?.[0];
  if (!ii?.thumburl) return undefined;
  const meta = ii.extmetadata ?? {};
  console.log(`✓ ${c.brand} ${c.line} → ${hit}`);
  return {
    url: ii.thumburl,
    sourceUrl: ii.descriptionurl,
    license: meta.LicenseShortName?.value ?? 'Wikimedia Commons',
    author: (meta.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 80) || 'Wikimedia Commons',
  };
}

const todo = cigars.filter((c) => !(c.id in cache));
let done = 0;
async function worker() {
  while (todo.length) {
    const c = todo.shift();
    const r = await find(c);
    if (r !== undefined) cache[c.id] = r;
    if (++done % 25 === 0) { save(); console.log(`… ${done}/${done + todo.length}`); }
    await sleep(250);
  }
}
await Promise.all([worker(), worker()]);
const out = save();
console.log(`\n${Object.keys(out).length} photos trouvées sur ${cigars.length} cigares`);
