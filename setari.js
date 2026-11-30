// Setările aplicației. Se țin în localStorage (citire sincronă la pornire)
// și se includ în backup, ca să nu se piardă la mutarea pe alt telefon.

// inaltimeCm și obiectiv (greutatea țintă) vin din ecranul Corp (etapa 6); obiectiv: { tinta, start, dela }.
// retetePreferate: id-urile rețetelor marcate ca favorite (nutriție).
// Nutriție (etapa 3): tinteNutritie { kcal, proteine?, carbohidrati?, grasimi?, fibre?, estimat? } și profilul pentru
// estimare: anNastere, sex ('m' | 'f'), activitate, scopNutritie (vezi nutritie-zi.js). Toate opționale.
// preferinteNutritie (etapa 5): { dieta[], alergii[], stil[], excluse[], preferate[], timpMaxim } (vezi nutritie-generator.js).
// mod (Faza 1 din 3.0): 'gym' | 'mealprep' — modul aplicației ales ultima dată (vezi tema.js).
// necesarAdaptiv (etapa 7): { pornit, ziVerificare, ritmMasa?, ritmSlabire?, proteinePeKg?, raspunsLa? } și
// istoricTinte: [{ data, vechi, noi, necesar }] — vezi necesar-adaptiv.js. Intră în backup și în sincronizare.
// cafeleZilnice (Faza 4): cafeaua care se pune singură în fiecare zi (vezi cafea.js); limitaCofeina: mg pe zi (implicit 400, EFSA).
const SETARI_IMPLICITE = { minRep: 8, maxRep: 12, pasKg: 2.5, ecranAprins: true, pauzaSec: 90, pauzaAutomata: true, semnal: true, notificariPauza: false,
  inaltimeCm: null, obiectiv: null, obiectivSaptamanal: 3, retetePreferate: [],
  tinteNutritie: null, anNastere: null, sex: null, activitate: null, scopNutritie: null, preferinteNutritie: null, mod: 'gym', tema: 'intunecata', profil: {},
  cafeleZilnice: [], limitaCofeina: 400, pozeScanare: '30', limitaScanari: null, meseDinPoze: 'cuPoza',
  necesarAdaptiv: { pornit: true, ziVerificare: 1 }, istoricTinte: [], echipamentSala: [] };
const setari = { ...SETARI_IMPLICITE };

