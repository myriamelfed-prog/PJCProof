/* ------------------------------------------------------------------ */
/*  PJC — modèle de données, jeu de démonstration & utilitaires        */
/* ------------------------------------------------------------------ */

export type Canal = "SMS" | "MAIL";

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
  statut: "Validé";
}

export interface Statut {
  label: "En règle" | "Manquement" | "À convoquer";
  tone: "ok" | "danger" | "warn";
  detail: string;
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

const KEY = "pjc-records-v1";

export function loadRecords(): Pointage[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Pointage[];
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {
    /* ignore */
  }
  const seeded = seedPointages();
  try {
    localStorage.setItem(KEY, JSON.stringify(seeded));
  } catch {
    /* ignore */
  }
  return seeded;
}

export function saveRecords(records: Pointage[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* ignore */
  }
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
      detail: `Dernier pointage il y a ${d} j — délai réglementaire de ${p.freqJours} j dépassé. Signalement au greffe requis.`,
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

export function initials(p: Personne): string {
  return `${p.prenom[0]}${p.nom[0]}`;
}

export function lastRefNote(records: Pointage[]): string {
  if (!records.length) return "Aucune référence émise.";
  const ref = [...records].sort((a, b) => b.ref.localeCompare(a.ref))[0].ref;
  return `Dernière référence émise : ${ref}`;
}

export function maskTel(t: string): string {
  const digits = t.replace(/\D/g, "");
  return `${digits.slice(0, 2)} •• •• •• ${digits.slice(-2)}`;
}

export function maskMail(e: string): string {
  const [u, d] = e.split("@");
  return `${u.slice(0, 2)}•••••@${d}`;
}
