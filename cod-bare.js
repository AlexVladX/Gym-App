// Etapa 7, funcția 4: codul de bare — validarea codurilor (EAN-13, EAN-8, UPC-A, UPC-E), transformarea produsului din
// Open Food Facts în aliment, găsirea locală după cod, cantitățile rapide. Fără DOM (tests/cod-bare.test.js).
// Folosește din scanare-baze.js: plauzibilScanare (aceleași verificări ca la căutarea externă).

function scanareBazeCod() {
  if (typeof plauzibilScanare === 'function') return { plauzibilScanare };
  return require('./scanare-baze.js');
}

// ---------- Validarea ----------
function cifraControlCod(cifre) {
  let s = 0;
  for (let i = 0; i < cifre.length; i++) s += Number(cifre[cifre.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (s % 10)) % 10;
}
function upcEInUpcACod(cod) {
  const ns = cod[0], d = cod.slice(1, 7), cc = cod[7], u = d[5];
  let corp;
  if (u <= '2') corp = d[0] + d[1] + u + '0000' + d[2] + d[3] + d[4];
  else if (u === '3') corp = d[0] + d[1] + d[2] + '00000' + d[3] + d[4];
  else if (u === '4') corp = d[0] + d[1] + d[2] + d[3] + '00000' + d[4];
  else corp = d[0] + d[1] + d[2] + d[3] + d[4] + '0000' + u;
  return ns + corp + cc;
}
// Întoarce { valid, cod, format, variante } sau { valid: false, motiv }. Variantele: formele sub care poate fi salvat codul.
function valideazaCod(text) {
  const cod = String(text || '').replace(/[\s-]/g, '');
  if (!cod) return { valid: false, motiv: 'Scrie codul de pe ambalaj.' };
  if (!/^\d+$/.test(cod)) return { valid: false, motiv: 'Codul are doar cifre.' };
  const ok = c => cifraControlCod(c.slice(0, -1)) === Number(c[c.length - 1]);
  if (cod.length === 13 && ok(cod)) return { valid: true, cod, format: 'EAN-13', variante: [cod] };
  if (cod.length === 12 && ok(cod)) return { valid: true, cod, format: 'UPC-A', variante: [cod, '0' + cod] };
  if (cod.length === 8 && ok(cod)) return { valid: true, cod, format: 'EAN-8', variante: [cod] };
  if (cod.length === 8 && (cod[0] === '0' || cod[0] === '1')) {
    const a = upcEInUpcACod(cod);
    if (ok(a)) return { valid: true, cod, format: 'UPC-E', variante: [cod, a, '0' + a] };
  }
  if (![8, 12, 13].includes(cod.length)) return { valid: false, motiv: 'Codul are 8, 12 sau 13 cifre.' };
  return { valid: false, motiv: 'Cifra de control nu se potrivește: verifică cifrele.' };
}

// ---------- Găsirea locală ----------
// Același produs poate avea codul cu sau fără 0 în față (UPC-A în EAN-13): comparăm fără zerourile de la început.
function cheieCod(cod) { return String(cod || '').replace(/^0+/, ''); }
function gasesteAlimentDupaCod(alimente, validare) {
  if (!validare || !validare.valid) return null;
  const chei = new Set(validare.variante.map(cheieCod));
  return (alimente || []).find(a => a && a.cod && chei.has(cheieCod(a.cod))) || null;
}

// ---------- Produsul din Open Food Facts ----------
const KJ_PE_KCAL = 4.184;
const nrCod = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
// Cantitatea din ambalaj în grame (sau ml), din product_quantity/product_quantity_unit sau din textul „quantity” („400 g”, „1 kg”, „0,5 l”).
function cantitateAmbalaj(p) {
  const u = String(p.product_quantity_unit || '').toLowerCase();
  if (nrCod(p.product_quantity) && (!u || u === 'g' || u === 'ml')) return Math.round(p.product_quantity);
  const m = String(p.quantity || '').toLowerCase().replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml|cl)\b/);
  if (!m) return null;
  const v = Number(m[1]) * ({ kg: 1000, g: 1, l: 1000, ml: 1, cl: 10 }[m[2]]);
  return v > 0 && v <= 20000 ? Math.round(v) : null;
}