// Corectează valorile venite din stocare sau dintr-un backup; ce nu e valid revine la implicit.
function curataSetari(sursa) {
  const rez = {};
  const intreg = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  if (intreg(sursa.minRep, 1, 50)) rez.minRep = sursa.minRep;
  if (intreg(sursa.maxRep, 1, 50)) rez.maxRep = sursa.maxRep;
  if (rez.minRep && rez.maxRep && rez.minRep > rez.maxRep) { delete rez.minRep; delete rez.maxRep; }
  if (typeof sursa.pasKg === 'number' && sursa.pasKg > 0 && sursa.pasKg <= 20) rez.pasKg = sursa.pasKg;
  if (typeof sursa.ecranAprins === 'boolean') rez.ecranAprins = sursa.ecranAprins;
  if (typeof sursa.pauzaAutomata === 'boolean') rez.pauzaAutomata = sursa.pauzaAutomata;
  if (typeof sursa.semnal === 'boolean') rez.semnal = sursa.semnal;
  if (typeof sursa.notificariPauza === 'boolean') rez.notificariPauza = sursa.notificariPauza;
  if (intreg(sursa.pauzaSec, 10, 600)) rez.pauzaSec = sursa.pauzaSec;
  if (intreg(sursa.obiectivSaptamanal, 1, 7)) rez.obiectivSaptamanal = sursa.obiectivSaptamanal;
  const numar = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  if (numar(sursa.inaltimeCm, 100, 250)) rez.inaltimeCm = sursa.inaltimeCm;
  const o = sursa.obiectiv;
  if (o && typeof o === 'object' && numar(o.tinta, 20, 300) && numar(o.start, 20, 300) && typeof o.dela === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.dela)) {
    rez.obiectiv = { tinta: o.tinta, start: o.start, dela: o.dela };
  }
  if (Array.isArray(sursa.retetePreferate)) {
    rez.retetePreferate = [...new Set(sursa.retetePreferate.filter(x => typeof x === 'string' && x.length > 0 && x.length <= 80))].slice(0, 1000);
  }
  const tinte = curataTinte(sursa.tinteNutritie);
  if (tinte) rez.tinteNutritie = tinte;
  if (intreg(sursa.anNastere, 1900, new Date().getFullYear() - 10)) rez.anNastere = sursa.anNastere;
  if (sursa.sex === 'm' || sursa.sex === 'f') rez.sex = sursa.sex;
  if (NIVELURI_ACTIVITATE.some(a => a.id === sursa.activitate)) rez.activitate = sursa.activitate;
  if (SCOPURI_NUTRITIE.some(s => s.id === sursa.scopNutritie)) rez.scopNutritie = sursa.scopNutritie;
  if (sursa.mod === 'gym' || sursa.mod === 'mealprep') rez.mod = sursa.mod;
  if (['intunecata', 'deschisa', 'sistem'].includes(sursa.tema)) rez.tema = sursa.tema;
  const pref = curataPreferinteNutritie(sursa.preferinteNutritie);
  if (pref) rez.preferinteNutritie = pref;
  if (Array.isArray(sursa.cafeleZilnice)) rez.cafeleZilnice = curataCafeleZilnice(sursa.cafeleZilnice);
  if (intreg(sursa.limitaCofeina, 50, 1000)) rez.limitaCofeina = sursa.limitaCofeina;
  // Scanarea meselor (etapa 4): câte zile se păstrează pozele ('nu' | '30' | '90' | 'mereu') și limita ta de scanări pe zi (null = a serverului).
  if (['nu', '30', '90', 'mereu'].includes(sursa.pozeScanare)) rez.pozeScanare = sursa.pozeScanare;
  // Partea 3: mesele din poze salvate la Rețete (cu poză / fără poză / deloc); istoricul scanărilor are setarea lui.
  if (['cuPoza', 'faraPoza', 'nu'].includes(sursa.meseDinPoze)) rez.meseDinPoze = sursa.meseDinPoze;
  if (sursa.limitaScanari === null || intreg(sursa.limitaScanari, 1, 200)) rez.limitaScanari = sursa.limitaScanari;
  // Echipamentul din sala ta (etapa 7, funcția 3): gol = totul disponibil
  if (Array.isArray(sursa.echipamentSala)) rez.echipamentSala = curataEchipamentSala(sursa.echipamentSala);
  // Necesarul adaptiv (etapa 7)
  if (sursa.necesarAdaptiv && typeof sursa.necesarAdaptiv === 'object') rez.necesarAdaptiv = curataNecesarAdaptiv(sursa.necesarAdaptiv);
  if (Array.isArray(sursa.istoricTinte)) rez.istoricTinte = curataIstoricTinte(sursa.istoricTinte);
  // Profilul unic (etapa 4): din setari.profil, cu câmpurile vechi ca oglindă (vezi corp-calcul.js).
  const profil = profilDinSetari({ ...sursa, ...rez, profil: sursa.profil });
  Object.assign(rez, setariCuProfil({}, profil));
  return rez;
}

function citesteSetari() {
  try {
    Object.assign(setari, curataSetari(JSON.parse(localStorage.getItem('setari') || '{}')));
    // Durata pauzei era ținută separat în versiunile vechi.
    const pauzaVeche = parseInt(localStorage.getItem('pauzaSec'), 10);
    if (setari.pauzaSec === SETARI_IMPLICITE.pauzaSec && pauzaVeche >= 10 && pauzaVeche <= 600) setari.pauzaSec = pauzaVeche;
  } catch (_) { /* rămân valorile implicite */ }
}

