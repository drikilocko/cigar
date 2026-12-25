// Génère le dictionnaire étendu (src/data/catalog-gen.ts) en demandant à Gemini, marque par marque,
// les cigares réellement commercialisés. Usage : node scripts/gen-world.mjs
// Reprise : les réponses déjà obtenues sont gardées dans .gen-cache/ (ignoré par git).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(join(ROOT, '.env')); } catch {}
const KEY = process.env.GEMINI_API_KEY;
const { claudeJson, hasClaude, CLAUDE_MODEL } = await import('../server/claude-core.mjs');
if (!KEY && !hasClaude()) { console.error('Ni GEMINI_API_KEY ni ANTHROPIC_API_KEY dans .env'); process.exit(1); }
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const CACHE = join(ROOT, '.gen-cache');
mkdirSync(CACHE, { recursive: true });

const BRANDS = `Cohiba|Montecristo|Romeo y Julieta|Partagás|Hoyo de Monterrey|H. Upmann|Bolívar|Trinidad|Punch|Ramón Allones|Juan López|Por Larrañaga|Quai d'Orsay|Vegas Robaina|Vegueros|Cuaba|San Cristóbal de La Habana|José L. Piedra|Diplomáticos|Saint Luis Rey|El Rey del Mundo|Sancho Panza|Fonseca|La Gloria Cubana|Quintero|Rafael González|Belinda|Troya|Arturo Fuente|Padrón|Oliva|My Father|Tatuaje|Drew Estate|Liga Privada|Undercrown|Herrera Esteli|Plasencia|Rocky Patel|Davidoff|Avo|Zino|Ashton|La Aroma de Cuba|La Flor Dominicana|E.P. Carrillo|Perdomo|Joya de Nicaragua|Alec Bradley|CAO|Gurkha|Aganorsa Leaf|AJ Fernandez|San Lotano|Warped|Crowned Heads|Dunbarton Tobacco & Trust|Foundation|Illusione|Camacho|Brick House|Kristoff|Diesel|Southern Draw|Villiger|Balmoral|Nub|Cuban Crafters|Don Tomás|Te-Amo|Casa Magna|Leaf by Oscar|Macanudo|Punch (non cubain)|Hoyo de Monterrey (Honduras)|Montecristo (non cubain)|Romeo y Julieta (non cubain)|H. Upmann (non cubain)|Partagás (non cubain)|Cohiba (non cubain)|La Gloria Cubana (non cubain)|Arturo Fuente Opus X|Fuente Fuente OpusX|Don Pepin Garcia|Garcia y Garcia|Jaime Garcia|Flor de las Antillas|Eiroa|CLE|Asylum|Espinosa|Murcielago|Laranja|La Palina|Room101|Ozgener|Fratello|Black Label Trading Company|Viaje|Caldwell|Ferio Tego|Matilde|Arturo Fuente Hemingway|Cain|Nat Sherman|Ramon Bueso|Romeo by Romeo y Julieta|Toraño|Carlos Torano|Hiram & Solomon|Kristoff|Montecristo Espada|Rocky Patel Decade|Saint Lucia|Sobremesa|Steve Saka|Mi Querida|Muestra de Saka|Tabernacle|Highclere Castle|The Tabernacle|Cohiba Weller|Bespoke|Cusano|Don Diego|Dominican Estates|Esteban Carreras|Fonseca (Dominicain)|H. Upmann Vintage Cameroon|Hamlet Paredes|Inch|JR Cigars|La Galera|La Instructora|Lars Tetens|Lampert|Lost & Found|Mombacho|Nica Rustica|Oscar Valladares|Partagas 1845|Quorum|Regius|Señorial|Tatiana|Torch|Umbagog|Vegafina|Zino Platinum|Guantanamera|Siboney|Dunhill|Bossner|Principes|Plasencia Reserva Original|Pinar del Rio|Kafie 1901|Kaizen|Leccia Tobacco|Room 101|Rojas|Sindicato|Smoke Inn|Tabacalera Palma|Charles Fairmorn|Gran Habano|Isla del Sol|Java|Acid|Kentucky Fire Cured|Swisher Sweets|Backwoods|Dutch Masters|Black & Mild|Romeo y Julieta Reserva Real`
  .split('|').map((s) => s.trim()).filter(Boolean);

