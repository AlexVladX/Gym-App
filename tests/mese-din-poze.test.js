// Partea 3: mesele din poze salvate la Rețete — expirare (6 luni de la ultima folosire), resetare la folosire, permanent,
// mutarea la coș fără efect asupra zilelor, dubluri, refacere, căutare, „Transformă în rețetă”, validare.
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../mese-din-poze.js');
const Z = require('../nutritie-zi.js');
const { ALIMENTE_BAZA } = require('../nutritie-alimente.js');
const { RETETE_BAZA } = require('../nutritie-retete.js');
const { indexAlimente, valoriPortie } = require('../nutritie-calcul.js');

const idx = indexAlimente(ALIMENTE_BAZA);
const zi = (s) => new Date(s + 'T12:00:00').getTime();
const orez = ALIMENTE_BAZA.find(a => /orez/i.test(a.nume));
const pui = { nume: 'Piept de pui', cantitate: 150, unitate: 'g', grame: 150, estimat: true,
  valori: { kcal: 247.5, proteine: 46.5, carbohidrati: 0, grasimi: 5.4, fibre: 0 }, per100: { kcal: 165, proteine: 31, carbohidrati: 0, grasimi: 3.6, fibre: 0 },
  sursa: { tip: 'usda', eticheta: 'USDA FoodData Central · #171534', nume: 'Chicken breast, roasted', id: '171534', url: '', preluat: '2026-11-20' } };
const orezArt = { nume: orez.nume, cantitate: 180, unitate: 'g', grame: 180, estimat: false,
  valori: { kcal: Math.round(orez.kcal * 1.8 * 10) / 10, proteine: Math.round(orez.proteine * 1.8 * 10) / 10, carbohidrati: Math.round(orez.carbohidrati * 1.8 * 10) / 10, grasimi: Math.round(orez.grasimi * 1.8 * 10) / 10, fibre: Math.round((orez.fibre || 0) * 1.8 * 10) / 10 },
  per100: { kcal: orez.kcal, proteine: orez.proteine, carbohidrati: orez.carbohidrati, grasimi: orez.grasimi, fibre: orez.fibre || 0 },
  sursa: { tip: 'local', eticheta: 'Din aplicație · USDA SR28', nume: orez.nume, id: orez.id, url: '', preluat: '' } };
const intrare = (acum = zi('2026-06-01')) => Z.intrareDinScanare({ id: 'z1', masa: 'pranz', nume: 'Pui cu orez', articole: [pui, orezArt], ora: '13:00', acum });
const masa = (acum = zi('2026-06-01')) => M.masaPozaDinIntrare({ id: 'mp-1', intrare: intrare(acum), poza: null, acum });

test('expiră la 6 luni de la ultima folosire; textul păstrării', () => {
  const m = masa(zi('2026-06-01'));
  assert.equal(new Date(M.expiraMasaPoza(m)).toISOString().slice(0, 10), '2026-12-01');
  assert.equal(M.stareMasaPoza(m, zi('2026-06-02')).text, 'încă 6 luni');
  assert.equal(M.stareMasaPoza(m, zi('2026-08-01')).text, 'încă 4 luni');
  assert.equal(M.stareMasaPoza(m, zi('2026-11-10')).text, 'încă 21 de zile');
  const s = M.stareMasaPoza(m, zi('2026-11-27'));
  assert.deepEqual([s.curand, s.expirata, s.text], [true, false, 'expiră în 4 zile']);
  assert.equal(M.stareMasaPoza(m, zi('2026-11-30')).text, 'expiră mâine');
  assert.equal(M.stareMasaPoza(m, zi('2026-12-01')).expirata, true);
  assert.equal(new Date(M.adaugaLuniMp(zi('2026-08-31'), 6)).getDate(), 28, '31 august + 6 luni = 28 februarie');
});

test('refacerea resetează termenul; „permanent” oprește expirarea', () => {
  const m = masa(zi('2026-06-01'));
  const refacuta = M.folositaMasaPoza(m, zi('2026-11-28'));
  assert.equal(refacuta.nrFolosiri, 2);
  assert.equal(M.stareMasaPoza(refacuta, zi('2026-11-29')).text, 'încă 6 luni', 'din nou 6 luni');
  const p = M.permanentMasaPoza(m, true, zi('2026-06-02'));
  assert.equal(M.expiraMasaPoza(p), null);
  assert.equal(M.stareMasaPoza(p, zi('2030-01-01')).text, 'permanent');
  assert.equal(M.stareMasaPoza(M.permanentMasaPoza(p, false), zi('2030-01-01')).expirata, true, 'scos de la permanent: expiră din nou');
});

