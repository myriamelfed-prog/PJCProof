import { useCallback, useEffect, useRef, useState } from "react";
import CahierDesCharges from "./components/CahierDesCharges";
import TerminalPolice from "./components/TerminalPolice";
import Greffe from "./components/Greffe";
import EspaceSupervise from "./components/EspaceSupervise";
import Admin from "./components/Admin";
import {
  genHash, loadRecords, loadSignalements, saveRecords, saveSignalements, PERSONNES,
  type Pointage, type Signalement,
} from "./data";
import { appendEntry, loadAudit, saveAudit, type AuditEntry, type AuditRole } from "./audit";
import { Chip, IcAlert, IcBuilding, IcCheck, IcEye, IcFile, IcKey, IcScale, IcUser } from "./components/ui";

type ToastTone = "ok" | "err" | "info";
interface Toast { id: number; msg: string; tone: ToastTone; }
type View = "cdc" | "proto";
type Role = "police" | "greffe" | "sup" | "admin";

const ROLES: { id: Role; label: string; icon: (p: { className?: string }) => React.ReactNode }[] = [
  { id: "police", label: "Terminal police", icon: (p) => <IcBuilding {...p} /> },
  { id: "greffe", label: "Portail greffe", icon: (p) => <IcEye {...p} /> },
  { id: "sup", label: "Espace supervisé", icon: (p) => <IcUser {...p} /> },
  { id: "admin", label: "Administration", icon: (p) => <IcKey {...p} /> },
];