function salveazaSetari() {
  try {
    localStorage.setItem('setari', JSON.stringify(setari));
    localStorage.setItem('pauzaSec', String(setari.pauzaSec)); // compatibil cu versiunea veche
  } catch (_) { /* stocare indisponibilă: setările rămân până la închidere */ }
  if (typeof semnaleazaModificare === 'function') semnaleazaModificare();
}

function setariPentruBackup() {
  return { ...setari };
}

function aplicaSetariDinBackup(sursa) {
  Object.assign(setari, SETARI_IMPLICITE, curataSetari(sursa || {}));
  salveazaSetari();
  // Tema urmează modul din backup; ecranul Setări (comun) rămâne deschis.
  if (typeof aplicaTema === 'function' && setari.mod !== modCurent) {
    modCurent = setari.mod; aplicaTema(modCurent);
    if (typeof actualizeazaNavigatia === 'function') actualizeazaNavigatia();
  }
  afiseazaSetari();
}

// ---------- Ecranul Setări ----------
function afiseazaSetari() {
  $('set-min-rep').value = setari.minRep;
  $('set-max-rep').value = setari.maxRep;
  $('set-pas-kg').value = setari.pasKg;
  $('set-ecran').checked = setari.ecranAprins;
  $('set-pauza').value = setari.pauzaSec;
  $('set-pauza-auto').checked = setari.pauzaAutomata;
  $('set-semnal').checked = setari.semnal;
  $('set-notif').checked = setari.notificariPauza && notificariPermise();
  $('set-obiectiv-sapt').value = setari.obiectivSaptamanal;
  if (typeof deseneazaSetariScanare === 'function') deseneazaSetariScanare();
}

function citesteCampuriSetari() {
  const minRep = parseInt($('set-min-rep').value, 10);
  const maxRep = parseInt($('set-max-rep').value, 10);
  const pasKg = parseFloat($('set-pas-kg').value);
  const pauza = parseInt($('set-pauza').value, 10);
  if (minRep >= 1 && maxRep >= minRep && maxRep <= 50) {
    setari.minRep = minRep;
    setari.maxRep = maxRep;
  } else {
    notifica('Intervalul de repetări nu e valid: minimul trebuie să fie cel mult cât maximul (1–50).', 'eroare');
  }
  if (pasKg > 0 && pasKg <= 20) setari.pasKg = pasKg;
  else notifica('Pasul de greutate trebuie să fie între 0,5 și 20 kg.', 'eroare');
  if (pauza >= 10 && pauza <= 600) setari.pauzaSec = pauza;
  else notifica('Odihna trebuie să fie între 10 și 600 de secunde.', 'eroare');
  setari.ecranAprins = $('set-ecran').checked;
  setari.pauzaAutomata = $('set-pauza-auto').checked;
  setari.semnal = $('set-semnal').checked;
  setari.notificariPauza = $('set-notif').checked;
  const obiectivSapt = parseInt($('set-obiectiv-sapt').value, 10);
  if (obiectivSapt >= 1 && obiectivSapt <= 7) setari.obiectivSaptamanal = obiectivSapt;
  else notifica('Obiectivul săptămânal trebuie să fie între 1 și 7 antrenamente.', 'eroare');
  if (!setari.ecranAprins) elibereazaEcranul(); else tineEcranulAprins();
  salveazaSetari();
  afiseazaSetari();
  deseneazaExercitii();
}

function initSetari() {
  ['set-min-rep', 'set-max-rep', 'set-pas-kg', 'set-ecran', 'set-pauza', 'set-pauza-auto', 'set-semnal', 'set-obiectiv-sapt'].forEach(id =>
    $(id).addEventListener('change', citesteCampuriSetari));
  // Butoanele rapide pentru pauză
  document.querySelectorAll('[data-pauza]').forEach(b => b.addEventListener('click', () => {
    $('set-pauza').value = b.dataset.pauza;
    citesteCampuriSetari();
  }));
  afiseazaSetari();
}
