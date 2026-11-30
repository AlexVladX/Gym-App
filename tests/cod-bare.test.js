// Etapa 7, funcția 4: codul de bare (aplicația și funcția de pe server).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const C = require('../cod-bare.js');
const server = () => import(pathToFileURL(path.join(__dirname, '../supabase/functions/scanare/logica.js')).href);

test('validarea codurilor: cifra de control EAN-13, EAN-8, UPC-A, UPC-E (cu conversia în UPC-A)', () => {
  assert.deepEqual(C.valideazaCod('4006381333931'), { valid: true, cod: '4006381333931', format: 'EAN-13', variante: ['4006381333931'] });
  assert.equal(C.valideazaCod('4006381333932').valid, false);
  assert.match(C.valideazaCod('4006381333932').motiv, /cifra de control/i);
  assert.equal(C.valideazaCod('96385074').format, 'EAN-8');
  const upc = C.valideazaCod('036000291452');
  assert.equal(upc.format, 'UPC-A');
  assert.deepEqual(upc.variante, ['036000291452', '0036000291452'], 'UPC-A se caută și ca EAN-13 (cu 0 în față)');
  assert.equal(C.upcEInUpcACod('04252614'), '042100005264');
  const e = C.valideazaCod('04252614');
  assert.equal(e.format, 'UPC-E');
  assert.ok(e.variante.includes('042100005264'));
  assert.equal(C.valideazaCod(' 4006 3813 3393 1 ').valid, true, 'spațiile se ignoră');
  assert.match(C.valideazaCod('12345').motiv, /8, 12 sau 13/);
  assert.match(C.valideazaCod('abc').motiv, /doar cifre/);
  assert.equal(C.valideazaCod('').valid, false);
});

test('găsirea locală după cod (și cu/ fără 0 în față)', () => {
  const alimente = [{ id: 'u-1', nume: 'Iaurt', cod: '0036000291452' }, { id: 'u-2', nume: 'Fără cod' }, { id: 'u-3', nume: 'Biscuiți', cod: '4006381333931' }];
  assert.equal(C.gasesteAlimentDupaCod(alimente, C.valideazaCod('4006381333931')).id, 'u-3');
  assert.equal(C.gasesteAlimentDupaCod(alimente, C.valideazaCod('036000291452')).id, 'u-1', 'UPC-A salvat ca EAN-13');
  assert.equal(C.gasesteAlimentDupaCod(alimente, C.valideazaCod('96385074')), null);
  assert.equal(C.gasesteAlimentDupaCod(alimente, C.valideazaCod('123')), null);
});

const produs = (nutr, extra = {}) => ({ code: '5941234567890', product_name: 'Iaurt grecesc', brands: 'Olympus, Altă marcă', quantity: '400 g', serving_quantity: 150, nutriments: nutr, ...extra });

test('Open Food Facts → aliment: nume în română, marcă, ambalaj, porție, valori la 100 g', () => {
  const p = C.produsDinOFF(produs({ 'energy-kcal_100g': 97, 'proteins_100g': 9, 'carbohydrates_100g': 4, 'fat_100g': 5, 'fiber_100g': 0, 'energy-kcal_serving': 145.5 }, { product_name_ro: 'Iaurt grecesc 10%' }), { preluat: '2026-11-28' });
  assert.equal(p.nume, 'Iaurt grecesc 10%');
  assert.equal(p.marca, 'Olympus');
  assert.equal(p.ambalajGrame, 400);
  assert.equal(p.portieGrame, 150);
  assert.deepEqual([p.per100.kcal, p.per100.proteine, p.per100.carbohidrati, p.per100.grasimi], [97, 9, 4, 5]);
  assert.equal(p.complet, true);
  assert.deepEqual(p.avertizari, []);
  assert.equal(p.perPortie.kcal, 145.5);
  assert.equal(p.url, 'https://world.openfoodfacts.org/product/5941234567890');
});

