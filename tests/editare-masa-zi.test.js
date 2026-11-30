// Partea 2: o masă scanată deschisă în editorul comun din „Ziua mea” (forma de lucru ↔ forma salvată), poza mesei, „Anulează”.
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../scanare-baze.js');
const Z = require('../nutritie-zi.js');
const { pozaPentruIntrare } = require('../scanare-istoric.js');
const { ALIMENTE_BAZA } = require('../nutritie-alimente.js');

const pui = { nume: 'Piept de pui', cantitate: 150, unitate: 'g', grame: 150, estimat: true,
  valori: { kcal: 247.5, proteine: 46.5, carbohidrati: 0, grasimi: 5.4, fibre: 0 }, per100: { kcal: 165, proteine: 31, carbohidrati: 0, grasimi: 3.6, fibre: 0 },
  sursa: { tip: 'usda', eticheta: 'USDA FoodData Central · #171534', nume: 'Chicken breast, roasted', id: '171534', url: 'https://fdc.nal.usda.gov/food-details/171534/nutrients', preluat: '2026-11-20' } };
const lapte = { nume: 'Lapte', cantitate: 1, unitate: '1 cup (244 g, din sursă)', grame: 244, estimat: false,
  valori: { kcal: 148.8, proteine: 7.7, carbohidrati: 11.7, grasimi: 7.9, fibre: 0 }, per100: { kcal: 61, proteine: 3.15, carbohidrati: 4.8, grasimi: 3.25, fibre: 0 },
  sursa: { tip: 'usda', eticheta: 'USDA', nume: 'Milk, whole', id: '1', url: '', preluat: '' } };
const sarmale = { nume: 'Sarmale', cantitate: 8, unitate: 'sarmale (≈4 pe porție)', grame: null, estimat: false, portiiPeUnitate: 0.25,
  valori: { kcal: 900, proteine: 40, carbohidrati: 60, grasimi: 50, fibre: 8 }, valoriPortie: { kcal: 450, proteine: 20, carbohidrati: 30, grasimi: 25, fibre: 4 },
  sursa: { tip: 'reteta', eticheta: 'Rețetă din aplicație', nume: 'Sarmale', id: 'ro-sarmale', url: '', preluat: '' } };
let n = 0;
const id = () => `sa-t${++n}`;
const intrare = () => Z.intrareDinScanare({ id: 'z1', masa: 'pranz', nume: 'Prânz din poză', articole: [pui, lapte, sarmale], ora: '13:10', acum: 1 });

test('alimentele salvate se deschid în editor cu valorile salvate; neatinse, rămân identice', () => {
  const i = intrare();
  const lucru = i.scanare.articole.map(a => B.articolLucruDinSalvat(a, id()));
  // valorile din editor = cele salvate
  lucru.forEach((a, k) => assert.ok(Math.abs(B.valoriArticolScanare(a).kcal - i.scanare.articole[k].valori.kcal) < 0.6, a.nume));
  assert.equal(lucru[0].potrivire.tip, 'usda');
  assert.equal(lucru[0].potrivire.url, pui.sursa.url);
  assert.equal(lucru[0].sursaGramaj, 'estimat', 'gramajul estimat din poză rămâne marcat');
  assert.equal(lucru[0].incredere, 'salvat', 'eticheta „Salvat”, nu „Adăugat de tine”');
  assert.deepEqual([lucru[1].unitate, lucru[1].cantitate, lucru[1].potrivire.portii[0].nume], ['p0', 1, '1 cup'], 'porția din sursă (fără eticheta dublată)');
  assert.deepEqual([lucru[2].unitate, lucru[2].cantitate], ['portie', 2], '8 sarmale = 2 porții');
  assert.deepEqual(B.articoleSalvateDinLucru(lucru), i.scanare.articole, 'neatinse: exact ce era salvat');
});

