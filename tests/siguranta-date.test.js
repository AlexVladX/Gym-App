// Etapa 11: restaurarea înlocuiește doar ce există în backup; restul rămâne și e numit în dialog.
const test = require('node:test');
const assert = require('node:assert/strict');
const v = require('../validare.js');

test('backup vechi (fără nutriție): nutriția și pozele rămân, iar dialogul le numește', () => {
  const brut = { versiune: 2, sesiuni: [], exercitii: [], masuratori: [], rutine: [], setari: { minRep: 8 } };
  const r = v.valideazaBackup(brut);
  assert.ok(r.ok);
  for (const k of ['alimente', 'retete', 'zileNutritie', 'planuriNutritie', 'listeCumparaturi']) assert.equal(r.date[k], undefined);
  const p = v.partiPastrate(r.date, brut);
  assert.deepEqual(p, ['alimentele tale', 'rețetele tale', 'mesele notate', 'planurile de mese', 'listele de cumpărături', 'pozele de progres', 'pozele rețetelor', 'mesele din poze']);
});

test('backup complet: nimic nu rămâne neatins', () => {
  const brut = { versiune: 3, sesiuni: [], exercitii: [], masuratori: [], rutine: [], alimente: [], retete: [], zileNutritie: [], planuriNutritie: [],
    listeCumparaturi: [], poze: [], pozeRetete: [], meseDinPoze: [], setari: {} };
  assert.deepEqual(v.partiPastrate(v.valideazaBackup(brut).date, brut), []);
});

test('backup fără setări: setările rămân', () => {
  const brut = { versiune: 3, sesiuni: [], exercitii: [], masuratori: [], rutine: [], alimente: [], retete: [], zileNutritie: [], planuriNutritie: [], listeCumparaturi: [], poze: [], pozeRetete: [], meseDinPoze: [] };
  assert.deepEqual(v.partiPastrate(v.valideazaBackup(brut).date, brut), ['setările (inclusiv țintele și preferințele de nutriție)']);
});

test('mesele din poze în backup: se validează, poza rămâne ca text, cele stricate se ignoră', () => {
  const Z = require('../nutritie-zi.js');
  const art = { nume: 'Orez', cantitate: 100, unitate: 'g', grame: 100, estimat: false, valori: { kcal: 130, proteine: 2.7, carbohidrati: 28, grasimi: 0.3, fibre: 0.4 },
    per100: { kcal: 130, proteine: 2.7, carbohidrati: 28, grasimi: 0.3, fibre: 0.4 }, sursa: { tip: 'local', eticheta: '', nume: 'Orez', id: 'orez', url: '', preluat: '' } };
  const i = Z.intrareDinScanare({ id: 'z', masa: 'pranz', nume: 'Orez', articole: [art], acum: 5 });
  const m = { ...require('../mese-din-poze.js').masaPozaDinIntrare({ id: 'mp-a', intrare: i, acum: 5 }), poza: 'data:image/jpeg;base64,AAAA' };
  const brut = { versiune: 3, sesiuni: [], exercitii: [], masuratori: [], meseDinPoze: [m, { id: 'stricat' }] };
  const r = v.valideazaBackup(brut);
  assert.ok(r.ok);
  assert.equal(r.date.meseDinPoze.length, 1);
  assert.equal(r.date.meseDinPoze[0].poza, 'data:image/jpeg;base64,AAAA');
  assert.equal(r.rezumat.meseDinPoze, 1);
  assert.equal(r.ignorate, 1);
});
