// Funcții comune pentru cauta.js și aplica.js (API Pixabay, rețetele fără fotografie).
const fs = require('fs');
const path = require('path');

const RADACINA = path.join(__dirname, '..', '..', '..');
const CHEIE = process.env.PIXABAY_API_KEY;

function reteteFaraFoto() {
  const text = fs.readFileSync(path.join(RADACINA, 'nutritie-retete.js'), 'utf8');
  const RETETE = new Function(text.replace(/^const RETETE_BAZA/m, 'var RETETE_BAZA') + '\nreturn RETETE_BAZA;')();
  return RETETE.filter(r => !r.foto);
}

// ID-urile Pixabay deja folosite (aceeași poză nu se folosește la două rețete).
function idPixabayFolosite() {
  delete require.cache[require.resolve('../foto-pixabay.js')];
  const FOTO = require('../foto-pixabay.js');
  return new Set(Object.values(FOTO).map(v => String(v[0])));
}

// params: obiect cu parametri de căutare (q, id, per_page …). Întoarce lista „hits”.
// Pixabay permite cel mult 100 de cereri pe minut: între cereri se așteaptă 0,8 s, iar la „prea multe cereri” (429)
// se așteaptă până se eliberează limita (antetul X-RateLimit-Reset), de până la 6 ori.
let ultimaCerere = 0;
const asteapta = ms => new Promise(s => setTimeout(s, ms));
async function apiPixabay(params) {
  if (!CHEIE) throw new Error('Lipsește cheia: secretul PIXABAY_API_KEY nu e setat în GitHub.');
  const qs = new URLSearchParams({ key: CHEIE, image_type: 'photo', safesearch: 'true', ...params });
  for (let incercare = 1; incercare <= 6; incercare++) {
    const pauza = ultimaCerere + 800 - Date.now();
    if (pauza > 0) await asteapta(pauza);
    ultimaCerere = Date.now();
    const r = await fetch('https://pixabay.com/api/?' + qs);
    if (r.ok) return (await r.json()).hits || [];
    if (r.status === 429 || r.status >= 500) {
      const reset = Number(r.headers.get('x-ratelimit-reset'));
      const ms = (reset > 0 ? reset + 2 : 20 * incercare) * 1000;
      console.log(`  Pixabay: ${r.status}, aștept ${Math.round(ms / 1000)} s`);
      await asteapta(ms);
      continue;
    }
    throw new Error(`Pixabay a răspuns ${r.status}: ${await r.text()}`);
  }
  throw new Error('Pixabay nu răspunde.');
}

async function descarca(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Descărcare eșuată ${r.status}: ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

// Din datele Pixabay: [id, pagina, autor, pagina autorului] — formatul din tools/nutritie/foto-pixabay.js.
function intrareFoto(h) {
  return [String(h.id), h.pageURL, h.user, `https://pixabay.com/users/${h.user}-${h.user_id}/`];
}

module.exports = { RADACINA, reteteFaraFoto, idPixabayFolosite, apiPixabay, descarca, intrareFoto };