const VITOLAS = ['Robusto', 'Corona', 'Petit Corona', 'Churchill', 'Toro', 'Lancero', 'Torpedo', 'Belicoso', 'Perfecto', 'Gordo', 'Lonsdale', 'Panatela'];
const CC = ['CU', 'DO', 'NI', 'HN', 'MX', 'US', 'BR', 'EC', 'CM', 'ID', 'CR', 'PA', 'PH', 'DE', 'CH', 'NL'];
const SHADES = ['C', 'N', 'CC', 'CO', 'CM', 'M', 'O'];
const STR = ['L', 'LM', 'M', 'MC', 'F'];
const FL = ['ce', 'cu', 'ca', 'cc', 'po', 'ep', 'te', 'no', 'cr', 'mi', 'ag', 'fs', 'va', 'km', 'bo', 'fl'];

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      brand: { type: 'string', description: 'nom commercial de la marque, sans « (non cubain) »' },
      line: { type: 'string', description: 'ligne + nom du format, ex. « Serie D No. 4 »' },
      vitola: { type: 'string', enum: VITOLAS },
      lengthIn: { type: 'number' },
      ringGauge: { type: 'integer' },
      country: { type: 'string', enum: CC },
      wrapper: { type: 'string', description: 'origine/variété de la cape, en français, court' },
      shade: { type: 'string', enum: SHADES },
      strength: { type: 'string', enum: STR },
      flavors: { type: 'array', items: { type: 'string', enum: FL } },
      priceEur: { type: 'number', description: 'prix public indicatif à l’unité en euros' },
    },
    required: ['brand', 'line', 'vitola', 'lengthIn', 'ringGauge', 'country', 'wrapper', 'shade', 'strength', 'flavors', 'priceEur'],
  },
};

const PROMPT = (brand) => `Liste les cigares premium réellement commercialisés sous la marque « ${brand} » : toutes les lignes et tous les formats connus (jusqu'à 60), en écrivant les noms exactement comme sur la bague ou la boîte.
N'invente aucun cigare : si tu n'es pas sûr qu'un format existe, ne le mets pas. Pas de cigarillos aromatisés sauf si la marque n'a que ça.
Codes teinte : C Claro, N Natural, CC Colorado Claro, CO Colorado, CM Colorado Maduro, M Maduro, O Oscuro.
Codes force : L Légère, LM Légère-Moyenne, M Moyenne, MC Moyenne-Corsée, F Corsée.
Codes arômes (2 à 3) : ce cèdre, cu cuir, ca café, cc cacao, po poivre, ep épices, te terre, no noisette, cr crème, mi miel, ag agrumes, fs fruits secs, va vanille, km caramel, bo boisé, fl floral.
Format : choisis la famille la plus proche dans la liste. Pays : code du pays de fabrication.`;

