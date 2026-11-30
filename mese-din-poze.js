// Partea 3: mesele din poze salvate la Rețete. Fiecare scanare salvată în zi devine o „masă din poză” (nume, poza ~1024 px,
// alimentele cu cantitățile și sursele, totalul, masa, data creării și a ultimei folosiri). Expiră la 6 luni de la ultima
// folosire (refacerea o resetează); „permanent” oprește expirarea. La expirare trece în „Șterse recent”. Mesele deja notate
// în zile nu se ating niciodată. Fără DOM și fără IndexedDB (tests/mese-din-poze.test.js); stocarea e în db.js.
//
// Forma: { id: 'mp-…', nume, masa, articole (forma salvată, ca în zi), total, portieIndividuala, poza (Blob | null),
//          latime, inaltime, creat, folosit, nrFolosiri, permanent, modificat }

const LUNI_MASA_POZA = 6;
const ZILE_AVERTIZARE_MASA_POZA = 7;
const ZI_MS_MP = 86400000;

// Nucleu (încărcat la pornire, după nutritie-zi.js): validarea și expirarea merg și fără modulul de nutriție.
function depMesePoze() {
  if (typeof intrareDinScanare === 'function') return { intrareDinScanare, sumaArticoleScanate, curataSnapshotScanare, normalizeazaText };
  return { ...require('./nutritie-zi.js'), ...require('./nutritie-calcul.js') };
}
// Doar „Transformă în rețetă” are nevoie de scanare-baze.js (încărcat cu nutriția).
function depScanareMp() {
  if (typeof articolLucruDinSalvat === 'function') return { articolLucruDinSalvat, poateIntraInBibliotecaScanare, duplicatAlimentScanare, alimentDinScanare };
  return require('./scanare-baze.js');
}

// „20 de zile”, „5 luni” (cu „de” unde o cere româna).
function pluralMp(n, unu, multe) {
  if (n === 1) return `1 ${unu}`;
  const r = n % 100;
  return n === 0 || (r >= 1 && r <= 19) ? `${n} ${multe}` : `${n} de ${multe}`;
}

// Peste n luni, aceeași zi din lună (31 august + 6 luni = 28/29 februarie, nu 3 martie).
function adaugaLuniMp(ms, n) {
  const d = new Date(ms);
  const zi = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const ultima = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(zi, ultima));
  return d.getTime();
}

function expiraMasaPoza(m) { return m.permanent ? null : adaugaLuniMp(m.folosit || m.creat, LUNI_MASA_POZA); }

// Starea păstrării: { permanent, expirata, zile (rămase), curand (≤ 7 zile), text }.
function stareMasaPoza(m, acum = Date.now()) {
  if (m.permanent) return { permanent: true, expirata: false, zile: null, curand: false, text: 'permanent' };
  const zile = Math.ceil((expiraMasaPoza(m) - acum) / ZI_MS_MP);
  if (zile <= 0) return { permanent: false, expirata: true, zile: 0, curand: true, text: 'expirată' };
  if (zile <= ZILE_AVERTIZARE_MASA_POZA) return { permanent: false, expirata: false, zile, curand: true, text: zile === 1 ? 'expiră mâine' : `expiră în ${pluralMp(zile, 'zi', 'zile')}` };
  if (zile < 31) return { permanent: false, expirata: false, zile, curand: false, text: `încă ${pluralMp(zile, 'zi', 'zile')}` };
  const luni = Math.round(zile / 30.44);
  return { permanent: false, expirata: false, zile, curand: false, text: luni <= 1 ? 'încă o lună' : `încă ${pluralMp(luni, 'lună', 'luni')}` };
}

// Ce trebuie mutat în „Șterse recent” acum (expirate, nepermanente). Zilele nu se ating: masa din zi are copia ei.
function meseDeExpirat(mese, acum = Date.now()) { return (mese || []).filter(m => m && stareMasaPoza(m, acum).expirata); }
function meseCareExpiraCurand(mese, acum = Date.now()) {
  return (mese || []).filter(m => { const s = stareMasaPoza(m, acum); return s.curand && !s.expirata; });
}