test('la expirare: doar mesele din poze expirate merg la coș; zilele rămân neatinse', () => {
  const vechi = masa(zi('2026-01-01'));
  const nou = { ...masa(zi('2026-11-01')), id: 'mp-2' };
  const fix = { ...M.permanentMasaPoza(masa(zi('2025-01-01')), true), id: 'mp-3' };
  const curand = { ...masa(zi('2026-06-04')), id: 'mp-4' };
  const acum = zi('2026-12-01');
  assert.deepEqual(M.meseDeExpirat([vechi, nou, fix, curand], acum).map(m => m.id), ['mp-1']);
  assert.deepEqual(M.meseCareExpiraCurand([vechi, nou, fix, curand], acum).map(m => m.id), ['mp-4']);
  // ziua cu masa refăcută are copia ei (articole + valori): ștergerea mesei din poză nu o schimbă
  const ziua = { data: '2026-01-01', mese: [M.intrareDinMasaPoza({ m: vechi, id: 'z9', acum: zi('2026-01-01') })] };
  const copie = JSON.parse(JSON.stringify(ziua));
  M.meseDeExpirat([vechi], acum);
  assert.deepEqual(ziua, copie);
  assert.ok(Z.totaluriZi(ziua, '2026-01-01').mancat.kcal > 0);
});

test('dubluri: același nume și aceleași alimente (orice ordine, orice cantitate)', () => {
  const m = masa();
  const alta = { ...masa(), id: 'mp-9', folosit: zi('2026-07-01') };
  assert.equal(M.gasesteDuplicatMasaPoza([m, alta], { nume: 'pui cu orez', articole: [{ ...orezArt, grame: 250 }, pui] }).id, 'mp-9', 'cea folosită mai recent');
  assert.equal(M.gasesteDuplicatMasaPoza([m], { nume: 'Pui cu orez', articole: [pui] }), null);
  assert.equal(M.gasesteDuplicatMasaPoza([m], { nume: 'Pui cu cartofi', articole: [pui, orezArt] }), null);
});

test('refacerea: masa din zi cu legătura spre masa din poză; actualizarea mesei din poză', () => {
  const m = masa();
  const pui200 = { ...pui, cantitate: 200, grame: 200, valori: { kcal: 330, proteine: 62, carbohidrati: 0, grasimi: 7.2, fibre: 0 }, estimat: false };
  const i = M.intrareDinMasaPoza({ m, id: 'z5', masa: 'cina', articole: [pui200, orezArt], ora: '19:30', acum: zi('2026-06-03') });
  assert.equal(i.idMasaPoza, 'mp-1');
  assert.equal(i.masa, 'cina');
  assert.equal(i.stare, 'complet');
  assert.ok(Z.curataIntrareMasa(i).idMasaPoza === 'mp-1', 'legătura trece validarea');
  assert.equal(Z.curataIntrareMasa({ ...i, idMasaPoza: 'altceva' }).idMasaPoza, undefined);
  const a = M.actualizeazaMasaPoza(m, { articole: [pui200, orezArt] }, zi('2026-06-03'));
  assert.equal(a.total.kcal, i.valoriPortie.kcal);
  assert.equal(a.nrFolosiri, 2);
  assert.equal(M.actualizeazaMasaPoza(m, { nume: 'Pui', articole: [pui] }, 5, { folosita: false }).nrFolosiri, 1, 'editarea fără refacere nu contează ca folosire');
});

test('căutarea după nume și alimente; ordonarea după ultima folosire', () => {
  const m = masa();
  assert.ok(M.potrivesteMasaPoza(m, 'pui orez'));
  assert.ok(M.potrivesteMasaPoza(m, 'chicken'), 'și după sursa alimentului');
  assert.ok(!M.potrivesteMasaPoza(m, 'pizza'));
  const b = { ...m, id: 'mp-2', folosit: zi('2026-09-01') };
  assert.deepEqual(M.sorteazaMesePoza([m, b]).map(x => x.id), ['mp-2', 'mp-1']);
});