const ROLE_META: Record<Role, { actor: string; auditRole: AuditRole; label: string }> = {
  police: { actor: "Brig. A. MERCIER", auditRole: "AGENT", label: "Terminal de pointage (police / gendarmerie)" },
  greffe: { actor: "greffe.BLANCHET", auditRole: "GREFFE", label: "Portail greffe — consultation & suivi" },
  sup: { actor: "portail-supervisé", auditRole: "PPSMJ", label: "Espace personnel supervisé" },
  admin: { actor: "adm.ROCHE", auditRole: "ADMIN", label: "Back-office d'administration" },
};

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="hidden items-end flex-col text-right lg:flex">
      <span className="flex items-center gap-2 font-mono text-sm font-semibold tabular-nums text-white">
        <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-flagred" />
        {now.toLocaleTimeString("fr-FR")}
      </span>
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
        {now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </span>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>("cdc");
  const [role, setRole] = useState<Role>("police");

  const [records, setRecords] = useState<Pointage[]>(() => loadRecords());
  const [signalements, setSignalements] = useState<Signalement[]>(() => loadSignalements());
  const [audit, setAudit] = useState<AuditEntry[]>(() => loadAudit());
  const [toasts, setToasts] = useState<Toast[]>([]);

  const recordsRef = useRef(records);
  const sigRef = useRef(signalements);
  const auditRef = useRef(audit);
  recordsRef.current = records;
  sigRef.current = signalements;
  auditRef.current = audit;

  const notify = useCallback((msg: string, tone: ToastTone = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, msg, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4600);
  }, []);

  /* journal d'audit chaîné — chaque action sensible est tracée (EX-ADM-02) */
  const log = useCallback((action: string, detail: string, actor: string, auditRole: AuditRole) => {
    const next = appendEntry(auditRef.current, { action, detail, actor, role: auditRole });
    auditRef.current = next;
    setAudit(next);
    saveAudit(next);
  }, []);

  /* pointages */
  const addRecord = useCallback((rec: Pointage) => {
    const next = [rec, ...recordsRef.current];
    recordsRef.current = next;
    setRecords(next);
    saveRecords(next);
  }, []);

  const sealPending = useCallback((ids: string[]) => {
    const next = recordsRef.current.map((r) =>
      ids.includes(r.id) ? { ...r, statut: "Validé" as const, horsLigne: false, hash: genHash() } : r,
    );
    recordsRef.current = next;
    setRecords(next);
    saveRecords(next);
  }, []);

  /* signalements */
  const addSignalement = useCallback((s: Signalement) => {
    const next = [s, ...sigRef.current];
    sigRef.current = next;
    setSignalements(next);
    saveSignalements(next);
  }, []);

  const patchSignalement = useCallback((id: string, patch: Partial<Signalement>) => {
    const next = sigRef.current.map((s) => (s.id === id ? { ...s, ...patch } : s));
    sigRef.current = next;
    setSignalements(next);
    saveSignalements(next);
  }, []);

  /* chaque changement de profil est journalisé comme une ouverture de session */
  useEffect(() => {
    const meta = ROLE_META[role];
    log("CONNEXION", `Ouverture de session — ${meta.label}`, meta.actor, meta.auditRole);
  }, [role, log]);

  const switchView = (v: View) => {
    setView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* en-tête */}
      <header className="sticky top-0 z-40 shadow-[0_2px_14px_rgba(12,23,35,0.25)]">
        <div className="trico h-[3px]" />
        <div className="bg-navy text-white">
          <div className="mx-auto flex h-[64px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <button onClick={() => switchView("cdc")} className="flex items-center gap-3 text-left cursor-pointer group">
              <span className="flex h-10 w-10 items-center justify-center bg-flagred transition-transform group-hover:scale-105">
                <IcScale className="h-5.5 w-5.5 text-white" />
              </span>
              <span>
                <span className="block font-display text-xl font-black uppercase leading-none tracking-tight">
                  PJC<span className="text-flagred">.</span>
                </span>
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-white/50">
                  Pointage judiciaire contrôlé
                </span>
              </span>
            </button>

            <nav className="flex items-center gap-1.5" aria-label="Navigation principale">
              <button
                onClick={() => switchView("cdc")}
                className={`flex items-center gap-2 px-3.5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide transition-colors sm:px-5 cursor-pointer ${
                  view === "cdc" ? "bg-white text-navy" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <IcFile className="h-4 w-4" />
                <span className="hidden sm:inline">Cahier des charges</span>
                <span className="sm:hidden">CDC</span>
              </button>
              <button
                onClick={() => switchView("proto")}
                className={`flex items-center gap-2 px-3.5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide transition-colors sm:px-5 cursor-pointer ${
                  view === "proto" ? "bg-white text-navy" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <IcCheck className="h-4 w-4" />
                Prototype
              </button>
            </nav>

            <Clock />
          </div>

          {view === "proto" && (
            <div className="border-t border-white/10 bg-navy2/70">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
                <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white/40">Profil :</span>
                {ROLES.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRole(r.id)}
                    className={`flex min-h-[38px] items-center gap-2 border px-3.5 py-2 font-display text-[11.5px] font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
                      role === r.id
                        ? "border-flagred bg-flagred text-white"
                        : "border-white/20 text-white/70 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    {r.icon({ className: "h-4 w-4" })}
                    <span className="hidden md:inline">{r.label}</span>
                    <span className="md:hidden">{r.label.split(" ")[1] ?? r.label}</span>
                  </button>
                ))}
                <span className="ml-auto hidden sm:block">
                  <Chip tone="warn">Démonstration — données fictives</Chip>
                </span>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* contenu */}
      <main className="flex-1">
        {view === "cdc" ? (
          <CahierDesCharges />
        ) : (
          <>
            {role === "police" && (
              <TerminalPolice records={records} onCreate={addRecord} onSeal={sealPending} log={log} notify={notify} />
            )}
            {role === "greffe" && (
              <Greffe
                records={records}
                personnes={PERSONNES}
                signalements={signalements}
                onAddSig={addSignalement}
                onPatchSig={patchSignalement}
                log={log}
                notify={notify}
              />
            )}
            {role === "sup" && <EspaceSupervise records={records} personnes={PERSONNES} log={log} notify={notify} />}
            {role === "admin" && <Admin records={records} personnes={PERSONNES} audit={audit} log={log} notify={notify} />}
          </>
        )}
      </main>

      {/* pied de page */}
      <footer className="bg-navy text-white">
        <div className="trico h-[3px]" />
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 sm:flex-row sm:px-6 lg:px-8">
          <p className="flex items-center gap-2.5">
            <IcScale className="h-4 w-4 text-flagred" />
            <span className="font-display text-[13px] font-extrabold uppercase tracking-wide">PJC — Pointage judiciaire contrôlé</span>
          </p>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">
            Art. 138 & 142-7 CPP · prototype — données fictives, sans valeur légale
          </p>
          <p className="font-mono text-[10.5px] text-white/45">
            Cahier des charges v1.0 —{" "}
            <button onClick={() => switchView("cdc")} className="underline underline-offset-4 hover:text-white cursor-pointer">
              relire le document
            </button>
          </p>
        </div>
      </footer>

      {/* toasts */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[70] w-[min(92vw,360px)] space-y-2.5" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`anim-slide-right pointer-events-auto flex items-start gap-3 border-l-4 bg-navy px-4 py-3 text-white shadow-[0_10px_30px_rgba(12,23,35,0.35)] ${
              t.tone === "ok" ? "border-l-ok" : t.tone === "err" ? "border-l-danger" : "border-l-royal"
            }`}
          >
            <span className={`mt-0.5 shrink-0 ${t.tone === "ok" ? "text-ok" : t.tone === "err" ? "text-flagred" : "text-royal"}`}>
              {t.tone === "ok" ? <IcCheck className="h-4 w-4" /> : t.tone === "err" ? <IcAlert className="h-4 w-4" /> : <IcEye className="h-4 w-4" />}
            </span>
            <p className="text-[13px] leading-snug">{t.msg}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