// Aceeași mâncare = același nume și aceleași alimente (fără diacritice, fără ordine, fără cantități).
function cheieMasaPoza(nume, articole) {
  const { normalizeazaText } = depMesePoze();
  return `${normalizeazaText(nume)}|${(articole || []).map(a => normalizeazaText(a.nume)).sort().join('+')}`;
}
function gasesteDuplicatMasaPoza(mese, { nume, articole }) {
  const k = cheieMasaPoza(nume, articole);
  const l = (mese || []).filter(m => m && cheieMasaPoza(m.nume, m.articole) === k);
  return l.length ? l.reduce((a, b) => ((b.folosit || 0) > (a.folosit || 0) ? b : a)) : null;
}

// Din masa salvată în zi (după scanare) + poza ei.
function masaPozaDinIntrare({ id, intrare, poza = null, latime = null, inaltime = null, acum = Date.now() }) {
  if (!intrare || !intrare.scanare) throw new Error('Nu e o masă din poză.');
  return {
    id, nume: intrare.nume, masa: intrare.masa, articole: intrare.scanare.articole.map(a => ({ ...a })), total: { ...intrare.valoriPortie },
    portieIndividuala: intrare.scanare.portieIndividuala !== false, poza, latime, inaltime,
    creat: acum, folosit: acum, nrFolosiri: 1, permanent: false, modificat: acum,
  };
}

// Conținut nou (după o editare sau „Da, așa o fac de acum”), aceeași masă din poză; folosită acum.
function actualizeazaMasaPoza(m, { nume, masa, articole }, acum = Date.now(), { folosita = true } = {}) {
  const { curataSnapshotScanare, sumaArticoleScanate } = depMesePoze();
  const sc = curataSnapshotScanare({ articole, portieIndividuala: m.portieIndividuala });
  if (!sc || sc.articole.length !== articole.length) throw new Error('Unele alimente nu au valori complete.');
  const rez = { ...m, nume: String(nume || m.nume).trim().slice(0, 80) || m.nume, masa: masa || m.masa, articole: sc.articole, total: sumaArticoleScanate(sc.articole), modificat: acum };
  return folosita ? folositaMasaPoza(rez, acum) : rez;
}
function folositaMasaPoza(m, acum = Date.now()) { return { ...m, folosit: acum, nrFolosiri: (m.nrFolosiri || 0) + 1, modificat: acum }; }
function permanentMasaPoza(m, permanent, acum = Date.now()) { return { ...m, permanent: Boolean(permanent), modificat: acum }; }

// Masa din zi, din masa din poză (refacerea): păstrează legătura (`idMasaPoza`), ca poza să apară și în „Ziua mea”.
function intrareDinMasaPoza({ m, id, masa, nume, articole, ora, acum = Date.now() }) {
  const { intrareDinScanare } = depMesePoze();
  const i = intrareDinScanare({ id, masa: masa || m.masa, nume: nume || m.nume, articole: articole || m.articole, ora, portieIndividuala: m.portieIndividuala, sursa: 'scanare', acum });
  return { ...i, idMasaPoza: m.id };
}

// Căutarea: fiecare cuvânt în nume sau în alimente (fără diacritice).
function potrivesteMasaPoza(m, text) {
  const { normalizeazaText } = depMesePoze();
  const cuvinte = normalizeazaText(text).split(/\s+/).filter(Boolean);
  if (!cuvinte.length) return true;
  const t = normalizeazaText(`${m.nume} ${(m.articole || []).map(a => `${a.nume} ${(a.sursa && a.sursa.nume) || ''}`).join(' ')}`);
  return cuvinte.every(c => t.includes(c));
}
function sorteazaMesePoza(mese) { return [...(mese || [])].sort((a, b) => (b.folosit || 0) - (a.folosit || 0)); }

