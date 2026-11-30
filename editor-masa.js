// Editorul comun de masă: lista de alimente cu toate uneltele ei (cantitate și unitate, „Poate fi:”, sursa valorilor cu
// variante din aplicație și din USDA / Open Food Facts, căutare, „Scriu eu valorile”, „Împarte”, scoatere, „Salvează în
// alimentele mele”), plus adăugarea de alimente, totalul și lista „Înainte de salvare”. Nu salvează nimic: primește
// articolele (forma de lucru de la scanare, cu `potrivire`) și le dă înapoi prin `editor.articole`.
// Folosit de ecranul de verificare de la scanare (scanare-ui.js); logica pură e în scanare-baze.js și scanare.js.

const TEXT_CAUTARE_SCAN = { cauta: 'Caut valorile în USDA…', alege: 'Am găsit mai multe variante — alege una.', negasit: 'Nu am găsit o potrivire sigură. Caută alt nume sau scrie valorile.', eroare: 'Căutarea nu a reușit. Alege din aplicație sau scrie valorile.', gol: 'Scrie numele, apoi alege sursa valorilor.' };
const fmtNrScan = x => String(Math.round(x * 10) / 10).replace('.', ',');

// optiuni:
//  articole        — lista de pornire (forma de lucru)
//  cuPreparare     — alegerea modului de preparare pe fiecare aliment (implicit da)
//  etichetaTotal   — textul de sub total (implicit „în total (estimare)”)
//  cautareSus      — blocul „Caută un aliment” deasupra listei (adăugarea fără poză)
//  indemnGol       — textul care ține locul totalului cât lista e goală (doar cu cautareSus)
//  laCodBare       — funcție pentru butonul „Cod de bare” (cu cautareSus, doar cât lista e goală)
//  ascunse         — sugestiile „Poate conține și…” (din poză)
//  butonAdauga     — textul butonului care adaugă un aliment gol (null = fără buton)
//  dupaTotal       — () => elemente puse între total și listă (ex. atenționările scanării)
//  laDesenare      — chemată după fiecare desenare completă (ex. butoanele de jos ale dialogului)
//  derulare        — () => elementul care derulează (ca poziția să rămână la redesenare)
//  adaugare        — { laCodBare } : blocul „Adaugă un aliment uitat” sub listă (căutare, „Cod de bare”, „Adaugă de mână”);
//                    folosit la editarea unei mese din „Ziua mea” (oprit la scanare)
function creeazaEditorMasa(optiuni = {}) {
  const o = { cuPreparare: true, etichetaTotal: 'în total (estimare)', cautareSus: false, indemnGol: '', laCodBare: null, ascunse: true,
    butonAdauga: 'Adaugă un aliment', dupaTotal: () => [], laDesenare: () => {}, derulare: () => null, adaugare: null, ...optiuni };
  const st = { articole: (o.articole || []).slice(), deschise: new Set(), avertizariCautare: [], manualDeschis: null, cautareRapida: '', rezultateExterne: null, probleme: [] };
  const rad = el('div', { class: 'editor-masa' });
  const activ = () => rad.isConnected;

  const editor = {
    element: rad,
    get articole() { return st.articole; },
    set articole(v) { st.articole = v.slice(); },
    get probleme() { return st.probleme; },
    set probleme(v) { st.probleme = v; },
    get avertizariCautare() { return st.avertizariCautare; },
    set avertizariCautare(v) { st.avertizariCautare = v; },
    get cautareRapida() { return st.cautareRapida; },
    set cautareRapida(v) { st.cautareRapida = v; },
    deseneaza, redeseneaza, cautaExtern, adaugaArticol, potrivesteLocal, verifica,
    // Un aliment deja gata (ex. produsul confirmat la codul de bare), la sfârșitul listei.
    adaugaLucru(a) { st.articole = [...st.articole, a]; st.probleme = []; },
    deschide(id) { st.deschise.add(id); },
  };

  function potrivesteLocal(a) {
    if (!a.nume.trim()) return { ...a, candidatiLocali: [], candidatiExterni: [], potrivire: null, stareCautare: 'gol' };
    const locali = candidatiLocaliScanare(a, toateAlimentele(), toateRetetele(), indexNutritie);
    // Un produs ambalat cu marcă se caută întâi exact (Open Food Facts / USDA Branded); varianta generică rămâne în listă.
    const ales = a.ambalat && a.marca ? null : alegeLocalScanare(locali);
    const b = { ...a, candidatiLocali: locali, candidatiExterni: a.candidatiExterni || [], potrivire: null, stareCautare: ales ? 'gata' : 'cauta' };
    return ales ? aplicaPotrivireScanare(b, ales) : b;
  }

  // USDA / Open Food Facts prin funcția Supabase, într-o singură cerere pentru toate alimentele date.
  async function cautaExtern(iduri, textManual = null) {
    const tinte = st.articole.filter(a => iduri.includes(a.id));
    if (!tinte.length) return;
    const cereri = tinte.map(a => ({ id: a.id, text: (textManual || a.numeEn || a.nume).trim().slice(0, 80), ambalat: Boolean(a.ambalat), marca: a.marca || '' }));
    const rezultate = new Map();
    const deTrimis = [];
    for (const c of cereri) {
      const dinCache = citesteCacheCautari(localStorage, cheieCautareScanare(c));
      if (dinCache) rezultate.set(c.id, dinCache); else deTrimis.push(c);
    }
    if (deTrimis.length) {
      if (!sinc.utilizator || !sinc.adaptor || typeof sinc.adaptor.functie !== 'function' || navigator.onLine === false) {
        for (const c of deTrimis) rezultate.set(c.id, null);
        st.avertizariCautare = [navigator.onLine === false ? 'Fără internet: nu pot căuta în USDA acum. Alege din aplicație sau scrie valorile.' : 'Căutarea în USDA cere contul din cloud.'];
      } else {
        try {
          const r = await sinc.adaptor.functie('scanare', { actiune: 'cauta', cereri: deTrimis });
          st.avertizariCautare = Array.isArray(r && r.avertizari) ? r.avertizari.map(String).slice(0, 4) : [];
          for (const x of (r && Array.isArray(r.rezultate) ? r.rezultate : [])) {
            const c = deTrimis.find(y => y.id === x.id);
            if (!c) continue;
            const lista = Array.isArray(x.candidati) ? x.candidati : [];
            rezultate.set(c.id, lista);
            if (lista.length || !st.avertizariCautare.length) scrieCacheCautari(localStorage, cheieCautareScanare(c), lista);
          }
        } catch (err) {
          console.warn(err);
          st.avertizariCautare = [mesajEroareScanare(err).text || 'Căutarea în bazele de date nu a reușit.'];
          for (const c of deTrimis) if (!rezultate.has(c.id)) rezultate.set(c.id, null);
        }
      }
    }
    for (const t of tinte) {
      const lista = rezultate.get(t.id);
      actualizeaza(t.id, a => {
        if (lista == null) return { ...a, stareCautare: a.potrivire ? 'gata' : 'eroare' };
        const { candidati, ales } = ordoneazaExterneScanare(a, lista);
        const b = { ...a, candidatiExterni: candidati };
        if (textManual) return { ...b, stareCautare: a.potrivire ? 'gata' : 'alege' };
        if (ales && !a.potrivire) return aplicaPotrivireScanare(b, ales);
        return { ...b, stareCautare: a.potrivire ? 'gata' : (candidati.length || a.candidatiLocali.length ? 'alege' : 'negasit') };
      });
      const x = st.articole.find(a => a.id === t.id);
      if (x && (textManual || !x.potrivire)) st.deschise.add(t.id);
    }
    redeseneaza();
  }

  // Redesenarea păstrează focusul (dacă scrii într-un câmp când sosesc rezultatele) și poziția derulării.
  function redeseneaza() {
    if (!activ()) return;
    const act = document.activeElement;
    const card = act && act.closest && act.closest('.scan-aliment');
    const id = card && rad.contains(card) && card.dataset.id;
    const clasa = act && act.classList && [...act.classList].find(c => c.startsWith('scan-'));
    const d = o.derulare();
    const sus = d ? d.scrollTop : 0;
    deseneaza();
    if (d) d.scrollTop = sus;
    if (id && clasa) {
      const e = rad.querySelector(`[data-id="${id}"] .${clasa}`);
      if (e) e.focus({ preventScroll: true });
    }
  }

  function deseneaza() {
    const lista = el('div', { class: 'scan-lista' }, st.articole.map(cardArticol));
    const avert = st.avertizariCautare.length ? el('div', { class: 'scan-atentie' }, st.avertizariCautare.map(t => el('p', { text: t }))) : null;
    const probleme = st.probleme.length ? el('div', { class: 'scan-eroare scan-probleme', role: 'alert' }, [el('strong', { text: 'Înainte de salvare:' }), el('ul', {}, st.probleme.map(t => el('li', { text: t })))]) : null;
    let copii;
    if (o.cautareSus) {
      copii = [
        blocCautare(),
        o.laCodBare && !st.articole.length ? buton({ text: 'Cod de bare', icon: 'codbare', tip: 'secundar', lat: true, onclick: o.laCodBare }) : null,
        st.articole.length ? blocTotal() : el('p', { class: 'nota', text: o.indemnGol }),
        avert, lista, probleme,
      ];
    } else {
      const ascunse = o.ascunse ? ascunseDeAdaugat(st.articole) : [];
      copii = [
        blocTotal(), ...(o.dupaTotal() || []), avert, lista,
        ascunse.length ? el('div', { class: 'scan-ascunse' }, [
          el('p', { class: 'nota', text: 'Poate conține și ingrediente care nu se văd. Adaugă-le dacă știi că sunt:' }),
          el('div', { class: 'scan-chips' }, ascunse.map(x => el('button', { type: 'button', class: 'chip', onclick: () => adaugaArticol(x) }, [iconita('plus', 'iconita mica'), el('span', { text: x })]))),
        ]) : null,
        o.butonAdauga && !o.adaugare ? buton({ text: o.butonAdauga, icon: 'plus', tip: 'secundar', lat: true, onclick: () => adaugaArticol('') }) : null,
        o.adaugare ? blocAdaugare() : null,
        probleme,
      ];
    }
    rad.replaceChildren(...copii.filter(Boolean));
    o.laDesenare();
  }

  // Ce împiedică salvarea; dacă e ceva, se arată și se derulează la listă. Întoarce true când se poate salva.
  function verifica() {
    st.probleme = problemeSalvareScanare(st.articole);
    if (!st.probleme.length) return true;
    redeseneaza();
    const b = rad.querySelector('.scan-probleme');
    if (b) b.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return false;
  }

  // „Adaugă un aliment uitat”: căutarea (aplicație → USDA, cu „valori scrise de tine”), codul de bare, un rând gol.
  function blocAdaugare() {
    return el('div', { class: 'editor-adauga' }, [
      el('p', { class: 'sectiune-eticheta', text: 'Adaugă un aliment uitat' }),
      blocCautare(),
      el('div', { class: 'editor-adauga-butoane' }, [
        o.adaugare.laCodBare ? buton({ text: 'Cod de bare', icon: 'codbare', tip: 'secundar', mic: true, onclick: o.adaugare.laCodBare }) : null,
        buton({ text: 'Adaugă de mână', icon: 'plus', tip: 'fantoma', mic: true, onclick: () => adaugaArticol('') }),
      ].filter(Boolean)),
    ]);
  }

  // ---------- Căutarea unui aliment: întâi în aplicație (pe loc), apoi, la cerere, în USDA / Open Food Facts ----------
  function blocCautare() {
    const rezultate = el('div', { class: 'scan-variante scan-rezultate-aliment', role: 'group', 'aria-label': 'Rezultate' });
    const input = el('input', { type: 'search', value: st.cautareRapida, maxlength: '80', placeholder: 'ex.: măr, iaurt grecesc, nuci', 'aria-label': 'Caută un aliment', autocomplete: 'off' });
    const deseneazaRez = () => {
      const t = st.cautareRapida.trim();
      if (t.length < 2) { rezultate.replaceChildren(); return; }
      const locale = cautaLocalScanare(t, { preparare: 'necunoscut' }, toateAlimentele(), toateRetetele(), indexNutritie);
      const ext = st.rezultateExterne && st.rezultateExterne.text === t ? st.rezultateExterne : null;
      const lista = [...locale, ...(ext ? ext.candidati : [])];
      rezultate.replaceChildren(...[
        ...lista.map(c => el('button', { type: 'button', class: 'scan-varianta', onclick: () => adaugaGasit(c, t) }, [
          el('span', { class: 'scan-varianta-nume', text: c.nume }),
          el('span', { class: 'nota nota-mica', text: `${c.eticheta} · ${c.tip === 'reteta' ? `${Math.round(c.valoriPortie.kcal)} kcal / porție` : `${Math.round(c.per100.kcal)} kcal / 100 g`}${c.portii && c.portii[0] ? ` · ${c.portii[0].unu ? `1 ${c.portii[0].unu}` : c.portii[0].nume} ≈ ${Math.round(c.portii[0].grame)} g` : ''}` }),
        ])),
        ext && !ext.candidati.length ? el('p', { class: 'nota nota-mica', text: 'Nimic în USDA pentru acest nume. Încearcă în engleză (ex. „apple, raw”) sau scrie valorile de pe etichetă după ce adaugi alimentul.' }) : null,
        ext && ext.eroare ? el('p', { class: 'nota nota-mica', text: ext.eroare }) : null,
        !ext ? buton({ text: ext === null && st.rezultateExterne && st.rezultateExterne.inCurs === t ? 'Caut în USDA…' : `Caută „${t}” și în USDA`, icon: 'cauta', tip: 'fantoma', mic: true, onclick: () => cautaAlimentExtern(t) }) : null,
        el('button', { type: 'button', class: 'scan-varianta scan-varianta-noua', onclick: () => {
          const a = { ...articolGolScanare(articolManualScanare(t)), candidatiLocali: locale, candidatiExterni: ext ? ext.candidati : [], stareCautare: 'alege' };
          st.articole = [...st.articole, a]; st.deschise.add(a.id); st.cautareRapida = ''; st.manualDeschis = a.id; deseneaza();
        } }, [el('span', { class: 'scan-varianta-nume', text: `„${t}” cu valori scrise de tine` }), el('span', { class: 'nota nota-mica', text: 'de pe etichetă, la 100 g' })]),
      ].filter(Boolean));
    };
    input.addEventListener('input', () => { st.cautareRapida = input.value; deseneazaRez(); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const prim = rezultate.querySelector('.scan-varianta'); if (prim) prim.click(); } });
    deseneazaRez();
    return el('div', { class: 'scan-cauta-aliment' }, [el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: st.articole.length ? 'Adaugă încă un aliment' : 'Caută un aliment' }), input]), rezultate]);
  }

  async function cautaAlimentExtern(text) {
    if (!sinc.utilizator || !sinc.adaptor || typeof sinc.adaptor.functie !== 'function' || navigator.onLine === false) {
      st.rezultateExterne = { text, candidati: [], eroare: navigator.onLine === false ? 'Fără internet: caută doar în aplicație.' : 'Căutarea în USDA cere contul din cloud (Setări → Cont).' };
      return redeseneaza();
    }
    st.rezultateExterne = { inCurs: text };
    redeseneaza();
    const cerere = { id: 'r', text, ambalat: false, marca: '' };
    let lista = citesteCacheCautari(localStorage, cheieCautareScanare(cerere));
    let eroare = '';
    if (!lista) {
      try {
        const r = await sinc.adaptor.functie('scanare', { actiune: 'cauta', cereri: [cerere] });
        lista = (r && r.rezultate && r.rezultate[0] && r.rezultate[0].candidati) || [];
        if (r && r.avertizari && r.avertizari.length) eroare = r.avertizari[0]; else scrieCacheCautari(localStorage, cheieCautareScanare(cerere), lista);
      } catch (err) { lista = []; eroare = mesajEroareScanare(err).text || 'Căutarea nu a reușit.'; }
    }
    const { candidati } = ordoneazaExterneScanare({ nume: text, numeEn: text, preparare: 'necunoscut' }, lista);
    st.rezultateExterne = { text, candidati, eroare };
    redeseneaza();
  }

  function adaugaGasit(p, textCautat) {
    const a = articolDinCautareScanare(articolManualScanare(numeDinCautareScanare(p, textCautat)), p);
    st.articole = [...st.articole, a];
    st.cautareRapida = '';
    st.rezultateExterne = null;
    st.probleme = [];
    deseneaza();
    const c = rad.querySelector(`[data-id="${a.id}"] .scan-cantitate`);
    if (c) setTimeout(() => { c.focus(); c.select(); }, 30);
  }

  // ---------- Totalul ----------
  function blocTotal() {
    const b = el('div', { class: 'scan-total', 'aria-live': 'polite' });
    umpleTotal(b);
    return b;
  }
  function umpleTotal(b) {
    const t = totalScanare(st.articole);
    const v = t.valori;
    const fmt = x => String(x).replace('.', ',');
    const extra = [`fibre ${fmt(v.fibre)} g`, t.zahar != null ? `zahăr ${fmt(t.zahar)} g` : null, t.saturate != null ? `grăsimi saturate ${fmt(t.saturate)} g` : null].filter(Boolean).join(' · ');
    b.replaceChildren(...[
      panouNutritional(v, o.etichetaTotal),
      t.zahar != null || t.saturate != null ? el('p', { class: 'nota nota-mica', text: extra.replace(/^fibre [^·]+· ?/, '') }) : null,
      t.lipsa ? el('p', { class: 'scan-total-lipsa', text: `${plural(t.lipsa, 'aliment nu are', 'alimente nu au')} încă valori și nu ${t.lipsa === 1 ? 'e inclus' : 'sunt incluse'} în total.` }) : null,
    ].filter(Boolean));
  }
  function actualizeazaTotal() {
    const b = rad.querySelector('.scan-total');
    if (b) umpleTotal(b);
  }

  // ---------- Operații pe articole ----------
  // „Împarte”: un aliment cu mai multe nume devine alimente separate, fiecare căutat în aplicație și apoi în USDA.
  function imparte(id) {
    const k = st.articole.findIndex(a => a.id === id);
    if (k < 0) return;
    const parti = imparteArticolScanare(st.articole[k], () => `sa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`);
    if (!parti) return;
    const noi = parti.map(potrivesteLocal);
    st.articole = [...st.articole.slice(0, k), ...noi, ...st.articole.slice(k + 1)];
    st.deschise.delete(id);
    deseneaza();
    const deCautat = noi.filter(a => a.stareCautare === 'cauta').map(a => a.id);
    if (deCautat.length) cautaExtern(deCautat);
    const prim = rad.querySelector(`[data-id="${noi[0].id}"]`);
    if (prim) prim.scrollIntoView({ block: 'center', behavior: 'smooth' });
    notifica(`Împărțit în ${noi.length} alimente. Verifică gramajele: s-au împărțit egal.`, 'info', 4500);
  }

  function adaugaArticol(nume) {
    const a = articolGolScanare(articolManualScanare(nume));
    st.articole = [...st.articole, nume ? potrivesteLocal(a) : a];
    const nou = st.articole[st.articole.length - 1];
    if (!nou.potrivire && nume) st.deschise.add(nou.id);
    deseneaza();
    const camp = rad.querySelector(`[data-id="${a.id}"] ${nume ? '.scan-cantitate' : '.scan-nume'}`);
    if (camp) setTimeout(() => { camp.focus(); camp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 30);
    return nou;
  }

  function actualizeaza(id, f) {
    st.articole = st.articole.map(a => (a.id === id ? f(a) : a));
    return st.articole.find(a => a.id === id);
  }

  function reimprospateazaCard(id) {
    const card = rad.querySelector(`.scan-aliment[data-id="${id}"]`);
    if (card && card.reimprospateaza) card.reimprospateaza(); else redeseneaza();
    actualizeazaTotal();
  }

  // ---------- Cardul unui aliment ----------
  function cardArticol(a) {
    const inc = INCREDERI_SCANARE[a.incredere] || INCREDERI_SCANARE.scazuta;
    const nume = el('input', { type: 'text', class: 'scan-nume', maxlength: '80', value: a.nume, placeholder: 'Numele alimentului', 'aria-label': 'Numele alimentului' });
    nume.addEventListener('input', () => actualizeaza(a.id, x => ({ ...x, nume: nume.value })));
    // Numele nou caută în aplicație, dar actualizează doar sursa din card (focusul rămâne unde l-ai mutat, ex. la cantitate).
    nume.addEventListener('change', () => {
      const x = st.articole.find(y => y.id === a.id);
      if (x && !x.potrivire && x.nume.trim()) {
        const y = actualizeaza(a.id, potrivesteLocal);
        if (!y.potrivire) st.deschise.add(a.id);
        reimprospateazaCard(a.id);
      }
    });
    const cantitate = el('input', { type: 'number', class: 'scan-cantitate', inputmode: 'decimal', min: '0.1', max: '3000', step: 'any', value: a.cantitate == null ? '' : String(a.cantitate), 'aria-label': `Cantitate pentru ${a.nume || 'aliment'}` });
    const unitati = unitatiArticolScanare(a);
    const unitate = el('select', { class: 'scan-unitate', 'aria-label': 'Unitatea de măsură' }, unitati.map(u => el('option', { value: u.id, text: u.nume })));
    unitate.value = unitati.some(u => u.id === a.unitate) ? a.unitate : unitati[0].id;
    const insigna = el('span', { class: 'scan-insigna' });
    const valori = el('p', { class: 'scan-valori' });
    const gramaj = el('span', { class: 'nota nota-mica scan-gramaj-text' });
    const deseneazaCard = x => {
      const e = etichetaGramajScanare(x);
      insigna.textContent = e.text;
      insigna.className = `scan-insigna scan-insigna-${e.clasa}`;
      const reteta = x.potrivire && x.potrivire.tip === 'reteta';
      const portii = reteta && x.unitate !== 'portie' ? portiiRetetaScanare(x) : null;
      gramaj.textContent = [x.unitate !== 'g' && x.grame != null ? `= ${fmtNrScan(x.grame)} g` : '', portii ? `= ${fmtNrScan(portii)} ${portii === 1 ? 'porție' : 'porții'}` : '', textIntervalScanare(x)].filter(Boolean).join(' · ');
      const v = valoriArticolScanare(x);
      valori.textContent = v ? textValoriScanare(v) : (x.potrivire ? 'Scrie cantitatea ca să calculez valorile.' : 'Fără valori încă — alege sursa de mai jos.');
      valori.classList.toggle('scan-valori-lipsa', !v);
    };
    deseneazaCard(a);
    cantitate.addEventListener('input', () => { deseneazaCard(actualizeaza(a.id, x => seteazaCantitateScanare(x, cantitate.value))); actualizeazaTotal(); });
    unitate.addEventListener('change', () => {
      const x = actualizeaza(a.id, y => seteazaUnitateScanare(y, unitate.value));
      cantitate.value = x.cantitate == null ? '' : String(x.cantitate);
      deseneazaCard(x); actualizeazaTotal();
    });
    let prep = null;
    if (o.cuPreparare) {
      prep = el('select', { class: 'scan-preparare', 'aria-label': 'Mod de preparare' }, PREPARARI_SCANARE.map(p => el('option', { value: p.id, text: p.nume })));
      prep.value = a.preparare;
      prep.addEventListener('change', () => { actualizeaza(a.id, x => ({ ...x, preparare: prep.value })); redeseneaza(); });
    }
    const detalii = [
      (a.vizibile || []).length ? `Se vede: ${a.vizibile.join(', ')}.` : '',
      (a.ascunse || []).length ? `Poate conține, fără să se vadă: ${a.ascunse.join(', ')}.` : '',
      a.marca ? `Marca de pe ambalaj: ${a.marca}.` : '',
      a.note,
    ].filter(Boolean);
    const alternative = a.alternative || [];
    const card = el('div', { class: `scan-aliment scan-${inc.clasa}`, 'data-id': a.id }, [
      el('div', { class: 'scan-aliment-sus' }, [
        nume,
        el('span', { class: `scan-incredere scan-incredere-${inc.clasa}`, text: inc.text }),
        buton({ icon: 'cos', tip: 'fantoma', mic: true, eticheta: `Șterge ${a.nume || 'alimentul'}`, onclick: () => { st.articole = st.articole.filter(x => x.id !== a.id); deseneaza(); } }),
      ]),
      inc.detaliu ? el('p', { class: 'nota nota-mica scan-incredere-text', text: inc.detaliu }) : null,
      partiNumeScanare(a.nume) ? el('div', { class: 'scan-imparte' }, [
        el('span', { class: 'nota nota-mica', text: `Pare să fie mai multe alimente: ${partiNumeScanare(a.nume).join(' + ')}.` }),
        buton({ text: 'Împarte', icon: 'schimba', tip: 'secundar', mic: true, eticheta: `Împarte ${a.nume} în alimente separate`, onclick: () => imparte(a.id) }),
      ]) : null,
      alternative.length ? el('div', { class: 'scan-chips' }, [
        el('span', { class: 'nota nota-mica', text: 'Poate fi:' }),
        ...alternative.map(alt => el('button', { type: 'button', class: 'chip', onclick: () => {
          const x = actualizeaza(a.id, y => potrivesteLocal({ ...y, nume: alt, numeEn: '', alternative: [y.nume, ...(y.alternative || []).filter(z => z !== alt)].slice(0, 3), incredere: 'medie', candidatiExterni: [] }));
          if (!x.potrivire) st.deschise.add(a.id);
          deseneaza();
        } }, [el('span', { text: alt })])),
      ]) : null,
      el('div', { class: 'scan-aliment-jos' }, [el('div', { class: 'scan-gramaj' }, [cantitate, unitate]), prep]),
      el('div', { class: 'scan-aliment-info' }, [insigna, gramaj]),
      valori,
      blocSursa(a),
      detalii.length ? el('details', { class: 'scan-detalii' }, [el('summary', { text: 'Detalii' }), ...detalii.map(t => el('p', { class: 'nota nota-mica', text: t }))]) : null,
    ].filter(Boolean));
    card.reimprospateaza = () => {
      const x = st.articole.find(y => y.id === a.id);
      if (!x) return;
      const u = unitatiArticolScanare(x);
      unitate.replaceChildren(...u.map(v => el('option', { value: v.id, text: v.nume })));
      unitate.value = u.some(v => v.id === x.unitate) ? x.unitate : u[0].id;
      card.querySelector('.scan-sursa-bloc').replaceWith(blocSursa(x));
      deseneazaCard(x);
    };
    return card;
  }

  // Sursa valorilor + lista de variante (din aplicație și din USDA / Open Food Facts) + căutare + valori scrise de tine.
  function blocSursa(a) {
    const p = a.potrivire;
    const deschis = st.deschise.has(a.id);
    const comuta = () => { if (deschis) st.deschise.delete(a.id); else st.deschise.add(a.id); redeseneaza(); };
    const av = avertizariPotrivireScanare(a);
    const cap = p ? el('div', { class: `scan-sursa scan-sursa-${p.tip}` }, [
      el('div', { class: 'scan-sursa-text' }, [
        el('span', { class: 'scan-sursa-eticheta', text: p.eticheta }),
        el('span', { class: 'scan-sursa-nume', text: p.nume }),
        p.detaliu ? el('span', { class: 'nota nota-mica', text: p.detaliu + (p.preluat ? ` · preluat ${p.preluat}` : '') }) : null,
        p.url ? el('a', { href: p.url, target: '_blank', rel: 'noopener', class: 'nota nota-mica', text: 'Vezi înregistrarea la sursă' }) : null,
      ].filter(Boolean)),
      buton({ text: deschis ? 'Gata' : 'Schimbă', tip: 'fantoma', mic: true, eticheta: `Schimbă sursa valorilor pentru ${a.nume || 'aliment'}`, onclick: comuta }),
    ]) : el('div', { class: 'scan-sursa scan-sursa-lipsa' }, [
      el('span', { class: 'scan-sursa-text' }, [a.stareCautare === 'cauta' ? el('span', { class: 'scan-rotita scan-rotita-mica', 'aria-hidden': 'true' }) : null, el('span', { text: TEXT_CAUTARE_SCAN[a.stareCautare] || TEXT_CAUTARE_SCAN.gol })].filter(Boolean)),
      a.stareCautare !== 'cauta' ? buton({ text: deschis ? 'Gata' : 'Alege valorile', tip: deschis ? 'fantoma' : 'secundar', mic: true, onclick: comuta }) : null,
    ].filter(Boolean));
    return el('div', { class: 'scan-sursa-bloc' }, [
      cap,
      av.length ? el('ul', { class: 'scan-avertizari' }, av.map(t => el('li', { text: t }))) : null,
      poateIntraInBibliotecaScanare(a) && !deschis ? blocBiblioteca(a) : null,
      deschis ? panouPotriviri(a) : null,
    ].filter(Boolean));
  }

  // „Salvează în alimentele mele”: cu sursa, id-ul, linkul și data preluării; verifică întâi dacă îl ai deja.
  function blocBiblioteca(a) {
    if (a.salvatInBiblioteca) return el('p', { class: 'nota nota-mica scan-biblioteca-ok' }, [iconita('bifa', 'iconita mica'), el('span', { text: ' Salvat în alimentele tale.' })]);
    const dup = duplicatAlimentScanare(alimenteMele, a);
    if (dup) {
      return el('div', { class: 'scan-biblioteca' }, [
        el('span', { class: 'nota nota-mica', text: `Ai deja „${dup.nume}” în alimentele tale.` }),
        buton({ text: 'Folosește-l', tip: 'fantoma', mic: true, onclick: () => {
          actualizeaza(a.id, x => aplicaPotrivireScanare(x, potrivireDinAliment(dup, x)));
          reimprospateazaCard(a.id);
        } }),
      ]);
    }
    return el('div', { class: 'scan-biblioteca' }, [
      buton({ text: 'Salvează în alimentele mele', icon: 'descarca', tip: 'fantoma', mic: true, eticheta: `Salvează ${a.nume} în alimentele mele`, onclick: async () => {
        let al;
        try { al = alimentDinScanare(a, idNutritieNou()); } catch (err) { notifica(err.message, 'eroare'); return; }
        try {
          await salveazaAlimentMeu(al);
          await reincarcaNutritie();
        } catch (err) { console.error(err); notifica(mesajEroareSalvare(err, 'Alimentul nu a putut fi salvat.'), 'eroare'); return; }
        actualizeaza(a.id, x => ({ ...x, salvatInBiblioteca: al.id }));
        reimprospateazaCard(a.id);
        notifica(`„${al.nume}” e acum în alimentele tale (Rețete → Alimente). Îl poți edita acolo: categorie, alergeni, note.`, 'succes', 5000);
      } }),
    ]);
  }

  function randPotrivire(a, c) {
    const act = a.potrivire && a.potrivire.tip === c.tip && a.potrivire.id === c.id;
    const val = c.tip === 'reteta' ? `${Math.round(c.valoriPortie.kcal)} kcal / porție` : `${Math.round(c.per100.kcal)} kcal / 100 g`;
    return el('button', { type: 'button', class: 'scan-varianta' + (act ? ' activ' : ''), 'aria-pressed': act ? 'true' : 'false', onclick: () => {
      actualizeaza(a.id, x => aplicaPotrivireScanare(x, c));
      st.deschise.delete(a.id);
      redeseneaza();
    } }, [
      el('span', { class: 'scan-varianta-nume', text: c.nume }),
      el('span', { class: 'nota nota-mica', text: `${c.eticheta} · ${val}${c.marca ? ` · ${c.marca}` : ''}` }),
      (c.avertizari || []).length && c.tip !== 'reteta' ? el('span', { class: 'nota nota-mica scan-varianta-atentie', text: c.avertizari[0] }) : null,
    ].filter(Boolean));
  }

  function panouPotriviri(a) {
    const variante = [...(a.candidatiLocali || []), ...(a.candidatiExterni || [])];
    const cauta = el('input', { type: 'search', class: 'scan-cauta', maxlength: '80', value: a.cautareText || a.numeEn || a.nume, 'aria-label': 'Caută alt aliment', placeholder: 'ex.: chicken breast roasted / piept de pui' });
    const ruleaza = () => {
      const t = cauta.value.trim();
      if (t.length < 2) return;
      actualizeaza(a.id, x => ({ ...x, cautareText: t, candidatiLocali: cautaLocalScanare(t, x, toateAlimentele(), toateRetetele(), indexNutritie), candidatiExterni: [], stareCautare: x.potrivire ? 'gata' : 'cauta' }));
      redeseneaza();
      cautaExtern([a.id], t);
    };
    cauta.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ruleaza(); } });
    const manual = st.manualDeschis === a.id;
    return el('div', { class: 'scan-potriviri' }, [
      variante.length ? el('div', { class: 'scan-variante', role: 'group', 'aria-label': 'Variante găsite' }, variante.map(c => randPotrivire(a, c)))
        : el('p', { class: 'nota nota-mica', text: a.stareCautare === 'cauta' ? 'Caut…' : 'Nicio variantă găsită încă.' }),
      el('div', { class: 'scan-cauta-rand' }, [cauta, buton({ text: 'Caută', icon: 'cauta', tip: 'secundar', mic: true, onclick: ruleaza })]),
      el('p', { class: 'nota nota-mica', text: 'Caută întâi în aplicație, apoi în USDA (în engleză se găsește mai mult). Starea contează: „cooked/roasted” ≠ „raw”.' }),
      manual ? formularValori(a) : buton({ text: 'Scriu eu valorile (de pe etichetă)', icon: 'editeaza', tip: 'fantoma', mic: true, onclick: () => { st.manualDeschis = a.id; redeseneaza(); } }),
    ]);
  }

  function formularValori(a) {
    const camp = (cheie, et) => el('label', { class: 'scan-manual-camp' }, [el('span', { class: 'nota nota-mica', text: et }), el('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', 'data-camp': cheie, 'aria-label': `${et} la 100 g` })]);
    const f = el('div', { class: 'scan-manual' }, [
      el('p', { class: 'nota nota-mica', text: 'Valorile la 100 g (de pe eticheta produsului):' }),
      el('div', { class: 'scan-manual-campuri' }, [camp('kcal', 'kcal'), camp('proteine', 'Proteine g'), camp('carbohidrati', 'Carbohidrați g'), camp('grasimi', 'Grăsimi g'), camp('fibre', 'Fibre g')]),
      el('p', { class: 'scan-eroare-mica', role: 'alert' }),
      el('div', { class: 'scan-manual-butoane' }, [
        buton({ text: 'Renunță', tip: 'fantoma', mic: true, onclick: () => { st.manualDeschis = null; redeseneaza(); } }),
        buton({ text: 'Folosește valorile', tip: 'principal', mic: true, onclick: () => {
          const v = {};
          f.querySelectorAll('input[data-camp]').forEach(i => { v[i.dataset.camp] = i.value; });
          const p = potrivireManualaScanare(v);
          if (!p) { f.querySelector('.scan-eroare-mica').textContent = 'Completează kcal, proteine, carbohidrați și grăsimi (la 100 g, valori posibile).'; return; }
          actualizeaza(a.id, x => aplicaPotrivireScanare(x, p));
          st.manualDeschis = null; st.deschise.delete(a.id);
          redeseneaza();
        } }),
      ]),
    ]);
    return f;
  }

  return editor;
}
