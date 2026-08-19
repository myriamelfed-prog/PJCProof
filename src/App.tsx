import { useCallback, useEffect, useState } from "react";
import CahierDesCharges from "./components/CahierDesCharges";
import TerminalPolice from "./components/TerminalPolice";
import Greffe from "./components/Greffe";
import EspaceSupervise from "./components/EspaceSupervise";
import Admin from "./components/Admin";
import PhpVersion from "./components/PhpVersion";
import { loadRecords, saveRecords, loadSignalements, saveSignalements, PERSONNES, type Pointage, type Signalement } from "./data";
import { appendEntry, loadAudit, saveAudit, type AuditEntry, type AuditRole } from "./audit";
import { Chip, IcAlert, IcBuilding, IcCheck, IcDatabase, IcEye, IcFile, IcScale, IcUser } from "./components/ui";

type ToastTone = "ok" | "err" | "info";
interface Toast {
  id: number;
  msg: string;
  tone: ToastTone;
}

type View = "cdc" | "proto" | "php";
type Role = "police" | "greffe" | "sup" | "admin";

const ROLES: { id: Role; label: string; icon: (p: { className?: string }) => React.ReactNode }[] = [
  { id: "police", label: "Terminal police / gendarmerie", icon: (p) => <IcBuilding {...p} /> },
  { id: "greffe", label: "Portail greffe", icon: (p) => <IcEye {...p} /> },
  { id: "sup", label: "Espace supervisé", icon: (p) => <IcUser {...p} /> },
  { id: "admin", label: "Administration", icon: (p) => <IcDatabase {...p} /> },
];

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

  const notify = useCallback((msg: string, tone: ToastTone = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, msg, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const log = useCallback((action: string, detail: string, actor: string, role: AuditRole) => {
    setAudit((prev) => {
      const next = appendEntry(prev, { action, detail, actor, role });
      saveAudit(next);
      return next;
    });
  }, []);

  const addRecord = useCallback((rec: Pointage) => {
    setRecords((prev) => {
      const next = [rec, ...prev];
      saveRecords(next);
      return next;
    });
  }, []);

  const sealRecords = useCallback((ids: string[]) => {
    setRecords((prev) => {
      const set = new Set(ids);
      const next = prev.map((r) => (set.has(r.id) ? { ...r, statut: "Validé" as const, horsLigne: false } : r));
      saveRecords(next);
      return next;
    });
  }, []);

  const addSignalement = useCallback((s: Signalement) => {
    setSignalements((prev) => {
      const next = [s, ...prev];
      saveSignalements(next);
      return next;
    });
  }, []);

  const patchSignalement = useCallback((id: string, patch: Partial<Signalement>) => {
    setSignalements((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      saveSignalements(next);
      return next;
    });
  }, []);

  useEffect(() => {
    log("CONNEXION", "Ouverture de la session de démonstration PJC", "Opérateur", "SYSTÈME");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchView = (v: View) => {
    setView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* ------------------------------ en-tête ------------------------------ */}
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
                className={`flex items-center gap-2 px-3 py-2.5 font-display text-[12px] font-extrabold uppercase tracking-wide transition-colors sm:px-4 cursor-pointer ${
                  view === "cdc" ? "bg-white text-navy" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <IcFile className="h-4 w-4" />
                <span className="hidden md:inline">Cahier des charges</span>
                <span className="md:hidden">CDC</span>
              </button>
              <button
                onClick={() => switchView("proto")}
                className={`flex items-center gap-2 px-3 py-2.5 font-display text-[12px] font-extrabold uppercase tracking-wide transition-colors sm:px-4 cursor-pointer ${
                  view === "proto" ? "bg-white text-navy" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <IcCheck className="h-4 w-4" />
                Prototype
              </button>
              <button
                onClick={() => switchView("php")}
                className={`flex items-center gap-2 px-3 py-2.5 font-display text-[12px] font-extrabold uppercase tracking-wide transition-colors sm:px-4 cursor-pointer ${
                  view === "php" ? "bg-white text-navy" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <IcDatabase className="h-4 w-4" />
                Version PHP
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
                    className={`flex items-center gap-2 border px-3.5 py-2 font-display text-[11.5px] font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
                      role === r.id
                        ? "border-flagred bg-flagred text-white"
                        : "border-white/20 text-white/70 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    {r.icon({ className: "h-4 w-4" })}
                    <span className="hidden sm:inline">{r.label}</span>
                    <span className="sm:hidden">{r.label.split(" ")[0]}</span>
                  </button>
                ))}
                <span className="ml-auto hidden md:block">
                  <Chip tone="warn">Démonstration — données fictives</Chip>
                </span>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ------------------------------- contenu ------------------------------- */}
      <main className="flex-1">
        {view === "cdc" && <CahierDesCharges />}
        {view === "php" && <PhpVersion notify={notify} />}
        {view === "proto" && (
          <>
            {role === "police" && <TerminalPolice records={records} onCreate={addRecord} onSeal={sealRecords} notify={notify} log={log} />}
            {role === "greffe" && (
              <Greffe
                records={records}
                personnes={PERSONNES}
                signalements={signalements}
                onAddSig={addSignalement}
                onPatchSig={patchSignalement}
                notify={notify}
                log={log}
              />
            )}
            {role === "sup" && <EspaceSupervise records={records} personnes={PERSONNES} notify={notify} log={log} />}
            {role === "admin" && (
              <Admin records={records} personnes={PERSONNES} audit={audit} notify={notify} log={log} />
            )}
          </>
        )}
      </main>

      {/* pied de page */}
      <footer className="bg-navy text-white">
        <div className="trico h-[3px]" />
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 sm:flex-row sm:px-6 lg:px-8">
          <p className="flex items-center gap-2.5">
            <IcScale className="h-4 w-4 text-flagred" />
            <span className="font-display text-[13px] font-extrabold uppercase tracking-wide">
              PJC — Pointage judiciaire contrôlé
            </span>
          </p>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">
            Art. 138 & 142-7 CPP · prototype — données fictives, sans valeur légale
          </p>
          <p className="flex gap-4 font-mono text-[10.5px] text-white/45">
            <button onClick={() => switchView("cdc")} className="underline underline-offset-4 hover:text-white cursor-pointer">Cahier des charges</button>
            <button onClick={() => switchView("php")} className="underline underline-offset-4 hover:text-white cursor-pointer">Pack PHP/MySQL</button>
          </p>
        </div>
      </footer>

      {/* -------------------------------- toasts -------------------------------- */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[70] w-[min(92vw,340px)] space-y-2.5" role="status" aria-live="polite">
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