// „Transformă în rețetă”: o rețetă proprie normală (ingrediente din bibliotecă), 1 porție.
//  - alimentele din aplicație → ingrediente cu gramele lor;
//  - o rețetă recunoscută (ex. Sarmale) → ingredientele ei, la porțiile tale;
//  - USDA / Open Food Facts / scrise de mână (sau din aplicație dar șterse între timp) → întâi în „Alimentele mele”
//    (unul la fel deja salvat se refolosește);
//  - un aliment fără grame (valorile întregii porții) → aliment propriu „(porție)”, cu cantitatea aleasă ca totalul să rămână.
// Întoarce { reteta, alimenteNoi }; nu salvează nimic. idNou() dă id-uri `u-…`.
function retetaDinMasaPoza({ m, idNou, idx, retete, alimenteMele = [], acum = Date.now() }) {
  const D = depScanareMp();
  const ing = new Map();
  const alimenteNoi = [];
  const adauga = (id, g) => { if (g > 0) ing.set(id, Math.round(((ing.get(id) || 0) + g) * 10) / 10); };
  const toateMele = () => [...alimenteMele, ...alimenteNoi];
  for (const s of m.articole) {
    const a = D.articolLucruDinSalvat(s, 'x');
    const p = a.potrivire;
    if (p.tip === 'local' && idx.has(p.id) && s.grame > 0) { adauga(p.id, s.grame); continue; }
    if (p.tip === 'reteta') {
      const r = (retete || []).find(x => x.id === p.id);
      if (r && s.grame == null) {
        const portii = a.cantitate;
        for (const [id, g] of r.ingrediente) if (idx.has(id) || toateMele().some(x => x.id === id)) adauga(id, g * portii / (r.portii || 1));
        continue;
      }
    }
    let lucru = a;
    if (p.tip === 'reteta' || !(s.grame > 0)) {
      // Fără grame: valorile porției întregi, ca un aliment cu grame alese (≥ 100) ca valorile la 100 g să fie posibile.
      const v = s.valori;
      const g = Math.max(100, Math.ceil(v.proteine + v.carbohidrati + v.grasimi + 1), Math.ceil(v.kcal / 8.5));
      const per100 = Object.fromEntries(['kcal', 'proteine', 'carbohidrati', 'grasimi', 'fibre'].map(c => [c, Math.round((v[c] || 0) * 100 / g * 100) / 100]));
      lucru = { ...a, nume: `${s.nume} (porție)`, grame: g, cantitate: g, unitate: 'g', potrivire: { tip: 'manual', id: '', nume: s.nume, per100: { ...per100, zahar: null, saturate: null }, portii: [] } };
    } else if (!D.poateIntraInBibliotecaScanare(a)) {
      lucru = { ...a, potrivire: { ...p, tip: 'manual', id: '' } };
    }
    const dup = D.duplicatAlimentScanare(toateMele(), lucru);
    const ok = dup && Math.abs((dup.kcal || 0) - lucru.potrivire.per100.kcal) < 1;
    const id = ok ? dup.id : idNou();
    if (!ok) alimenteNoi.push(D.alimentDinScanare(lucru, id, acum));
    adauga(id, lucru.grame);
  }
  if (!ing.size) throw new Error('Masa nu are alimente din care să se facă o rețetă.');
  const data = new Date(m.creat || acum);
  const reteta = {
    id: idNou(), nume: String(m.nume).trim().slice(0, 100), masa: ['mic-dejun', 'gustare-1', 'pranz', 'gustare-2', 'cina'].includes(m.masa) ? m.masa : 'pranz',
    descriere: `Din masa din poză din ${String(data.getDate()).padStart(2, '0')}.${String(data.getMonth() + 1).padStart(2, '0')}.${data.getFullYear()}.`,
    portii: 1, timp: 0, dificultate: 'usor', vas: 'farfurie', etichete: [], ingrediente: [...ing.entries()], pasi: [], creat: acum, modificat: acum,
  };
  return { reteta, alimenteNoi };
}

