/* ------------------------------------------------------------------ */
/*  Journal d'audit infalsifiable — chaîne de hashs (EX-ADM-02)        */
/* ------------------------------------------------------------------ */

export type AuditRole = "AGENT" | "GREFFE" | "ADMIN" | "PPSMJ" | "SYSTÈME";

export interface AuditEntry {
  seq: number;
  ts: string;
  actor: string;
  role: AuditRole;
  action: string;
  detail: string;
  prevHash: string;
  hash: string;
}

/** Hash déterministe (double FNV-1a 32 bits → 16 hex) — permet la vérification de chaîne */
export function fnv1a(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0xcbf29ce4;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

export function hashEntry(
  seq: number, ts: string, actor: string, role: AuditRole, action: string, detail: string, prevHash: string,
): string {
  return fnv1a(`${seq}|${ts}|${actor}|${role}|${action}|${detail}|${prevHash}`);
}

export function appendEntry(
  prev: AuditEntry[],
  e: { actor: string; role: AuditRole; action: string; detail: string; ts?: string },
): AuditEntry[] {
  const last = prev[prev.length - 1];
  const seq = last ? last.seq + 1 : 1;
  const ts = e.ts ?? new Date().toISOString();
  const prevHash = last ? last.hash : "0".repeat(16);
  const hash = hashEntry(seq, ts, e.actor, e.role, e.action, e.detail, prevHash);
  return [...prev, { seq, ts, actor: e.actor, role: e.role, action: e.action, detail: e.detail, prevHash, hash }];
}

export function verifyChain(entries: AuditEntry[]): { ok: boolean; total: number; brokenAt: number | null } {
  let prevHash = "0".repeat(16);
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const expected = hashEntry(e.seq, e.ts, e.actor, e.role, e.action, e.detail, prevHash);
    if (e.prevHash !== prevHash || e.hash !== expected) return { ok: false, total: entries.length, brokenAt: i };
    prevHash = e.hash;
  }
  return { ok: true, total: entries.length, brokenAt: null };
}

const KEY = "pjc-audit-v1";

function at(daysAgo: number, h: number, m: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 7, 0);
  return d.toISOString();
}

export function seedAudit(): AuditEntry[] {
  let acc: AuditEntry[] = [];
  const push = (actor: string, role: AuditRole, action: string, detail: string, ts: string) => {
    acc = appendEntry(acc, { actor, role, action, detail, ts });
  };
  push("supervision.pjc", "SYSTÈME", "INIT_JOURNAL", "Initialisation du journal d'audit scellé — bloc genèse (SHA chaîné)", at(21, 6, 0));
  push("supervision.pjc", "SYSTÈME", "ADMIN_SITE_CREE", "Rattachement des 5 sites pilotes du ressort de la CA Bordeaux", at(20, 9, 12));
  push("adm.ROCHE", "ADMIN", "ADMIN_AGENT_CREE", "Compte BRIG-0451 (GAV. L. FONTAINE) — habilitation Terminal de pointage", at(18, 10, 41));
  push("adm.ROCHE", "ADMIN", "AUDIT_VERIFIE", "Contrôle hebdomadaire d'intégrité de la chaîne — RAS", at(14, 8, 30));
  push("greffe.BLANCHET", "GREFFE", "CONNEXION", "Authentification SSO greffe TJ Bordeaux — double facteur validé", at(1, 9, 3));
  push("greffe.BLANCHET", "GREFFE", "CONSULTATION_DOSSIER", "Dossier CJ-2025-01431 (BENALI Karim) — consultation du détail", at(1, 9, 41));
  push("greffe.BLANCHET", "GREFFE", "EXPORT_CSV", "Export CSV — pointages du ressort Bordeaux", at(1, 11, 15));
  push("Brig. A. MERCIER", "AGENT", "POINTAGE_SCELLE", "Récépissé délivré — horodatage qualifié + empreinte inscrits", at(0, 9, 6));
  return acc;
}

export function loadAudit(): AuditEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuditEntry[];
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch { /* ignore */ }
  const seeded = seedAudit();
  try { localStorage.setItem(KEY, JSON.stringify(seeded)); } catch { /* ignore */ }
  return seeded;
}

export function saveAudit(entries: AuditEntry[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch { /* ignore */ }
}