// Produsul (câmpurile curățate de server) → { nume, marca, per100, perPortie, portieGrame, ambalajGrame, avertizari, complet, url }.
// kcal lipsă → din kJ (÷ 4,184). Valorile care nu se potrivesc între ele (verificarea de la căutarea externă) sau lipsă → avertizare.
function produsDinOFF(p, { cod, preluat = '' } = {}) {
  if (!p || typeof p !== 'object') return null;
  const n = p.nutriments || {};
  const v = k => nrCod(n[k]);
  const avertizari = [];
  let kcal = v('energy-kcal_100g');
  if (kcal == null) {
    const kj = v('energy-kj_100g') ?? v('energy_100g');
    if (kj != null) { kcal = Math.round(kj / KJ_PE_KCAL); avertizari.push('Caloriile au fost calculate din kJ.'); }
  }
  const per100 = { kcal, proteine: v('proteins_100g'), carbohidrati: v('carbohydrates_100g'), grasimi: v('fat_100g'), fibre: v('fiber_100g'), zahar: v('sugars_100g'), saturate: v('saturated-fat_100g') };
  const lipsa = ['kcal', 'proteine', 'carbohidrati', 'grasimi'].filter(c => per100[c] == null);
  const NUME_CAMP = { kcal: 'caloriile', proteine: 'proteinele', carbohidrati: 'carbohidrații', grasimi: 'grăsimile' };
  if (lipsa.length) avertizari.push(`Lipsesc ${lipsa.map(c => NUME_CAMP[c]).join(', ')} la 100 g: completează-le de pe ambalaj.`);
  else if (!scanareBazeCod().plauzibilScanare(per100)) avertizari.push('Valorile nu se potrivesc între ele (caloriile față de macronutrienți): verifică-le pe ambalaj.');
  if (per100.fibre == null && !lipsa.length) avertizari.push('Fibrele nu sunt date (se socotesc 0).');
  let kcalPortie = v('energy-kcal_serving');
  if (kcalPortie == null && v('energy-kj_serving') != null) kcalPortie = Math.round(v('energy-kj_serving') / KJ_PE_KCAL);
  const perPortie = kcalPortie != null ? { kcal: kcalPortie, proteine: v('proteins_serving'), carbohidrati: v('carbohydrates_serving'), grasimi: v('fat_serving'), fibre: v('fiber_serving') } : null;
  const uPortie = String(p.serving_quantity_unit || 'g').toLowerCase();
  const portieGrame = nrCod(p.serving_quantity) && p.serving_quantity <= 3000 && (uPortie === 'g' || uPortie === 'ml') ? Math.round(p.serving_quantity * 10) / 10 : null;
  const nume = [p.product_name_ro, p.product_name, p.generic_name_ro, p.generic_name].map(x => String(x || '').trim()).find(Boolean) || '';
  if (!nume) avertizari.push('Produsul nu are nume în Open Food Facts: scrie-l tu.');
  const codFinal = String(p.code || cod || '');
  return {
    cod: codFinal, nume: nume.slice(0, 80), marca: String(p.brands || '').split(',')[0].trim().slice(0, 60),
    per100, perPortie, portieGrame, ambalajGrame: cantitateAmbalaj(p),
    portieText: String(p.serving_size || '').slice(0, 60),
    avertizari, complet: !lipsa.length && avertizari.every(a => !/nu se potrivesc|Lipsesc/.test(a)),
    url: codFinal ? `https://world.openfoodfacts.org/product/${codFinal}` : '', preluat,
  };
}

// ---------- Alimentul salvat (cu codul) ----------
// sursa: 'off' (Open Food Facts), 'eticheta' (citită din poză, verificată de tine) sau 'manual'. per100 obligatoriu complet.
function alimentDinProdus({ produs, cod, id, sursa = 'off', textSursa = '', acum = Date.now() }) {
  const v = produs.per100 || {};
  for (const c of ['kcal', 'proteine', 'carbohidrati', 'grasimi']) if (!(typeof v[c] === 'number' && v[c] >= 0)) throw new Error('Completează caloriile, proteinele, carbohidrații și grăsimile la 100 g.');
  if (!String(produs.nume || '').trim()) throw new Error('Scrie numele produsului.');
  const SURSE = { off: 'Open Food Facts', eticheta: 'Eticheta produsului (citită din poză)', manual: 'Valori scrise de tine' };
  const al = {
    id, nume: String(produs.nume).trim().slice(0, 80), cat: 'altele', alergeni: [], urme: [], animal: null, culoare: '#C2B9A5', aspect: 'bile',
    kcal: v.kcal, proteine: v.proteine, carbohidrati: v.carbohidrati, grasimi: v.grasimi, fibre: typeof v.fibre === 'number' ? v.fibre : 0,
    sursa: textSursa || SURSE[sursa] || SURSE.manual, cod: String(cod),
    provenienta: { tip: sursa === 'off' ? 'off' : 'manual', id: sursa === 'off' ? String(cod) : '', url: sursa === 'off' ? produs.url || '' : '', preluat: produs.preluat || '', verificat: sursa === 'off', numeSursa: produs.nume },
    creat: acum, modificat: acum,
  };
  if (produs.marca) al.marca = String(produs.marca).slice(0, 60);
  if (produs.portieGrame > 0) al.buc = [produs.portieGrame, 'porție', 'porții'];
  if (produs.ambalajGrame > 0) al.ambalajGrame = produs.ambalajGrame;
  return al;
}