// Importul unic la trecerea pe v13: din istoricul scanărilor, mesele care mai au poza devin mese din poze.
// Aceeași mâncare scanată de mai multe ori = o singură masă (cea mai nouă scanare; folosită = data ei; nrFolosiri = câte).
// O scanare deja importată (`idScanare`) sau o mâncare deja salvată (același nume și aceleași alimente) nu se mai importă.
function planImportMeseDinPoze(scanari, existente, { idNou }) {
  const { curataSnapshotScanare, sumaArticoleScanate } = depMesePoze();
  const importate = new Set((existente || []).map(m => m && m.idScanare).filter(Boolean));
  const chei = new Set((existente || []).filter(Boolean).map(m => cheieMasaPoza(m.nume, m.articole)));
  const grupe = new Map();
  for (const x of scanari || []) {
    if (!x || !x.poza || importate.has(x.id) || !(Number.isFinite(x.creat) && x.creat > 0) || typeof x.nume !== 'string' || !x.nume.trim()) continue;
    const sc = curataSnapshotScanare({ articole: x.articole, portieIndividuala: true });
    if (!sc) continue;
    const k = cheieMasaPoza(x.nume, sc.articole);
    if (chei.has(k)) continue; // aceeași mâncare e deja salvată
    const g = grupe.get(k) || [];
    g.push({ x, sc });
    grupe.set(k, g);
  }
  const noi = [];
  for (const g of grupe.values()) {
    const { x, sc } = g.reduce((a, b) => (b.x.creat > a.x.creat ? b : a));
    noi.push({
      id: idNou(), nume: x.nume.trim().slice(0, 80), masa: typeof x.masa === 'string' && x.masa ? x.masa : 'pranz', articole: sc.articole, total: sumaArticoleScanate(sc.articole),
      portieIndividuala: true, poza: x.poza, latime: null, inaltime: null, creat: Math.min(...g.map(y => y.x.creat)), folosit: x.creat,
      nrFolosiri: g.length, permanent: false, modificat: x.creat, idScanare: x.id, importat: true,
    });
  }
  return noi;
}

// Validarea (backup, cont): structura, articolele (aceleași reguli ca în zi), datele; poza: Blob în aplicație,
// data-URL în backup, `__fisier` din cont (o adaugă sincronizarea). Ce nu e valid se ignoră.
function curataMasaDinPoza(m, { pozaText = false } = {}) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !/^mp-[A-Za-z0-9-]{1,60}$/.test(m.id)) return null;
  if (typeof m.nume !== 'string' || !m.nume.trim() || typeof m.masa !== 'string' || !m.masa) return null;
  const { curataSnapshotScanare, sumaArticoleScanate } = depMesePoze();
  const sc = curataSnapshotScanare({ articole: m.articole, portieIndividuala: m.portieIndividuala });
  if (!sc) return null;
  const ms = v => (Number.isFinite(v) && v > 0 ? v : null);
  const creat = ms(m.creat);
  if (!creat) return null;
  const rez = { ...m, nume: m.nume.trim().slice(0, 80), articole: sc.articole, total: sumaArticoleScanate(sc.articole), portieIndividuala: sc.portieIndividuala,
    creat, folosit: ms(m.folosit) || creat, nrFolosiri: Number.isInteger(m.nrFolosiri) && m.nrFolosiri >= 0 ? m.nrFolosiri : 1,
    permanent: m.permanent === true, modificat: ms(m.modificat) || creat };
  for (const c of ['latime', 'inaltime']) if (!(Number.isFinite(m[c]) && m[c] > 0 && m[c] <= 4096)) rez[c] = null;
  if (pozaText) { if (!(typeof m.poza === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(m.poza) && m.poza.length < 4 * 1024 * 1024)) rez.poza = null; }
  else if (!(typeof Blob !== 'undefined' && m.poza instanceof Blob)) rez.poza = m.poza && typeof m.poza === 'object' && m.poza.__fisier ? m.poza : null;
  return rez;
}

if (typeof module !== 'undefined') {
  module.exports = { LUNI_MASA_POZA, ZILE_AVERTIZARE_MASA_POZA, adaugaLuniMp, expiraMasaPoza, stareMasaPoza, meseDeExpirat, meseCareExpiraCurand,
    cheieMasaPoza, gasesteDuplicatMasaPoza, masaPozaDinIntrare, actualizeazaMasaPoza, folositaMasaPoza, permanentMasaPoza, intrareDinMasaPoza,
    potrivesteMasaPoza, sorteazaMesePoza, retetaDinMasaPoza, curataMasaDinPoza, planImportMeseDinPoze };
}
