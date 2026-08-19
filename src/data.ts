/* ------------------------------------------------------------------ */
/*  PJC — modèle de données, jeu de démonstration & utilitaires        */
/* ------------------------------------------------------------------ */

export type Canal = "SMS" | "MAIL";
export type PointageStatut = "Validé" | "À sceller";

export interface Personne {
  id: string;
  nom: string;
  prenom: string;
  naissance: string;
  dossier: string;
  juge: string;
  freqLabel: string;
  freqJours: number;
  tel: string;
  email: string;
  obligations: string[];
}

export interface Pointage {
  id: string;
  ref: string;
  personneId: string;
  dateISO: string;
  agent: string;
  lieu: string;
  canal: Canal;
  hash: string;
  signature: string; // dataURL
  statut: PointageStatut;
  horsLigne?: boolean;
}

export interface Statut {
  label: "En règle" | "Manquement" | "À convoquer";
  tone: "ok" | "danger" | "warn";
  detail: string;
}

/* ----------------------- administration (EX-ADM) --------------------- */

export interface Signalement {
  id: string;
  personneId: string;
  creeLe: string;
  par: string;
  etat: "En attente" | "Transmis" | "Pris en charge";
  transmisLe?: string;
  acquitteLe?: string;
  refAcquit?: string;
  motif: string;
}

export interface SitePjc {
  id: string;
  nom: string;
  type: "Commissariat" | "Brigade";
  ressort: string;
  actif: boolean;
}

export interface AgentCompte {
  badge: string;
  nom: string;
  grade: string;
  siteId: string;
  actif: boolean;
  revue?: string;
}

export interface Habilitation {
  compte: string;
  terminal: boolean;
  greffe: boolean;
  exportCsv: boolean;
  signalement: boolean;
}

export const AGENTS = ["Brig. A. MERCIER", "GAV. L. FONTAINE", "Adj. S. KACI"];

export const LIEUX = [
  "Commissariat central de Bordeaux",
  "Commissariat de Mérignac",
  "Brigade de gendarmerie de Libourne",
];

/* ---------------------------- personnes ---------------------------- */

export const PERSONNES: Personne[] = [
  {
    id: "p1",
    nom: "BENALI",
    prenom: "Karim",
    naissance: "14/03/1991",
    dossier: "CJ-2025-01431",
    juge: "Mme LAVIGNE — JLD, TJ Bordeaux",
    freqLabel: "Hebdomadaire · lundi",
    freqJours: 7,
    tel: "06 42 18 77 09",
    email: "k.benali91@messagerie.fr",
    obligations: [
      "Pointage hebdomadaire — lundi, 09h00 à 18h00",
      "Interdiction de paraître sur la commune de Mérignac",
      "Interdiction d'entrer en contact avec les parties civiles",
    ],
  },
  {
    id: "p2",
    nom: "MARCHAND",
    prenom: "Sophie",
    naissance: "02/11/1985",
    dossier: "CJ-2025-01392",
    juge: "M. PEYRAT — JLD, TJ Bordeaux",
    freqLabel: "Hebdomadaire · jeudi",
    freqJours: 7,
    tel: "07 81 55 20 41",
    email: "s.marchand@boitemail.fr",
    obligations: [
      "Pointage hebdomadaire — jeudi, 09h00 à 18h00",
      "Obligation de soins — justificatif mensuel au greffe",
    ],
  },
  {
    id: "p3",
    nom: "DUVAL",
    prenom: "Tony",
    naissance: "27/06/1994",
    dossier: "CJ-2024-00877",
    juge: "Mme LAVIGNE — JLD, TJ Bordeaux",
    freqLabel: "Bi-hebdomadaire · mar. & ven.",
    freqJours: 3,
    tel: "06 09 74 31 58",
    email: "tony.duval@messagerie.fr",
    obligations: [
      "Pointage deux fois par semaine — mardi et vendredi",
      "Interdiction de détenir une arme",
      "Interdiction de sortie du département de la Gironde",
    ],
  },
  {
    id: "p4",
    nom: "EL FASSI",
    prenom: "Nadia",
    naissance: "19/09/1988",
    dossier: "CJ-2025-01510",
    juge: "M. ROUANET — JLD, TJ Bordeaux",
    freqLabel: "Hebdomadaire · mercredi",
    freqJours: 7,
    tel: "07 45 02 88 63",
    email: "n.elfassi@boitemail.fr",
    obligations: [
      "Pointage hebdomadaire — mercredi, 09h00 à 18h00",
      "Interdiction d'exercer l'activité de commerce ambulant",
    ],
  },
  {
    id: "p5",
    nom: "ROUX",
    prenom: "Julien",
    naissance: "05/01/1999",
    dossier: "CJ-2026-00064",
    juge: "M. PEYRAT — JLD, TJ Bordeaux",
    freqLabel: "Hebdomadaire · samedi",
    freqJours: 7,
    tel: "06 77 30 12 95",
    email: "j.roux99@messagerie.fr",
    obligations: [
      "Pointage hebdomadaire — samedi, 09h00 à 18h00",
      "Interdiction de conduire tout véhicule à moteur",
      "Interdiction de contact avec M. B. et consorts",
    ],
  },
  {
    id: "p6",
    nom: "DIALLO",
    prenom: "Awa",
    naissance: "30/04/1992",
    dossier: "CJ-2025-01118",
    juge: "Mme LAVIGNE — JLD, TJ Bordeaux",
    freqLabel: "Bimensuel · 1er & 15",
    freqJours: 14,
    tel: "07 12 66 40 27",
    email: "awa.diallo@boitemail.fr",
    obligations: [
      "Pointage bimensuel — les 1er et 15 du mois",
      "Obligation de pointer avant tout déplacement professionnel",
    ],
  },
];