// Produsul de afișat pentru un aliment salvat (a doua scanare: instant, fără internet).
function produsDinAliment(al) {
  return {
    cod: al.cod, nume: al.nume, marca: al.marca || '', per100: { kcal: al.kcal, proteine: al.proteine, carbohidrati: al.carbohidrati, grasimi: al.grasimi, fibre: al.fibre },
    portieGrame: Array.isArray(al.buc) && al.buc[1] === 'porție' ? al.buc[0] : null, ambalajGrame: al.ambalajGrame || null,
    avertizari: [], complet: true, url: (al.provenienta && al.provenienta.url) || '', preluat: (al.provenienta && al.provenienta.preluat) || '',
  };
}

// Butoanele rapide de cantitate: 1 porție (dacă e cunoscută), tot ambalajul, 100 g, ultima cantitate folosită.
function cantitatiRapide(produs, ultima) {
  const fmt = g => String(Math.round(g * 10) / 10).replace('.', ',');
  const rez = [];
  if (produs.portieGrame > 0) rez.push({ eticheta: `1 porție (${fmt(produs.portieGrame)} g)`, grame: produs.portieGrame });
  if (produs.ambalajGrame > 0) rez.push({ eticheta: `Tot ambalajul (${fmt(produs.ambalajGrame)} g)`, grame: produs.ambalajGrame });
  rez.push({ eticheta: '100 g', grame: 100 });
  if (ultima > 0 && !rez.some(x => x.grame === ultima)) rez.push({ eticheta: `Ca data trecută (${fmt(ultima)} g)`, grame: ultima });
  return rez;
}

// Articolul pentru masa din zi (aceeași formă ca la alimentele adăugate din căutare): valorile pentru gramele alese.
function articolDinProdus(produs, grame, { sursaTip = 'off', idSursa = '', preluat = '' } = {}) {
  const v = produs.per100;
  const f = grame / 100;
  const r1 = x => Math.round((x || 0) * f * 10) / 10;
  return {
    nume: produs.nume, cantitate: grame, unitate: 'g', grame, estimat: false,
    valori: { kcal: r1(v.kcal), proteine: r1(v.proteine), carbohidrati: r1(v.carbohidrati), grasimi: r1(v.grasimi), fibre: r1(v.fibre) },
    per100: { kcal: v.kcal, proteine: v.proteine, carbohidrati: v.carbohidrati, grasimi: v.grasimi, fibre: v.fibre || 0 },
    sursa: { tip: sursaTip, eticheta: sursaTip === 'off' ? 'Open Food Facts' : sursaTip === 'local' ? 'Alimentele tale' : 'Valori scrise de tine', nume: produs.nume, id: idSursa, url: produs.url || '', preluat },
  };
}

// Valorile introduse de mână (sau citite de pe etichetă, apoi verificate): numere plauzibile la 100 g.
function valideazaValoriManuale(v) {
  const r = {};
  for (const [c, max] of [['kcal', 900], ['proteine', 100], ['carbohidrati', 100], ['grasimi', 100], ['fibre', 100]]) {
    const x = typeof v[c] === 'string' ? Number(v[c].replace(',', '.')) : v[c];
    if (c === 'fibre' && (v[c] === '' || v[c] == null)) { r.fibre = 0; continue; }
    if (!(typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max)) return { ok: false, eroare: `Valoarea pentru ${({ kcal: 'calorii', proteine: 'proteine', carbohidrati: 'carbohidrați', grasimi: 'grăsimi', fibre: 'fibre' })[c]} trebuie să fie între 0 și ${max}.` };
    r[c] = x;
  }
  if (r.proteine + r.carbohidrati + r.grasimi > 100.5) return { ok: false, eroare: 'Proteinele, carbohidrații și grăsimile nu pot depăși împreună 100 g la 100 g.' };
  // Fără regula „fibre ≤ carbohidrați”: pe etichetele din UE carbohidrații NU includ fibrele (sunt trecute separat),
  // deci la semințe sau nuci fibrele pot fi mai multe decât carbohidrații (ex.: 7,8 g carbohidrați, 12,1 g fibre).
  return { ok: true, per100: r, avertizare: scanareBazeCod().plauzibilScanare(r) ? '' : 'Caloriile nu se potrivesc cu macronutrienții. Verifică încă o dată eticheta.' };
}

if (typeof module !== 'undefined') {
  module.exports = { valideazaCod, cifraControlCod, upcEInUpcACod, cheieCod, gasesteAlimentDupaCod, cantitateAmbalaj, produsDinOFF,
    alimentDinProdus, produsDinAliment, cantitatiRapide, articolDinProdus, valideazaValoriManuale };
}
