// PASUL 1: caută pe Pixabay variante pentru fiecare rețetă fără fotografie și face planșe de ales.
// Rezultat (în folderul pixabay-rezultate/): candidati.json + plansa-01.jpg, plansa-02.jpg …
// Pe fiecare planșă: câte 6 rețete, fiecare cu până la 8 variante numerotate 1–8, pe un rând.
// Rulare: PIXABAY_API_KEY=... node tools/nutritie/pixabay/cauta.js   (are nevoie de pachetul „sharp”)
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { RADACINA, reteteFaraFoto, idPixabayFolosite, apiPixabay, descarca } = require('./comun.js');
const INTEROGARI = require('./interogari.js');

const IESIRE = path.join(RADACINA, 'pixabay-rezultate');
const VARIANTE = 8, COLOANE = 8, RANDURI = 6, W = 240, H = 180, ETICHETA = 260, SPATIU = 8;

const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

async function main() {
  fs.mkdirSync(IESIRE, { recursive: true });
  const folosite = idPixabayFolosite();
  const retete = reteteFaraFoto();
  const candidati = {};
  for (const r of retete) {
    const cautari = [].concat(INTEROGARI[r.id] || r.nume);
    const q = cautari.join(' / ');
    // variantele se iau pe rând din fiecare căutare (1 din prima, 1 din a doua …), fără duplicate și fără poze deja folosite
    const liste = [];
    for (const qq of cautari) liste.push(await apiPixabay({ q: qq.slice(0, 100), orientation: 'horizontal', per_page: '20' }));
    const vazute = new Set(), variante = [];
    for (let i = 0; i < 20 && variante.length < VARIANTE; i++)
      for (const l of liste) {
        const h = l[i];
        if (h && variante.length < VARIANTE && !folosite.has(String(h.id)) && !vazute.has(h.id)) { vazute.add(h.id); variante.push(h); }
      }
    candidati[r.id] = { nume: r.nume, cautare: q, variante: variante.map(h => ({
      id: h.id, etichete: h.tags, autor: h.user, pagina: h.pageURL, mic: h.webformatURL })) };
    console.log(`${r.id}: ${variante.length} variante (${q})`);
  }
  fs.writeFileSync(path.join(IESIRE, 'candidati.json'), JSON.stringify(candidati, null, 1));

  const ids = Object.keys(candidati);
  const latime = ETICHETA + COLOANE * (W + SPATIU);
  const randuriReteta = id => Math.max(1, Math.ceil(candidati[id].variante.length / COLOANE));
  for (let s = 0; s * RANDURI < ids.length; s++) {
    const bucata = ids.slice(s * RANDURI, (s + 1) * RANDURI);
    const inaltime = bucata.reduce((s, id) => s + randuriReteta(id), 0) * (H + SPATIU);
    let yUrm = 0;
    const straturi = [];
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${latime}" height="${inaltime}">`;
    for (const [i, id] of bucata.entries()) {
      const y = yUrm; yUrm += randuriReteta(id) * (H + SPATIU);
      const c = candidati[id];
      svg += `<text x="10" y="${y + 30}" font-family="sans-serif" font-size="17" font-weight="bold" fill="#111">${esc(id)}</text>`;
      const cuvinte = c.nume.split(' '); let linie = '', ly = y + 60;
      for (const w of cuvinte) { if ((linie + ' ' + w).length > 26) { svg += `<text x="10" y="${ly}" font-family="sans-serif" font-size="16" fill="#333">${esc(linie)}</text>`; ly += 21; linie = w; } else linie = linie ? linie + ' ' + w : w; }
      svg += `<text x="10" y="${ly}" font-family="sans-serif" font-size="16" fill="#333">${esc(linie)}</text>`;
      for (const [j, v] of c.variante.entries()) {
        const x = ETICHETA + (j % COLOANE) * (W + SPATIU);
        const yv = y + Math.floor(j / COLOANE) * (H + SPATIU);
        try {
          const img = await sharp(await descarca(v.mic)).resize(W, H, { fit: 'cover' }).toBuffer();
          straturi.push({ input: img, left: x, top: yv });
        } catch (e) { console.log(`  nu s-a putut descărca ${v.id}: ${e.message}`); }
        svg += `<rect x="${x + 4}" y="${yv + 4}" width="44" height="34" rx="6" fill="#000" fill-opacity=".75"/>` +
          `<text x="${x + 21}" y="${yv + 29}" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="#fff">${j + 1}</text>`;
      }
    }
    svg += '</svg>';
    straturi.push({ input: Buffer.from(svg), left: 0, top: 0 });
    const fisier = path.join(IESIRE, `plansa-${String(s + 1).padStart(2, '0')}.jpg`);
    await sharp({ create: { width: latime, height: inaltime, channels: 3, background: '#f4f1ec' } })
      .composite(straturi).jpeg({ quality: 78 }).toFile(fisier);
    console.log('scris', path.basename(fisier));
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
