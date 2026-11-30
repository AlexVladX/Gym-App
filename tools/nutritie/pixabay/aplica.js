// PASUL 2: pune în aplicație fotografiile alese din planșe.
// Citește tools/nutritie/pixabay/alegeri.txt (o linie pe rețetă: idRețetă|idPixabay), descarcă fiecare poză,
// o decupează 4:3 la 800×600 WebP (calitate 80) în foto-retete/<idRețetă>.webp, adaugă sursa în
// tools/nutritie/foto-pixabay.js și regenerează nutritie-retete.js.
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
    await sharp(brut).rotate().resize(800, 600, { fit: 'cover', position: sharp.strategy.attention })
      .webp({ quality: 80 }).toFile(path.join(RADACINA, 'foto-retete', `${idReteta}.webp`));
    linii.push(`  ${JSON.stringify(idReteta)}: ${JSON.stringify(intrareFoto(p))},`);
    folosite.add(idPixabay);
    console.log(`${idReteta}: poza ${idPixabay} (${p.user})`);
  }
  if (!linii.length) { console.log('Nimic de aplicat.'); return; }
  const sfarsit = text.lastIndexOf('};');
  text = text.slice(0, sfarsit) + linii.join('\n') + '\n' + text.slice(sfarsit);
  fs.writeFileSync(fotoJs, text);
  execFileSync('node', [path.join(__dirname, '..', 'retete.js')], { stdio: 'inherit' });
  console.log(`${linii.length} fotografii adăugate.`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