let quotaHit = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function ask(brand) {
  const file = join(CACHE, `${slug(brand)}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  if (quotaHit || !KEY) {
    // Relais Claude : même consigne, même schéma (enveloppé dans un objet).
    const out = await claudeJson({
      system: 'Tu es un expert du cigare premium. Réponds uniquement avec des cigares réellement commercialisés.',
      content: PROMPT(brand),
      schema: { type: 'object', additionalProperties: false, required: ['cigars'], properties: { cigars: { ...SCHEMA, items: { ...SCHEMA.items, additionalProperties: false } } } },
      maxTokens: 12000,
    });
    const list = out.cigars ?? [];
    writeFileSync(file, JSON.stringify(list));
    return list;
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: PROMPT(brand) }] }],
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, temperature: 0.1, thinkingConfig: { thinkingLevel: 'low' } },
      }),
    });
    const body = await r.json().catch(() => ({}));
    if (r.status === 429 && /quota/i.test(body?.error?.message ?? '')) {
      quotaHit = true;
      if (hasClaude()) { console.log(`Quota Gemini épuisé : Claude (${CLAUDE_MODEL}) prend le relais.`); return ask(brand); }
      throw new Error('quota Gemini épuisé pour aujourd’hui');
    }
    if (r.status === 429 || r.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
    if (!r.ok) throw new Error(`${brand}: ${r.status} ${body?.error?.message ?? ''}`);
    const text = (body.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
    const list = JSON.parse(text);
    writeFileSync(file, JSON.stringify(list));
    return list;
  }
  throw new Error(`${brand}: trop de tentatives`);
}

const clean = (s) => String(s ?? '').replace(/[|`\n\r]/g, ' ').replace(/\s+/g, ' ').trim();
function row(c) {
  const brand = clean(c.brand).replace(/\s*\((non cubain|honduras|dominicain)\)\s*/i, '');
  const line = clean(c.line);
  const len = Number(c.lengthIn), ring = Number(c.ringGauge), price = Number(c.priceEur);
  const flavors = (c.flavors ?? []).filter((f) => FL.includes(f)).slice(0, 3);
  if (!brand || !line || line.length > 60) return null;
  if (!VITOLAS.includes(c.vitola) || !CC.includes(c.country) || !SHADES.includes(c.shade) || !STR.includes(c.strength)) return null;
  if (!(len >= 2.5 && len <= 10) || !(ring >= 20 && ring <= 80) || !(price > 0 && price < 500) || !flavors.length) return null;
  return [brand, line, c.vitola, Math.round(len * 100) / 100, ring, c.country, clean(c.wrapper).slice(0, 50) || '—', c.shade, c.strength, flavors.join(','), Math.round(price * 100) / 100].join('|');
}

// Ids déjà présents (fiches détaillées + dictionnaire écrit à la main).
const known = new Set();
const catalog = readFileSync(join(ROOT, 'src/data/catalog.ts'), 'utf8');
for (const m of catalog.matchAll(/id: '([^']+)'/g)) known.add(m[1]);
for (const raw of readFileSync(join(ROOT, 'src/data/catalog-world.ts'), 'utf8').split('\n')) {
  const f = raw.trim().split('|');
  if (f.length === 11) known.add(slug(`${f[0]} ${f[1]}`));
}

const rows = [];
let bad = 0, dup = 0, fail = 0;
const queue = [...BRANDS];
async function worker() {
  while (queue.length && !(quotaHit && !hasClaude())) {
    const brand = queue.shift();
    try {
      const list = await ask(brand);
      for (const c of Array.isArray(list) ? list : []) {
        const r = row(c);
        if (!r) { bad++; continue; }
        const id = slug(r.split('|').slice(0, 2).join(' '));
        if (known.has(id)) { dup++; continue; }
        known.add(id);
        rows.push(r);
      }
      process.stdout.write(`✓ ${brand} (${rows.length})\n`);
    } catch (e) {
      fail++;
      process.stdout.write(`✗ ${e.message}\n`);
    }
  }
}
await Promise.all([worker(), worker(), worker()]);

if (quotaHit && !hasClaude()) {
  console.log(`\nQuota Gemini épuisé : ${queue.length} marques restantes. Les réponses déjà reçues sont gardées ; relancez demain, le script reprendra là où il s'est arrêté.`);
  process.exit(2);
}
rows.sort((a, b) => a.localeCompare(b, 'fr'));
writeFileSync(
  join(ROOT, 'src/data/catalog-gen.ts'),
  `// Généré par scripts/gen-world.mjs (Gemini, fiches indicatives). Ne pas modifier à la main : relancer le script.\n// Même format que catalog-world.ts.\nexport const GEN_ROWS = \`\n${rows.join('\n')}\n\`;\n`,
);
console.log(`\n${rows.length} cigares ajoutés · ${dup} doublons ignorés · ${bad} lignes invalides · ${fail} marques en échec`);