test('Open Food Facts: valori în kJ, câmpuri lipsă, valori absurde', () => {
  const kj = C.produsDinOFF(produs({ 'energy-kj_100g': 406, 'proteins_100g': 9, 'carbohydrates_100g': 4, 'fat_100g': 5 }));
  assert.equal(kj.per100.kcal, 97);
  assert.ok(kj.avertizari.some(a => /din kJ/.test(a)));
  assert.equal(kj.complet, true);
  const lipsa = C.produsDinOFF(produs({ 'energy-kcal_100g': 97, 'proteins_100g': 9 }));
  assert.equal(lipsa.complet, false);
  assert.ok(lipsa.avertizari.some(a => /Lipsesc carbohidrații, grăsimile/.test(a)));
  const absurd = C.produsDinOFF(produs({ 'energy-kcal_100g': 900, 'proteins_100g': 9, 'carbohydrates_100g': 4, 'fat_100g': 5 }));
  assert.equal(absurd.complet, false, 'caloriile nu se potrivesc cu macronutrienții');
  assert.ok(absurd.avertizari.some(a => /nu se potrivesc/.test(a)));
  const faraNume = C.produsDinOFF({ code: '4006381333931', nutriments: {} });
  assert.equal(faraNume.nume, '');
  assert.ok(faraNume.avertizari.some(a => /nu are nume/.test(a)));
  assert.equal(C.cantitateAmbalaj({ quantity: '1,5 kg' }), 1500);
  assert.equal(C.cantitateAmbalaj({ quantity: '33 cl' }), 330);
  assert.equal(C.cantitateAmbalaj({ product_quantity: 250, product_quantity_unit: 'g' }), 250);
  assert.equal(C.cantitateAmbalaj({}), null);
});

test('alimentul salvat are codul; a doua scanare îl găsește local, cu aceleași valori', () => {
  const p = C.produsDinOFF(produs({ 'energy-kcal_100g': 97, 'proteins_100g': 9, 'carbohydrates_100g': 4, 'fat_100g': 5 }));
  const al = C.alimentDinProdus({ produs: p, cod: '5941234567890', id: 'u-x', acum: 1 });
  assert.equal(al.cod, '5941234567890');
  assert.equal(al.marca, 'Olympus');
  assert.deepEqual(al.buc, [150, 'porție', 'porții']);
  assert.equal(al.ambalajGrame, 400);
  assert.equal(al.sursa, 'Open Food Facts');
  const { curataAliment } = require('../validare.js');
  assert.ok(curataAliment(al), 'trece validarea alimentelor (backup, sincronizare)');
  assert.equal(curataAliment({ ...al, cod: 'abc' }).cod, undefined);
  const inapoi = C.produsDinAliment(al);
  assert.deepEqual([inapoi.per100.kcal, inapoi.portieGrame, inapoi.ambalajGrame], [97, 150, 400]);
  assert.throws(() => C.alimentDinProdus({ produs: { ...p, per100: { kcal: 97 } }, cod: '1', id: 'u' }), /Completează/);
});

test('cantitățile rapide și articolul pentru zi', () => {
  const p = { nume: 'Iaurt', per100: { kcal: 97, proteine: 9, carbohidrati: 4, grasimi: 5, fibre: 0 }, portieGrame: 150, ambalajGrame: 400, url: 'https://x' };
  assert.deepEqual(C.cantitatiRapide(p, 200).map(x => x.grame), [150, 400, 100, 200]);
  assert.deepEqual(C.cantitatiRapide(p, 150).map(x => x.grame), [150, 400, 100], 'fără dublura ultimei cantități');
  assert.deepEqual(C.cantitatiRapide({ per100: {} }, 0).map(x => x.eticheta), ['100 g']);
  const a = C.articolDinProdus(p, 150, { sursaTip: 'off', idSursa: '594', preluat: '2026-11-28' });
  assert.deepEqual(a.valori, { kcal: 145.5, proteine: 13.5, carbohidrati: 6, grasimi: 7.5, fibre: 0 });
  assert.equal(a.grame, 150);
  const Z = require('../nutritie-zi.js');
  const i = Z.intrareDinScanare({ id: 'u-1', masa: 'pranz', nume: 'Iaurt', articole: [a], sursa: 'alimente' });
  assert.equal(i.valoriPortie.kcal, 145.5);
  assert.ok(Z.curataIntrareMasa(i));
});

test('valorile scrise de mână / citite de pe etichetă se verifică', () => {
  assert.equal(C.valideazaValoriManuale({ kcal: '97', proteine: '9', carbohidrati: '4,5', grasimi: '5', fibre: '' }).ok, true);
  assert.equal(C.valideazaValoriManuale({ kcal: '97', proteine: '9', carbohidrati: '4,5', grasimi: '5', fibre: '' }).per100.fibre, 0);
  assert.match(C.valideazaValoriManuale({ kcal: '97', proteine: '60', carbohidrati: '40', grasimi: '5' }).eroare, /100 g la 100 g/);
  assert.match(C.valideazaValoriManuale({ kcal: '2000', proteine: '9', carbohidrati: '4', grasimi: '5' }).eroare, /calorii/);
  assert.match(C.valideazaValoriManuale({ kcal: '500', proteine: '9', carbohidrati: '4', grasimi: '5' }).avertizare, /nu se potrivesc/);
  // Eticheta din UE (semințe): carbohidrații fără fibre, deci fibrele pot depăși carbohidrații — e corect, nu o eroare.
  const seminte = C.valideazaValoriManuale({ kcal: '614', proteine: '23,6', carbohidrati: '7,8', grasimi: '51,6', fibre: '12,1' });
  assert.equal(seminte.ok, true);
  assert.equal(seminte.avertizare, '', 'caloriile se potrivesc (cu fibrele socotite separat)');
});