/* --------------------------- helpers dates -------------------------- */

export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}
export function fmtHeure(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
export function fmtDateTime(iso: string): string {
  return `${fmtDate(iso)} · ${fmtHeure(iso)}`;
}
export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

function isoAgo(days: number, h: number, m: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(h, m, 24 + ((days * 7) % 35), 0);
  return d.toISOString();
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/* --------------------------- signatures ----------------------------- */

const SCRIBBLES = [
  "M18 74 C 42 18, 66 96, 96 52 S 150 16, 176 56 S 226 84, 252 44 M200 70 q 30 -26 62 -6",
  "M16 60 C 50 90, 70 24, 104 50 S 148 86, 182 44 S 232 30, 258 62 M60 76 q 70 18 150 2",
  "M20 52 C 44 20, 62 92, 92 60 S 128 22, 156 58 S 210 88, 250 40 M150 74 q 52 -30 104 -8",
];

export function scribble(i: number): string {
  const d = SCRIBBLES[i % SCRIBBLES.length];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='280' height='100' viewBox='0 0 280 100'><path d='${d}' fill='none' stroke='%23123757' stroke-width='3.4' stroke-linecap='round'/></svg>`;
  return `data:image/svg+xml;utf8,${svg.replace(/\n/g, "")}`;
}

/* --------------------------- jeu de démo ---------------------------- */

export function seedPointages(): Pointage[] {
  const mk = (
    n: number,
    personneId: string,
    days: number,
    h: number,
    m: number,
    agent: string,
    lieu: string,
    canal: Canal,
    sig: number,
  ): Pointage => ({
    id: `seed-${n}`,
    ref: `PJC-2026-${String(560 + n).padStart(6, "0")}`,
    personneId,
    dateISO: isoAgo(days, h, m),
    agent,
    lieu,
    canal,
    hash: genHash(n * 13 + 5),
    signature: scribble(sig),
    statut: "Validé",
  });

  return [
    mk(1, "p1", 7, 9, 12, AGENTS[0], LIEUX[0], "SMS", 0),
    mk(2, "p1", 14, 10, 4, AGENTS[1], LIEUX[0], "MAIL", 0),
    mk(3, "p2", 5, 11, 31, AGENTS[0], LIEUX[0], "SMS", 1),
    mk(4, "p2", 12, 9, 47, AGENTS[2], LIEUX[1], "SMS", 1),
    mk(5, "p3", 12, 15, 22, AGENTS[1], LIEUX[2], "MAIL", 2),
    mk(6, "p3", 15, 9, 8, AGENTS[0], LIEUX[0], "SMS", 2),
    mk(7, "p3", 19, 16, 40, AGENTS[2], LIEUX[0], "SMS", 2),
    mk(8, "p4", 2, 10, 15, AGENTS[0], LIEUX[1], "SMS", 0),
    mk(9, "p4", 9, 9, 55, AGENTS[1], LIEUX[0], "MAIL", 0),
    mk(10, "p6", 9, 14, 3, AGENTS[2], LIEUX[2], "SMS", 1),
    mk(11, "p6", 23, 10, 26, AGENTS[0], LIEUX[0], "SMS", 1),
    mk(12, "p1", 1, 9, 5, AGENTS[0], LIEUX[0], "SMS", 0),
  ];
}

/* ---------------------------- persistance --------------------------- */

function load<T>(key: string, seed: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch { /* ignore */ }
  const s = seed();
  try { localStorage.setItem(key, JSON.stringify(s)); } catch { /* ignore */ }
  return s;
}

function save(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function loadRecords(): Pointage[] {
  return load<Pointage[]>("pjc-records-v1", seedPointages);
}
export function saveRecords(records: Pointage[]): void {
  save("pjc-records-v1", records);
}

export function loadSignalements(): Signalement[] {
  return load<Signalement[]>("pjc-signalements-v1", () => []);
}
export function saveSignalements(list: Signalement[]): void {
  save("pjc-signalements-v1", list);
}

/* ---------------------- administration : seeds ---------------------- */

export const SITES_SEED: SitePjc[] = [
  { id: "s1", nom: "Commissariat central de Bordeaux", type: "Commissariat", ressort: "TJ Bordeaux", actif: true },
  { id: "s2", nom: "Commissariat de Mérignac", type: "Commissariat", ressort: "TJ Bordeaux", actif: true },
  { id: "s3", nom: "Brigade de gendarmerie de Libourne", type: "Brigade", ressort: "TJ Libourne", actif: true },
  { id: "s4", nom: "Commissariat d'Arcachon", type: "Commissariat", ressort: "TJ Bordeaux", actif: true },
  { id: "s5", nom: "Brigade de gendarmerie de Langon", type: "Brigade", ressort: "TJ Bordeaux", actif: false },
];

export const AGENTS_SEED: AgentCompte[] = [
  { badge: "BRIG-0412", nom: "A. MERCIER", grade: "Brigadier", siteId: "s1", actif: true, revue: "12/01/2026" },
  { badge: "GAV-0451", nom: "L. FONTAINE", grade: "GAV", siteId: "s1", actif: true },
  { badge: "ADJ-0233", nom: "S. KACI", grade: "Adjudant", siteId: "s3", actif: true },
  { badge: "GPX-0987", nom: "C. VERDIER", grade: "Gardien de la paix", siteId: "s2", actif: false },
];

export const HABIL_SEED: Habilitation[] = [
  { compte: "BRIG-0412", terminal: true, greffe: false, exportCsv: true, signalement: false },
  { compte: "GAV-0451", terminal: true, greffe: false, exportCsv: false, signalement: false },
  { compte: "ADJ-0233", terminal: true, greffe: false, exportCsv: true, signalement: false },
  { compte: "GPX-0987", terminal: false, greffe: false, exportCsv: false, signalement: false },
];

export interface AdminBundle {
  agents: AgentCompte[];
  sites: SitePjc[];
  perms: Habilitation[];
}

export function loadAdmin(): AdminBundle {
  return load<AdminBundle>("pjc-admin-v1", () => ({ agents: AGENTS_SEED, sites: SITES_SEED, perms: HABIL_SEED }));
}
export function saveAdmin(b: AdminBundle): void {
  save("pjc-admin-v1", b);
}

/* ------------------------------ métier ------------------------------ */

export function dernierPointage(p: Personne, records: Pointage[]): Pointage | undefined {
  return records
    .filter((r) => r.personneId === p.id)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO))[0];
}

export function statutDe(p: Personne, records: Pointage[]): Statut {
  const last = dernierPointage(p, records);
  if (!last)
    return { label: "À convoquer", tone: "warn", detail: "Aucun pointage enregistré depuis le prononcé de la mesure." };
  const d = daysSince(last.dateISO);
  if (d > p.freqJours + 2)
    return {
      label: "Manquement",
      tone: "danger",
      detail: `Dernier pointage il y a ${d} j — délai réglementaire de ${p.freqJours} j dépassé. Signalement au greffe requis (EX-GRE-04).`,
    };
  return { label: "En règle", tone: "ok", detail: `Dernier pointage il y a ${d} j — cadence ${p.freqLabel.toLowerCase()} respectée.` };
}

export function prochainPointage(p: Personne, records: Pointage[]): Date {
  const last = dernierPointage(p, records);
  const base = last ? new Date(last.dateISO) : new Date();
  const next = new Date(base);
  next.setDate(next.getDate() + p.freqJours);
  next.setHours(9, 0, 0, 0);
  while (next.getTime() < Date.now()) next.setDate(next.getDate() + p.freqJours);
  return next;
}

export function prochainesEcheances(p: Personne, records: Pointage[], n: number): Date[] {
  const res: Date[] = [prochainPointage(p, records)];
  while (res.length < n) {
    const d = new Date(res[res.length - 1]);
    d.setDate(d.getDate() + p.freqJours);
    res.push(d);
  }
  return res;
}

export function echeancesMois(p: Personne, records: Pointage[], year: number, month: number): Date[] {
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);
  const last = dernierPointage(p, records);
  const d = last ? new Date(last.dateISO) : new Date();
  d.setHours(9, 0, 0, 0);
  while (d.getTime() > monthStart.getTime()) d.setDate(d.getDate() - p.freqJours);
  const res: Date[] = [];
  for (let i = 0; i < 400; i++) {
    if (d.getTime() > monthEnd.getTime()) break;
    if (d.getTime() >= monthStart.getTime()) res.push(new Date(d));
    d.setDate(d.getDate() + p.freqJours);
  }
  return res;
}

export function countdown(target: Date): { d: number; h: number; m: number; s: number; past: boolean } {
  const diff = target.getTime() - Date.now();
  const abs = Math.max(0, diff);
  return {
    past: diff < 0,
    d: Math.floor(abs / 86_400_000),
    h: Math.floor((abs % 86_400_000) / 3_600_000),
    m: Math.floor((abs % 3_600_000) / 60_000),
    s: Math.floor((abs % 60_000) / 1000),
  };
}

export function genOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

export function genHash(seed = 0): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[0] = (bytes[0] + seed) % 256;
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function nextRef(records: Pointage[]): string {
  const year = new Date().getFullYear();
  let max = 600;
  for (const r of records) {
    const m = /PJC-\d{4}-(\d+)/.exec(r.ref);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `PJC-${year}-${String(max + 1).padStart(6, "0")}`;
}

export function lastRefNote(records: Pointage[]): string {
  if (!records.length) return "Aucun pointage enregistré sur ce poste.";
  const last = [...records].sort((a, b) => b.dateISO.localeCompare(a.dateISO))[0];
  return `Dernier pointage scellé sur ce poste : ${last.ref} — ${fmtDateTime(last.dateISO)}.`;
}

export function initials(p: Personne): string {
  return `${p.prenom[0]}${p.nom[0]}`;
}

export function maskTel(t: string): string {
  const digits = t.replace(/\D/g, "");
  return `${digits.slice(0, 2)} •• •• •• ${digits.slice(-2)}`;
}

export function maskMail(e: string): string {
  const [u, d] = e.split("@");
  return `${u.slice(0, 2)}•••••@${d}`;
}

export function fmtTaille(n: number): string {
  return n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`;
}

/* --------------- espace documentaire (EX-TER-08) ---------------- */

export interface DocPjc {
  id: string;
  personneId: string;
  nomFichier: string;
  type: string;
  taille: number;
  dataUrl: string;
  uploadePar: string;
  dateISO: string;
  empreinte: string;
}

export const DOC_TYPES = [
  "Ordonnance de contrôle judiciaire",
  "Pièce d'identité",
  "Justificatif de domicile",
  "Notification de droits",
  "Autre pièce de procédure",
];

function docPlaceholderSvg(titre: string, dossier: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='560' viewBox='0 0 420 560'><rect width='420' height='560' fill='%23f4f6f9'/><rect x='24' y='24' width='372' height='512' fill='%23ffffff' stroke='%23d5dde6'/><rect x='24' y='24' width='372' height='10' fill='%230d2440'/><text x='48' y='86' font-family='Georgia,serif' font-size='17' font-weight='bold' fill='%230d2440'>TRIBUNAL JUDICIAIRE DE BORDEAUX</text><text x='48' y='112' font-family='Georgia,serif' font-size='12' fill='%2351617a'>${titre}</text><text x='48' y='140' font-family='monospace' font-size='11' fill='%23c42b2b'>${dossier}</text><g stroke='%23d5dde6' stroke-width='2'>${[190, 214, 238, 262, 286, 310, 334, 358, 382, 406].map((y) => `<line x1='48' y1='${y}' x2='372' y2='${y}'/>`).join("")}</g><circle cx='330' cy='470' r='34' fill='none' stroke='%23c42b2b' stroke-width='3' opacity='0.7'/><text x='330' y='476' text-anchor='middle' font-family='Georgia,serif' font-size='12' font-weight='bold' fill='%23c42b2b'>TJ</text></svg>`;
  return `data:image/svg+xml;utf8,${svg.replace(/\n/g, "")}`;
}

function seedDocs(): DocPjc[] {
  return [
    {
      id: "doc-s1",
      personneId: "p1",
      nomFichier: "ordonnance-cj-01431.pdf",
      type: DOC_TYPES[0],
      taille: 248_320,
      dataUrl: docPlaceholderSvg("Ordonnance de placement sous contrôle judiciaire", "CJ-2025-01431"),
      uploadePar: "Brig. A. MERCIER",
      dateISO: isoAgo(21, 9, 40),
      empreinte: genHash(21),
    },
    {
      id: "doc-s2",
      personneId: "p2",
      nomFichier: "ordonnance-cj-01392.pdf",
      type: DOC_TYPES[0],
      taille: 231_004,
      dataUrl: docPlaceholderSvg("Ordonnance de placement sous contrôle judiciaire", "CJ-2025-01392"),
      uploadePar: "GAV. L. FONTAINE",
      dateISO: isoAgo(18, 10, 12),
      empreinte: genHash(22),
    },
    {
      id: "doc-s3",
      personneId: "p2",
      nomFichier: "justificatif-domicile.jpg",
      type: DOC_TYPES[2],
      taille: 118_550,
      dataUrl: docPlaceholderSvg("Justificatif de domicile", "CJ-2025-01392"),
      uploadePar: "GAV. L. FONTAINE",
      dateISO: isoAgo(18, 10, 20),
      empreinte: genHash(23),
    },
  ];
}

export function loadDocs(): DocPjc[] {
  return load<DocPjc[]>("pjc-docs-v1", seedDocs);
}
export function saveDocs(list: DocPjc[]): void {
  save("pjc-docs-v1", list);
}

/* ------------------- enrôlement (EX-TER-08/09) ------------------- */

export interface Enrolement {
  personneId: string;
  telOk: boolean;
  mailOk: boolean;
  sigNumerique: string | null; // dataURL de la signature (numérique ou repli manuscrit)
  repliManuscrit: boolean;
  creeLe: string;
}

export function signatureNumeriqueSvg(p: Personne): string {
  const ts = new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
  const ref = `eIDAS-${genHash(p.id.length * 3).slice(0, 12).toUpperCase()}`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='560' height='180' viewBox='0 0 560 180'><rect width='560' height='180' fill='%23ffffff' stroke='%23d5dde6'/><text x='36' y='64' font-family='Segoe Script, Brush Script MT, cursive' font-size='34' fill='%23123757'>${p.prenom} ${p.nom}</text><line x1='36' y1='82' x2='330' y2='82' stroke='%23123757' stroke-width='1.4'/><text x='36' y='108' font-family='monospace' font-size='12' fill='%2351617a'>Signé électroniquement — consentement scellé</text><text x='36' y='128' font-family='monospace' font-size='12' fill='%2351617a'>${p.dossier} · ${ts}</text><rect x='368' y='96' width='160' height='52' fill='none' stroke='%230d2440' stroke-width='2'/><text x='448' y='118' text-anchor='middle' font-family='monospace' font-size='11' font-weight='bold' fill='%230d2440'>SIGNATURE NUMÉRIQUE</text><text x='448' y='136' text-anchor='middle' font-family='monospace' font-size='10' fill='%23c42b2b'>${ref}</text></svg>`;
  return `data:image/svg+xml;utf8,${svg.replace(/\n/g, "")}`;
}

function seedEnrolements(): Enrolement[] {
  return [
    {
      personneId: "p2",
      telOk: true,
      mailOk: true,
      sigNumerique: signatureNumeriqueSvg(PERSONNES[1]),
      repliManuscrit: false,
      creeLe: isoAgo(18, 10, 30),
    },
    { personneId: "p1", telOk: true, mailOk: true, sigNumerique: null, repliManuscrit: false, creeLe: isoAgo(21, 10, 5) },
  ];
}

export function loadEnrolements(): Enrolement[] {
  return load<Enrolement[]>("pjc-enrolements-v1", seedEnrolements);
}
export function saveEnrolements(list: Enrolement[]): void {
  save("pjc-enrolements-v1", list);
}
export function enroleDe(pid: string, list: Enrolement[]): Enrolement | undefined {
  return list.find((e) => e.personneId === pid);
}