test('„Transformă în rețetă”: alimentele din aplicație direct, USDA salvate întâi, rețetele ca ingredientele lor', () => {
  const r0 = RETETE_BAZA.find(r => r.portii > 1 && r.ingrediente.every(([id]) => idx.has(id)));
  const vp = valoriPortie(r0, idx);
  const ret = { nume: r0.nume, cantitate: 2, unitate: 'porții', grame: null, estimat: false,
    valori: { kcal: vp.kcal * 2, proteine: vp.proteine * 2, carbohidrati: vp.carbohidrati * 2, grasimi: vp.grasimi * 2, fibre: vp.fibre * 2 },
    valoriPortie: { kcal: vp.kcal, proteine: vp.proteine, carbohidrati: vp.carbohidrati, grasimi: vp.grasimi, fibre: vp.fibre },
    sursa: { tip: 'reteta', eticheta: 'Rețetă din aplicație', nume: r0.nume, id: r0.id, url: '', preluat: '' } };
  const fix = { nume: 'Sos', cantitate: 1, unitate: 'porție', grame: null, estimat: false, valori: { kcal: 120, proteine: 1, carbohidrati: 4, grasimi: 11, fibre: 0 },
    sursa: { tip: 'manual', eticheta: '', nume: 'Sos', id: '', url: '', preluat: '' } };
  const m = { ...masa(), articole: [pui, orezArt, ret, fix] };
  let n = 0;
  const { reteta, alimenteNoi } = M.retetaDinMasaPoza({ m, idNou: () => `u-t${++n}`, idx, retete: RETETE_BAZA, alimenteMele: [], acum: 1 });
  const { curataReteta, curataAliment } = require('../validare.js');
  assert.ok(curataReteta(reteta), 'rețetă proprie validă');
  assert.equal(reteta.portii, 1);
  assert.equal(reteta.masa, 'pranz');
  assert.equal(alimenteNoi.length, 2, 'puiul din USDA și sosul fără grame se salvează în „Alimentele mele”');
  alimenteNoi.forEach(a => assert.ok(curataAliment(a), a.nume));
  assert.ok(reteta.ingrediente.some(([id, g]) => id === orez.id && g >= 180), 'orezul din aplicație, direct');
  const idxTot = indexAlimente([...ALIMENTE_BAZA, ...alimenteNoi]);
  const total = valoriPortie(reteta, idxTot);
  assert.ok(Math.abs(total.kcal - m.articole.reduce((t, a) => t + a.valori.kcal, 0)) < 3, `aceleași calorii (${total.kcal})`);
  // al doilea „Transformă”: puiul deja salvat se refolosește
  const a2 = M.retetaDinMasaPoza({ m: { ...m, articole: [pui] }, idNou: () => `u-z${++n}`, idx, retete: RETETE_BAZA, alimenteMele: alimenteNoi, acum: 2 });
  assert.equal(a2.alimenteNoi.length, 0);
});

test('validarea (backup, cont): structura, poza ca text în backup, câmpuri stricate', () => {
  const m = { ...masa(), poza: 'data:image/jpeg;base64,AAAA' };
  const c = M.curataMasaDinPoza(m, { pozaText: true });
  assert.ok(c);
  assert.equal(c.poza, 'data:image/jpeg;base64,AAAA');
  assert.equal(M.curataMasaDinPoza({ ...m, poza: 'altceva' }, { pozaText: true }).poza, null);
  assert.equal(M.curataMasaDinPoza({ ...m, id: 'x' }), null);
  assert.equal(M.curataMasaDinPoza({ ...m, articole: [] }), null);
  assert.equal(M.curataMasaDinPoza({ ...m, permanent: 'da' }).permanent, false);
  assert.equal(M.curataMasaDinPoza({ ...m, folosit: -5 }).folosit, m.creat);
});

test('importul unic din istoricul scanărilor (migrarea la v13): doar cu poză, fără dubluri, o singură dată', () => {
  const poza = { blob: true };
  const s = (id, nume, creat, articole, cuPoza = true) => ({ id, nume, creat, masa: 'pranz', articole, total: {}, poza: cuPoza ? poza : null, idIntrare: 'z' + id });
  const scanari = [
    s('s1', 'Pui cu orez', zi('2026-10-01'), [pui, orezArt]),
    s('s2', 'pui cu orez', zi('2026-11-01'), [orezArt, { ...pui, grame: 200, cantitate: 200, valori: { ...pui.valori, kcal: 330 } }]),
    s('s3', 'Ciorbă', zi('2026-11-05'), [pui], false),
    s('s4', 'Salată', zi('2026-11-10'), [orezArt]),
    { id: 's5', nume: 'Stricată', creat: zi('2026-11-11'), articole: [{ nume: '' }], poza },
  ];
  let n = 0;
  const noi = M.planImportMeseDinPoze(scanari, [], { idNou: () => `mp-i${++n}` });
  assert.deepEqual(noi.map(m => m.nume).sort(), ['Salată', 'pui cu orez']);
  const p = noi.find(m => m.nume === 'pui cu orez');
  assert.deepEqual([p.nrFolosiri, p.idScanare, p.folosit, p.creat], [2, 's2', zi('2026-11-01'), zi('2026-10-01')], 'cea mai nouă scanare; folosită atunci');
  assert.equal(p.articole[1].grame, 200);
  assert.equal(p.poza, poza);
  noi.forEach(m => assert.ok(M.curataMasaDinPoza({ ...m, poza: null }), m.nume));
  assert.equal(M.planImportMeseDinPoze(scanari, noi, { idNou: () => 'mp-x' }).length, 0, 'a doua oară: nimic nou, fără dubluri');
});