test('server: acțiunea „cod” validează codul; produsul se curăță; eticheta din poză', async () => {
  const L = await server();
  assert.deepEqual(L.valideazaCodBare('4006381333931'), { cod: '4006381333931', format: 'EAN-13', variante: ['4006381333931'] });
  assert.deepEqual(L.valideazaCodBare('04252614').variante, ['042100005264', '0042100005264']);
  for (const rau of ['4006381333932', '12', 'abc', '']) assert.throws(() => L.valideazaCodBare(rau), e => e.cod === 'cod_invalid' && e.status === 400);
  assert.match(L.adresaProdusOFF('4006381333931'), /^\/api\/v2\/product\/4006381333931\.json\?fields=code,product_name/);
  const p = L.produsOFFCurat({ code: '4006381333931', product_name: '  Iaurt\n grecesc ', nutriments: { 'energy-kcal_100g': '97', 'proteins_100g': 9, 'altceva': 1, 'fat_100g': -3 }, product_quantity: '400', ingredients: 'mult text' });
  assert.equal(p.product_name, 'Iaurt grecesc');
  assert.deepEqual(p.nutriments, { 'energy-kcal_100g': 97, 'proteins_100g': 9 });
  assert.equal(p.product_quantity, 400);
  assert.equal(p.ingredients, undefined, 'doar câmpurile necesare');
  const e = L.curataRaspunsEticheta(JSON.stringify({ lizibil: true, per100: { kj: 406, proteine: 9, carbohidrati: 4, grasimi: 5, fibre: null }, portieGrame: 150, nume: 'Iaurt', marca: 'X' }));
  assert.equal(e.per100.kcal, 97);
  assert.equal(e.per100.fibre, null);
  assert.equal(e.portieGrame, 150);
  const r = L.curataRaspunsEticheta({ lizibil: false, per100: { kcal: 5000, proteine: 300 } });
  assert.equal(r.lizibil, false);
  assert.equal(r.per100, null, 'valorile absurde nu trec');
  assert.equal(L.corpCerereEticheta({ imagine: 'x', tip: 'image/jpeg' }).generationConfig.temperature, 0);
});

test('toate scripturile aplicației se pot compila (eroare de sintaxă = ecran gol la încărcare)', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const radacina = path.join(__dirname, '..');
  const fisiere = fs.readdirSync(radacina).filter(f => f.endsWith('.js'));
  assert.ok(fisiere.includes('cod-bare-ui.js'));
  for (const f of fisiere) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(radacina, f), 'utf8'), { filename: f }), f);
});

test('server: prea multe cereri într-o oră → 429 „limita_cautari”, pe fiecare cont în parte', async () => {
  const L = await server();
  let t = 0;
  const ritm = L.creeazaRitm(3, 3_600_000, () => t);
  ritm('a'); ritm('a'); ritm('a');
  assert.throws(() => ritm('a'), e => e.cod === 'limita_cautari' && e.status === 429);
  assert.doesNotThrow(() => ritm('b'), 'alt cont are limita lui');
  t = 3_600_001;
  assert.doesNotThrow(() => ritm('a'), 'după o oră, cererile vechi nu mai contează');
  assert.throws(() => L.creeazaRitm(2, 1000, () => 0)('c', 3), e => e.status === 429);
});

test('un aliment cu mai multe fibre decât carbohidrați (eticheta din UE) trece validarea: backup, sincronizare', () => {
  const { curataAliment } = require('../validare.js');
  const seminte = { id: 'u-seminte', nume: 'Semințe', kcal: 614, proteine: 23.6, carbohidrati: 7.8, grasimi: 51.6, fibre: 12.1, cod: '4006381333931' };
  const c = curataAliment(seminte);
  assert.ok(c, 'nu se pierde la restaurare sau pe alt dispozitiv');
  assert.equal(c.fibre, 12.1);
  assert.equal(curataAliment({ ...seminte, proteine: 60, grasimi: 60 }), null, 'peste 100 g la 100 g rămâne invalid');
});
