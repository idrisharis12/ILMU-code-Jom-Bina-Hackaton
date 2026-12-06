// Lightweight EN / BM (Bahasa Melayu) dictionary for AQUASENSE.
// Persisted in localStorage so household members (e.g. Umi) keep their language.

const LANG_KEY = 'aquasense.lang.v1';

export function loadLang() {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === 'bm' ? 'bm' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLang(lang) {
  const clean = lang === 'bm' ? 'bm' : 'en';
  try {
    localStorage.setItem(LANG_KEY, clean);
  } catch {
    // ignore storage errors
  }
  return clean;
}

const STRINGS = {
  en: {
    subtitle: 'Snap it · Own it · Save every litre',
    billHighBtn: '🔍 Bill high?',
    rosterBtn: '⚙️ Roster',
    demoBtn: '🏡 Rumah Umi',
    langToggle: '🇲🇾 BM',
    litresSaved: 'Litres saved',
    savedHint: 'banked by fixed leaks',
    litresWasting: 'Litres being wasted',
    wastingHint: 'by open leaks, right now',
    ratesLink: 'How we estimate — rates & tariff',
    openSection: 'Open',
    fixedSection: 'Fixed',
    hide: 'hide',
    show: 'show',
    escalateTitle: '🚨 Escalate — blocked > 3 days',
    overdueBadge: '⏰ 48h+ no move',
    escalateBadge: '🚨 Escalate',
    emptyMsg: 'No leaks logged yet.<br>See water dripping somewhere? Hit <b>Report leak</b>.',
    reportFab: '📷 Report leak',
    reportTitle: '📸 Report a leak',
    photoPrompt: '📷 Take / choose photo',
    faultType: 'Fault type',
    severity: 'Severity',
    spot: 'Spot',
    assignTo: 'Assign to',
    noteOpt: 'Note (optional)',
    notePlaceholder: "e.g. Tap won't close fully, drips all night",
    createTicket: 'Create ticket',
    cancel: 'Cancel',
    owner: 'Owner',
    status: 'Status',
    history: 'History',
    close: 'Close',
    del: 'Delete',
    rosterTitle: '⚙️ Site & roster',
    rosterSub: 'Who can be assigned leak fixes at this site.',
    addNamePlaceholder: 'Add name…',
    add: 'Add',
    done: 'Done',
    backupTitle: '💾 Backup & Share Session',
    backupSub: 'Export this device logbook as JSON or import a family member’s file.',
    exportJson: '📤 Export JSON',
    importJson: '📥 Import JSON',
    detectiveTitle: '🔍 Leak Detective',
    detectiveSub: 'Bill naik tapi tak nampak mana bocor? Find a hidden leak in 3 steps — no tools, no plumber yet.',
    step1Title: 'STEP 1 · Compare your last two bills',
    lastBillLabel: "Last month's usage (m³ — on your Air Selangor bill)",
    prevBillLabel: 'Month before (m³)',
    step2Title: 'STEP 2 · Meter test',
    step2Why: "— Air Selangor's official DIY method",
    startReadLabel: 'Meter reading — start (litres)',
    endReadLabel: 'Meter reading — end (litres)',
    minsLabel: 'Minutes waited',
    runTestBtn: '⚖️ Run the test',
    step3Title: 'STEP 3 (optional) · Toilet dye test',
    dyePrompt: "Drop food colouring into the cistern. Don't flush. Check the bowl after 15–20 min.",
    dyeYes: 'Colour appeared in bowl',
    dyeNo: 'Water stayed clear',
    logLeakBtn: '📋 Log this leak as a tracked ticket',
    contractorTitle: '🧰 What a contractor does physically',
    whoFixesTitle: '📞 Who fixes it?',
    liveDataTitle: '🇲🇾 How Malaysia uses water',
    savedPrefix: 'saved',
    wastedPrefix: 'wasted',
    wastedSoFar: 'wasted so far',
    perDay: '/day',
    perMo: '/mo',
    reported: 'reported',
    umiLoadedToast: 'Rumah Umi household logbook loaded',
  },
  bm: {
    subtitle: 'Tangkap · Tanggungjawab · Jimat setiap liter',
    billHighBtn: '🔍 Bil naik?',
    rosterBtn: '⚙️ Ahli',
    demoBtn: '🏡 Rumah Umi',
    langToggle: '🇬🇧 EN',
    litresSaved: 'Liter diselamatkan',
    savedHint: 'hasil kebocoran yang dibaiki',
    litresWasting: 'Liter sedang terbazir',
    wastingHint: 'daripada kebocoran aktif sekarang',
    ratesLink: 'Cara anggaran — kadar & tarif Air Selangor',
    openSection: 'Aktif',
    fixedSection: 'Selesai',
    hide: 'sorok',
    show: 'papar',
    escalateTitle: '🚨 Tindakan Segera — tertangguh > 3 hari',
    overdueBadge: '⏰ 48j+ tiada gerak',
    escalateBadge: '🚨 Tindakan segera',
    emptyMsg: 'Tiada rekod bocor lagi.<br>Nampak air menitis? Tekan <b>Lapor bocor</b>.',
    reportFab: '📷 Lapor bocor',
    reportTitle: '📸 Lapor kebocoran',
    photoPrompt: '📷 Ambil / pilih gambar',
    faultType: 'Jenis kerosakan',
    severity: 'Tahap kebocoran',
    spot: 'Lokasi',
    assignTo: 'Tugaskan kepada',
    noteOpt: 'Nota (pilihan)',
    notePlaceholder: 'cth. Paip sinki menitis waktu malam',
    createTicket: 'Cipta tiket',
    cancel: 'Batal',
    owner: 'Penjaga',
    status: 'Status',
    history: 'Sejarah',
    close: 'Tutup',
    del: 'Padam',
    rosterTitle: '⚙️ Lokasi & ahli rumah',
    rosterSub: 'Senarai ahli / tukang paip yang boleh ditugaskan di rumah ini.',
    addNamePlaceholder: 'Tambah nama…',
    add: 'Tambah',
    done: 'Siap',
    backupTitle: '💾 Sandaran & Kongsi Sesi',
    backupSub: 'Eksport buku log peranti ini sebagai JSON atau import fail ahli keluarga.',
    exportJson: '📤 Eksport JSON',
    importJson: '📥 Import JSON',
    detectiveTitle: '🔍 Detektif Kebocoran',
    detectiveSub: 'Bil air tinggi tapi tak nampak mana bocor? Kesan kebocoran tersembunyi dalam 3 langkah — tanpa alat khas.',
    step1Title: 'LANGKAH 1 · Bandingkan 2 bil terakhir',
    lastBillLabel: 'Penggunaan bulan lepas (m³ — pada bil Air Selangor)',
    prevBillLabel: 'Bulan sebelumnya (m³)',
    step2Title: 'LANGKAH 2 · Ujian meter air',
    step2Why: '— kaedah DIY rasmi Air Selangor',
    startReadLabel: 'Bacaan meter — mula (liter)',
    endReadLabel: 'Bacaan meter — akhir (liter)',
    minsLabel: 'Minit menunggu',
    runTestBtn: '⚖️ Jalankan ujian',
    step3Title: 'LANGKAH 3 (pilihan) · Ujian pewarna tangki tandas',
    dyePrompt: 'Titiskan pewarna makanan dalam tangki tandas. Jangan pam. Periksa mangkuk selepas 15–20 minit.',
    dyeYes: 'Warna muncul dalam mangkuk',
    dyeNo: 'Air kekal jernih',
    logLeakBtn: '📋 Rekod bocor ini sebagai tiket aktif',
    contractorTitle: '🧰 Apa yang tukang paip buat secara fizikal',
    whoFixesTitle: '📞 Siapa bertanggungjawab baiki?',
    liveDataTitle: '🇲🇾 Penggunaan air Malaysia',
    savedPrefix: 'dijimat',
    wastedPrefix: 'terbazir',
    wastedSoFar: 'terbazir setakat ini',
    perDay: '/hari',
    perMo: '/bln',
    reported: 'dilapor',
    umiLoadedToast: 'Buku log Rumah Umi dimuatkan',
  },
};

const STATUS_BM = {
  new: 'Baharu',
  acknowledged: 'Diterima',
  'in-progress': 'Sedang Baiki',
  blocked: 'Tertangguh',
  fixed: 'Selesai ✅',
};

const STATUS_EN = {
  new: 'New',
  acknowledged: 'Acknowledged',
  'in-progress': 'In Progress',
  blocked: 'Blocked',
  fixed: 'Fixed ✅',
};

const FAULT_BM = {
  tap: 'Paip Sinki',
  pipe: 'Paip Utama',
  toilet: 'Tangki Tandas',
  meter: 'Meter Air',
  other: 'Lain-lain',
};

const FAULT_EN = {
  tap: 'Tap',
  pipe: 'Pipe',
  toilet: 'Toilet Cistern',
  meter: 'Meter',
  other: 'Other',
};

const SEV_BM = {
  drip: 'Menitis',
  trickle: 'Meleleh',
  running: 'Mengalir',
  gushing: 'Memancut',
};

const SEV_EN = {
  drip: 'Drip',
  trickle: 'Trickle',
  running: 'Running',
  gushing: 'Gushing',
};

const SPOT_BM = {
  Kitchen: 'Dapur',
  Toilet: 'Bilik Air',
  Yard: 'Laman',
  'Shower Room': 'Bilik Mandi',
  Corridor: 'Koridor',
  'Roof Tank': 'Tangki Bumbung',
  Other: 'Lain-lain',
};

export function t(key, lang = 'en') {
  const dict = lang === 'bm' ? STRINGS.bm : STRINGS.en;
  return dict[key] ?? STRINGS.en[key] ?? key;
}

export function statusLabel(status, lang = 'en') {
  return (lang === 'bm' ? STATUS_BM[status] : STATUS_EN[status]) ?? status;
}

export function faultLabel(fault, lang = 'en') {
  return (lang === 'bm' ? FAULT_BM[fault] : FAULT_EN[fault]) ?? fault;
}

export function severityLabel(sev, lang = 'en') {
  return (lang === 'bm' ? SEV_BM[sev] : SEV_EN[sev]) ?? sev;
}

export function spotLabel(spot, lang = 'en') {
  if (lang === 'bm') return SPOT_BM[spot] ?? spot;
  return spot;
}