test('cantitate nouă, potrivire schimbată, aliment uitat adăugat → valori corecte', () => {
  const i = intrare();
  let lucru = i.scanare.articole.map(a => B.articolLucruDinSalvat(a, id()));
  lucru[0] = B.seteazaCantitateScanare(lucru[0], '200');
  const alta = { tip: 'usda', id: '2', nume: 'Turkey breast', eticheta: 'USDA', per100: { kcal: 135, proteine: 30, carbohidrati: 0, grasimi: 1, fibre: 0 }, portii: [], avertizari: [] };
  lucru[1] = B.aplicaPotrivireScanare(lucru[1], alta);
  const mar = ALIMENTE_BAZA.find(a => Array.isArray(a.buc) && a.buc[0] > 0);
  const { articolManualScanare } = require('../scanare.js');
  lucru.push(B.articolDinCautareScanare(articolManualScanare(mar.nume), B.potrivireDinAliment(mar)));
  const salvate = B.articoleSalvateDinLucru(lucru);
  assert.ok(salvate.every(Boolean));
  assert.equal(salvate[0].grame, 200);
  assert.equal(salvate[0].valori.kcal, 330);
  assert.equal(salvate[0].estimat, false, 'cantitatea scrisă de tine nu mai e „estimată”');
  assert.equal(salvate[1].sursa.nume, 'Turkey breast');
  assert.equal(salvate[1].valori.kcal, Math.round(1.35 * 244 * 10) / 10);
  assert.deepEqual(salvate[2], sarmale, 'sarmalele neatinse rămân identice');
  assert.equal(salvate[3].nume, mar.nume);
  const noua = Z.modificaIntrareScanata(i, { nume: i.nume, masa: i.masa, ora: '13:45', articole: salvate, acum: 2 });
  assert.equal(noua.scanare.articole.length, 4);
  assert.equal(noua.ora, '13:45');
  assert.equal(noua.valoriPortie.kcal, Math.round(salvate.reduce((t, a) => t + a.valori.kcal, 0) * 10) / 10);
  assert.ok(Z.curataIntrareMasa(noua), 'trece validarea (backup, sincronizare)');
});

test('o masă mâncată sau parțială rămâne așa; totalurile zilei se schimbă; „Anulează” o readuce exact', () => {
  for (const stare of ['complet', 'partial']) {
    let i = intrare();
    if (stare === 'partial') i = { ...i, stare: 'partial', portiiMancate: 0.5 };
    const zi = { data: '2026-11-30', mese: [i, { ...intrare(), id: 'z2', masa: 'cina' }] };
    const inainte = Z.totaluriZi(zi, '2026-11-30').mancat.kcal;
    const lucru = i.scanare.articole.map(a => B.articolLucruDinSalvat(a, id()));
    lucru[0] = B.seteazaCantitateScanare(lucru[0], '300');
    const noua = Z.modificaIntrareScanata(i, { nume: i.nume, masa: i.masa, articole: B.articoleSalvateDinLucru(lucru), acum: 2 });
    assert.equal(noua.stare, stare);
    if (stare === 'partial') assert.equal(noua.portiiMancate, 0.5);
    const zi2 = Z.inlocuiesteIntrareInZi(zi, noua);
    const dupa = Z.totaluriZi(zi2, '2026-11-30').mancat.kcal;
    const dif = Math.round((165 * 1.5) * (stare === 'partial' ? 0.5 : 1));
    assert.ok(Math.abs(dupa - inainte - dif) <= 1, `${stare}: +${dif} kcal (${inainte} → ${dupa})`);
    assert.equal(zi2.mese[1], zi.mese[1], 'celelalte mese nu se ating');
    assert.deepEqual(Z.inlocuiesteIntrareInZi(zi2, i), zi, '„Anulează”: ziua exact ca înainte');
  }
  assert.throws(() => Z.inlocuiesteIntrareInZi({ mese: [] }, intrare()), /nu mai e/);
  assert.equal(Z.modificaIntrareScanata(intrare(), { articole: intrare().scanare.articole, ora: '' }).ora, undefined, 'ora se poate scoate');
  assert.equal(Z.modificaIntrareScanata(intrare(), { articole: intrare().scanare.articole, ora: '25:00' }).ora, '13:10', 'ora greșită nu se salvează');
});

test('produsul de la codul de bare intră în listă cu gramele alese', () => {
  const al = { id: 'u-1', nume: 'Iaurt grecesc', kcal: 97, proteine: 9, carbohidrati: 4, grasimi: 5, fibre: 0, buc: [150, 'porție', 'porții'], sursa: 'Open Food Facts', marca: 'Olympus' };
  const a = B.articolLucruDinAliment(al, 200, id());
  assert.deepEqual([a.unitate, a.cantitate, a.grame], ['g', 200, 200]);
  assert.equal(a.potrivire.eticheta, 'Alimentele tale');
  const s = B.instantaneuArticolScanare(a);
  assert.equal(s.valori.kcal, 194);
  assert.equal(s.sursa.id, 'u-1');
});

test('poza mesei: cea mai nouă scanare cu poză păstrată', () => {
  const p1 = { tip: 'p1' }, p2 = { tip: 'p2' };
  const l = [{ idIntrare: 'z1', poza: p1, creat: 1 }, { idIntrare: 'z1', poza: p2, creat: 5 }, { idIntrare: 'z1', poza: null, creat: 9 }, { idIntrare: 'z2', poza: p1, creat: 3 }];
  assert.equal(pozaPentruIntrare(l, 'z1'), p2);
  assert.equal(pozaPentruIntrare(l, 'z3'), null);
  assert.equal(pozaPentruIntrare([{ idIntrare: 'z4', poza: null, creat: 1 }], 'z4'), null, 'poza ștearsă (expirată)');
});
