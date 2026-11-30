// PASUL 2: pune în aplicație fotografiile alese din planșe.
// Citește tools/nutritie/pixabay/alegeri.txt (o linie pe rețetă: idRețetă|idPixabay), descarcă fiecare poză,
// o decupează 4:3 la 800×600 WebP (calitate 80) în foto-retete/<idRețetă>.webp, adaugă sursa în
// tools/nutritie/foto-pixabay.js, regenerează nutritie-retete.js și crește versiunea aplicației.
// Rulare: PIXABAY_API_KEY=... node tools/nutritie/pixabay/aplica.js   (are nevoie de pachetul „sharp”)
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { execFileSync } = require('child_process');
const { RADACINA, reteteFaraFoto, idPixabayFolosite, apiPixabay, descarca, intrareFoto } = require('./comun.js');

async function main() {
  const alegeri = fs.readFileSync(path.join(__dirname, 'alegeri.txt'), 'utf8').split('\n')
    .map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split('|').map(s => s.trim()));
  const fara = new Set(reteteFaraFoto().map(r => r.id));
  const folosite = idPixabayFolosite();
  const fotoJs = path.join(__dirname, '..', 'foto-pixabay.js');
  let text = fs.readFileSync(fotoJs, 'utf8');
  const linii = [];
  for (const [idReteta, idPixabay] of alegeri) {
    if (!fara.has(idReteta)) { console.log(`sar peste ${idReteta}: are deja fotografie sau nu există`); continue; }
    if (!/^\d+$/.test(idPixabay || '')) { console.log(`sar peste ${idReteta}: fără fotografie aleasă`); continue; }
    if (folosite.has(idPixabay)) { console.log(`sar peste ${idReteta}: poza ${idPixabay} e deja folosită`); continue; }
    const [p] = await apiPixabay({ id: idPixabay });
    if (!p) { console.log(`sar peste ${idReteta}: poza ${idPixabay} nu mai există pe Pixabay`); continue; }
    const brut = await descarca(p.largeImageURL);
    // WebP calitate 80; dacă fișierul trece de 140 KB (testele cer sub 150 KB), scade calitatea până încape.
    const decupat = await sharp(brut).rotate().resize(800, 600, { fit: 'cover', position: sharp.strategy.attention }).toBuffer();
    let calitate = 80, webp;
    do { webp = await sharp(decupat).webp({ quality: calitate }).toBuffer(); calitate -= 5; } while (webp.length > 140 * 1024 && calitate >= 20);
    fs.writeFileSync(path.join(RADACINA, 'foto-retete', `${idReteta}.webp`), webp);
    linii.push(`  ${JSON.stringify(idReteta)}: ${JSON.stringify(intrareFoto(p))},`);
    folosite.add(idPixabay);
    console.log(`${idReteta}: poza ${idPixabay} (${p.user})`);
  }
  if (!linii.length) { console.log('Nimic de aplicat.'); return; }
  const sfarsit = text.lastIndexOf('};');
  text = text.slice(0, sfarsit) + linii.join('\n') + '\n' + text.slice(sfarsit);
  fs.writeFileSync(fotoJs, text);
  execFileSync('node', [path.join(__dirname, '..', 'retete.js')], { stdio: 'inherit' });
  // Versiune nouă a aplicației (sw.js, index.html, styles.css), ca telefoanele să încarce rețetele și pozele noi.
  const sw = path.join(RADACINA, 'sw.js'), html = path.join(RADACINA, 'index.html'), css = path.join(RADACINA, 'styles.css');
  const veche = /const VERSIUNE = '(\d+)';/.exec(fs.readFileSync(sw, 'utf8'))[1], noua = String(Number(veche) + 1);
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(`const VERSIUNE = '${veche}';`, `const VERSIUNE = '${noua}';`));
  fs.writeFileSync(html, fs.readFileSync(html, 'utf8').split(`?v=${veche}`).join(`?v=${noua}`).replace(`data-versiune="${veche}"`, `data-versiune="${noua}"`));
  fs.writeFileSync(css, fs.readFileSync(css, 'utf8').replace(`--versiune-css: "${veche}"`, `--versiune-css: "${noua}"`));
  console.log(`Versiunea aplicației: ${veche} → ${noua}`);
  try { execFileSync('git', ['add', sw, html, css], { stdio: 'ignore' }); } catch { /* rulat în afara unui depozit git */ }
  console.log(`${linii.length} fotografii adăugate.`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
