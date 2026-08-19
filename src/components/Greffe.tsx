import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  daysSince, dernierPointage, fmtDate, fmtDateTime, fmtHeure, initials, statutDe,
  type Personne, type Pointage, type Signalement,
} from "../data";
import type { AuditRole } from "../audit";
import Recu from "./Recu";
import { Chip, Dot, IcBell, IcCheck, IcChev, IcDownload, IcEye, IcFile, IcPrinter, IcSearch, IcX } from "./ui";

interface Props {
  records: Pointage[];
  personnes: Personne[];
  signalements: Signalement[];
  onAddSig: (s: Signalement) => void;
  onPatchSig: (id: string, patch: Partial<Signalement>) => void;
  log: (action: string, detail: string, actor: string, role: AuditRole) => void;
  notify: (msg: string, tone?: "ok" | "err" | "info") => void;
}

const ACTEUR = "greffe.BLANCHET";

export default function Greffe({ records, personnes, signalements, onAddSig, onPatchSig, log, notify }: Props) {
  const [query, setQuery] = useState("");
  const [canalFilter, setCanalFilter] = useState<"TOUS" | "SMS" | "MAIL">("TOUS");
  const [statutFilter, setStatutFilter] = useState<"TOUS" | "ok" | "danger" | "warn">("TOUS");
  const [jugeFilter, setJugeFilter] = useState("TOUS");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [printNode, setPrintNode] = useState<ReactNode | null>(null);
  const [envoiSig, setEnvoiSig] = useState<string | null>(null);

  useEffect(() => {
    if (!printNode) return;
    const t = window.setTimeout(() => { window.print(); setPrintNode(null); }, 300);
    return () => window.clearTimeout(t);
  }, [printNode]);

  const byPerson = (id: string) => personnes.find((p) => p.id === id);
  const juges = useMemo(() => Array.from(new Set(personnes.map((p) => p.juge))), [personnes]);
  const sorted = useMemo(() => [...records].sort((a, b) => b.dateISO.localeCompare(a.dateISO)), [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((r) => {
      const p = byPerson(r.personneId);
      if (!p) return false;
      if (canalFilter !== "TOUS" && r.canal !== canalFilter) return false;
      if (statutFilter !== "TOUS" && statutDe(p, records).tone !== statutFilter) return false;
      if (jugeFilter !== "TOUS" && p.juge !== jugeFilter) return false;
      if (du && new Date(r.dateISO).getTime() < new Date(du + "T00:00:00").getTime()) return false;
      if (au && new Date(r.dateISO).getTime() > new Date(au + "T23:59:59").getTime()) return false;
      if (q && !`${p.nom} ${p.prenom} ${p.dossier} ${r.ref} ${r.agent} ${r.lieu}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sorted, query, canalFilter, statutFilter, jugeFilter, du, au, records, personnes]);

  /* stats */
  const now = Date.now();
  const last7 = records.filter((r) => now - new Date(r.dateISO).getTime() < 7 * 86_400_000).length;
  const manquements = personnes.filter((p) => statutDe(p, records).tone === "danger");
  const aConvoquer = personnes.filter((p) => !dernierPointage(p, records));

  /* graphique 14 jours */
  const days = useMemo(() => {
    const arr: { d: Date; n: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      arr.push({ d, n: 0 });
    }
    for (const r of records) {
      const rd = new Date(r.dateISO);
      const slot = arr.find((a) => a.d.getFullYear() === rd.getFullYear() && a.d.getMonth() === rd.getMonth() && a.d.getDate() === rd.getDate());
      if (slot) slot.n++;
    }
    return arr;
  }, [records]);
  const maxN = Math.max(...days.map((x) => x.n), 1);
  const isToday = (d: Date) => { const t = new Date(); return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear(); };

  /* ---------------- exports (EX-GRE-05, tracés EX-ADM-02) ---------------- */
  const exportCsv = () => {
    const rows: string[][] = [
      ["Référence", "Nom", "Prénom", "Dossier", "Date ISO 8601", "Agent", "Lieu", "Canal", "Scellement", "Empreinte SHA-256"],
      ...filtered.map((r) => {
        const p = byPerson(r.personneId);
        return [r.ref, p?.nom ?? "", p?.prenom ?? "", p?.dossier ?? "", r.dateISO, r.agent, r.lieu, r.canal, r.statut, r.hash];
      }),
    ];
    const csv = rows.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pjc-greffe-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    log("EXPORT_CSV", `Export CSV — ${filtered.length} pointages (filtres : canal=${canalFilter}, juge=${jugeFilter}, période=${du || "…"}→${au || "…"})`, ACTEUR, "GREFFE");
    notify(`Export CSV généré — ${filtered.length} pointages, action journalisée`, "ok");
  };

  const exportPdf = () => {
    log("EXPORT_PDF", `Édition imprimable — ${filtered.length} pointages (filtres : canal=${canalFilter}, juge=${jugeFilter}, période=${du || "…"}→${au || "…"})`, ACTEUR, "GREFFE");
    notify("Édition PDF générée — action journalisée dans l'audit", "ok");
    setPrintNode(
      <div className="print-zone mx-auto max-w-3xl bg-white p-8 text-ink shadow-2xl">
        <div className="trico h-[4px]" />
        <div className="mt-4 flex items-start justify-between border-b-2 border-navy pb-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink/50">République française — Ministère de la justice</p>
            <h1 className="font-display text-2xl font-black uppercase text-navy">Relevé des pointages — PJC</h1>
            <p className="mt-1 font-mono text-[10.5px] text-ink/55">
              Édité le {fmtDateTime(new Date().toISOString())} par {ACTEUR} — {filtered.length} ligne{filtered.length > 1 ? "s" : ""}
            </p>
          </div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-ink/45">Diffusion restreinte</p>
        </div>
        <table className="mt-4 w-full border-collapse text-[10.5px]">
          <thead>
            <tr className="bg-navy text-white">
              {["Référence", "Personne", "Dossier", "Date & heure", "Lieu", "Canal", "Agent", "Empreinte (extrait)"].map((h) => (
                <th key={h} className="border border-navy px-2 py-1.5 text-left font-mono font-semibold uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const p = byPerson(r.personneId);
              return (
                <tr key={r.id}>
                  <td className="border border-line px-2 py-1.5 font-mono">{r.ref}</td>
                  <td className="border border-line px-2 py-1.5 font-semibold">{p?.nom} {p?.prenom}</td>
                  <td className="border border-line px-2 py-1.5 font-mono">{p?.dossier}</td>
                  <td className="border border-line px-2 py-1.5">{fmtDateTime(r.dateISO)}</td>
                  <td className="border border-line px-2 py-1.5">{r.lieu}</td>
                  <td className="border border-line px-2 py-1.5">{r.canal}</td>
                  <td className="border border-line px-2 py-1.5">{r.agent}</td>
                  <td className="border border-line px-2 py-1.5 font-mono">{r.statut === "Validé" ? r.hash.slice(0, 16) + "…" : "à sceller"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-4 border-t border-line pt-3 font-mono text-[9.5px] text-ink/50">
          Document généré par la plateforme PJC — l'export est tracé au journal d'audit scellé (EX-ADM-02). Vérification d'intégrité possible via les empreintes.
        </p>
      </div>,
    );
  };

  /* ---------------- signalements (EX-GRE-04) ---------------- */
  const ouverts = signalements.filter((s) => s.etat !== "Pris en charge");
  const clotures = signalements.filter((s) => s.etat === "Pris en charge");
  const signaler = (p: Personne) => {
    const st = statutDe(p, records);
    const sig: Signalement = {
      id: crypto.randomUUID(),
      personneId: p.id,
      creeLe: new Date().toISOString(),
      par: ACTEUR,
      etat: "En attente",
      motif: st.detail,
    };
    onAddSig(sig);
    log("SIGNALEMENT_CREE", `${p.nom} ${p.prenom} (${p.dossier}) — manquement constaté, transmission JLD + parquet en attente`, ACTEUR, "GREFFE");
    notify(`Signalement créé pour ${p.nom} ${p.prenom} — en attente de transmission`, "info");
  };
  const transmettre = (s: Signalement) => {
    const p = byPerson(s.personneId);
    setEnvoiSig(s.id);
    window.setTimeout(() => {
      onPatchSig(s.id, { etat: "Transmis", transmisLe: new Date().toISOString() });
      log("SIGNALEMENT_TRANSMIS", `${p?.nom ?? "?"} ${p?.prenom ?? ""} (${p?.dossier ?? "?"}) — transmis au JLD et au parquet (art. 141-2 CPP)`, ACTEUR, "GREFFE");
      notify("Signalement transmis au JLD et au parquet", "ok");
      setEnvoiSig(null);
    }, 1000);
  };
  const acquitter = (s: Signalement) => {
    const p = byPerson(s.personneId);
    const ref = `JLD-2026-${String(140 + signalements.length + s.id.length).padStart(4, "0")}`;
    onPatchSig(s.id, { etat: "Pris en charge", acquitteLe: new Date().toISOString(), refAcquit: ref });
    log("SIGNALEMENT_ACQUITTE", `${p?.nom ?? "?"} ${p?.prenom ?? ""} (${p?.dossier ?? "?"}) — accusé de prise en charge ${ref} reçu du cabinet du JLD`, ACTEUR, "GREFFE");
    notify(`Accusé de prise en charge enregistré — ${ref}`, "ok");
  };

  const ouvrirDetail = (r: Pointage) => {
    setSelectedId(r.id);
    const p = byPerson(r.personneId);
    log("CONSULTATION_DOSSIER", `${r.ref} — ${p?.nom ?? "?"} ${p?.prenom ?? ""} (${p?.dossier ?? "?"}) : consultation du détail (signature, empreinte, horodatage)`, ACTEUR, "GREFFE");
  };

  const sel = selectedId ? records.find((r) => r.id === selectedId) : null;
  const selP = sel ? byPerson(sel.personneId) : null;

  const filtreActif = query || canalFilter !== "TOUS" || statutFilter !== "TOUS" || jugeFilter !== "TOUS" || du || au;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="rv is-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-royal">
            <IcFile className="w-4 h-4 text-crimson" /> Portail greffe — consultation & suivi des mesures
          </p>
          <h2 className="mt-1 font-display text-3xl font-black uppercase tracking-tight text-navy">Suivi des pointages</h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button onClick={exportPdf} className="flex min-h-[44px] items-center gap-2.5 border border-navy px-5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-navy transition-all hover:bg-navy hover:text-white active:scale-[0.985] cursor-pointer">
            <IcPrinter className="h-4 w-4" /> Imprimer / PDF
          </button>
          <button onClick={exportCsv} className="flex min-h-[44px] items-center gap-2.5 bg-navy px-5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 active:scale-[0.985] cursor-pointer">
            <IcDownload className="h-4 w-4" /> Exporter CSV ({filtered.length})
          </button>
        </div>
      </div>

      {/* indicateurs + graphique */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="border border-line bg-white p-5">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-navy">Activité — 14 derniers jours (EX-GRE-01)</h3>
            <span className="font-mono text-[11px] text-ink/50">{records.length} pointages au registre</span>
          </div>
          <div className="mt-5 flex h-36 items-end gap-1.5">
            {days.map((x, i) => (
              <div key={i} className="group relative flex-1" title={`${x.d.toLocaleDateString("fr-FR")} — ${x.n} pointage${x.n > 1 ? "s" : ""}`}>
                <div
                  className={`anim-bar w-full transition-colors ${isToday(x.d) ? "bg-crimson group-hover:bg-danger" : "bg-royal/80 group-hover:bg-royal"}`}
                  style={{ height: `${Math.max(4, (x.n / maxN) * 132)}px`, animationDelay: `${i * 40}ms` }}
                />
                {x.n > 0 && <span className="absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-[10px] font-bold text-ink/60">{x.n}</span>}
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-ink/40">
            <span>{fmtDate(days[0].d.toISOString())}</span>
            <span className="font-bold text-crimson">Aujourd'hui</span>
            <span>{fmtDate(days[13].d.toISOString())}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[
            { v: last7, l: "pointages · 7 jours", tone: "text-navy", border: "border-l-royal" },
            { v: manquements.length, l: "manquements à signaler", tone: "text-danger", border: "border-l-danger" },
            { v: aConvoquer.length, l: "personnes à convoquer", tone: "text-warn", border: "border-l-warn" },
            { v: personnes.length, l: "mesures suivies", tone: "text-navy", border: "border-l-navy" },
          ].map((s) => (
            <div key={s.l} className={`border border-line ${s.border} border-l-4 bg-white p-4 transition-transform hover:-translate-y-0.5`}>
              <p className={`font-display text-4xl font-black tabular-nums ${s.tone}`}>{s.v}</p>
              <p className="mt-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/55">{s.l}</p>
            </div>
          ))}
        </div>
      </div>

      {/* signalements EX-GRE-04 */}
      <div className="mt-5 border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold uppercase text-navy">
            <IcBell className="h-4.5 w-4.5 text-crimson" /> Signalements JLD & parquet (EX-GRE-04)
          </h3>
          <span className="font-mono text-[11px] text-ink/50">{ouverts.length} en cours · {clotures.length} pris en charge</span>
        </div>
        <div className="p-4 sm:p-5">
          {manquements.length === 0 && ouverts.length === 0 && clotures.length === 0 && (
            <p className="text-[13px] text-ink/50">Aucun manquement constaté — tous les pointages sont à jour.</p>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            {manquements
              .filter((p) => !signalements.some((s) => s.personneId === p.id && s.etat !== "Pris en charge"))
              .map((p) => {
                const last = dernierPointage(p, records);
                return (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border border-danger/40 border-l-4 border-l-danger bg-danger/5 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-navy">{p.nom} {p.prenom} <span className="font-mono text-[10.5px] font-normal text-ink/50">· {p.dossier}</span></p>
                      <p className="text-[12px] text-ink/70">
                        {last ? `Dernier pointage il y a ${daysSince(last.dateISO)} j — délai de ${p.freqJours} j dépassé.` : "Aucun pointage enregistré."}
                      </p>
                    </div>
                    <button onClick={() => signaler(p)} className="flex min-h-[40px] items-center gap-2 bg-danger px-4 py-2 font-display text-[11.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-crimson active:scale-[0.97] cursor-pointer">
                      Signaler
                    </button>
                  </div>
                );
              })}
            {[...ouverts, ...clotures].map((s) => {
              const p = byPerson(s.personneId);
              if (!p) return null;
              return (
                <div key={s.id} className={`border px-4 py-3 ${s.etat === "Pris en charge" ? "border-ok/40 bg-ok/5" : "border-warn/50 bg-warn/5"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-navy">{p.nom} {p.prenom} <span className="font-mono text-[10.5px] font-normal text-ink/50">· {p.dossier}</span></p>
                    <Chip tone={s.etat === "Pris en charge" ? "ok" : s.etat === "Transmis" ? "royal" : "warn"}>
                      {s.etat === "En attente" && <span className="pulse-dot h-1.5 w-1.5 bg-warn" />}
                      {s.etat === "Pris en charge" ? `Acquitté · ${s.refAcquit}` : s.etat}
                    </Chip>
                  </div>
                  <p className="mt-1 text-[12px] text-ink/70">{s.motif}</p>
                  <p className="mt-1 font-mono text-[10.5px] text-ink/45">
                    Créé le {fmtDateTime(s.creeLe)} par {s.par}
                    {s.transmisLe && <> · transmis le {fmtDateTime(s.transmisLe)}</>}
                    {s.acquitteLe && <> · acquitté le {fmtDateTime(s.acquitteLe)}</>}
                  </p>
                  {s.etat === "En attente" && (
                    <button onClick={() => transmettre(s)} disabled={envoiSig === s.id} className="mt-2.5 flex min-h-[38px] items-center gap-2 border border-navy px-3.5 py-1.5 font-display text-[11px] font-extrabold uppercase tracking-wide text-navy transition-colors hover:bg-navy hover:text-white disabled:opacity-50 cursor-pointer">
                      {envoiSig === s.id ? "Transmission en cours…" : "Transmettre au JLD + parquet"}
                    </button>
                  )}
                  {s.etat === "Transmis" && (
                    <button onClick={() => acquitter(s)} className="mt-2.5 flex min-h-[38px] items-center gap-2 border border-ok px-3.5 py-1.5 font-display text-[11px] font-extrabold uppercase tracking-wide text-ok transition-colors hover:bg-ok hover:text-white cursor-pointer">
                      <IcCheck className="h-3.5 w-3.5" /> Enregistrer l'accusé de prise en charge
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* filtres + table */}
      <div className="mt-5 border border-line bg-white">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <IcSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, dossier, référence, agent, lieu…"
              className="w-full border border-line bg-paper/60 py-2 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-ink/35 focus:border-royal focus:bg-white"
            />
          </div>
          <select value={canalFilter} onChange={(e) => setCanalFilter(e.target.value as typeof canalFilter)} className="border border-line bg-white px-2.5 py-2 text-sm text-navy outline-none focus:border-royal cursor-pointer" aria-label="Filtrer par canal">
            <option value="TOUS">Canal : tous</option><option value="SMS">SMS</option><option value="MAIL">E-mail</option>
          </select>
          <select value={statutFilter} onChange={(e) => setStatutFilter(e.target.value as typeof statutFilter)} className="border border-line bg-white px-2.5 py-2 text-sm text-navy outline-none focus:border-royal cursor-pointer" aria-label="Filtrer par statut de mesure">
            <option value="TOUS">Mesure : toutes</option><option value="ok">En règle</option><option value="danger">Manquement</option><option value="warn">À convoquer</option>
          </select>
          <select value={jugeFilter} onChange={(e) => setJugeFilter(e.target.value)} className="max-w-[190px] border border-line bg-white px-2.5 py-2 text-sm text-navy outline-none focus:border-royal cursor-pointer" aria-label="Filtrer par juge">
            <option value="TOUS">Juge : tous</option>
            {juges.map((j) => <option key={j} value={j}>{j.split(" — ")[0]}</option>)}
          </select>
          <label className="flex items-center gap-1.5 font-mono text-[11px] text-ink/55">
            du
            <input type="date" value={du} onChange={(e) => setDu(e.target.value)} className="border border-line bg-white px-2 py-1.5 text-[12.5px] text-navy outline-none focus:border-royal" />
          </label>
          <label className="flex items-center gap-1.5 font-mono text-[11px] text-ink/55">
            au
            <input type="date" value={au} onChange={(e) => setAu(e.target.value)} className="border border-line bg-white px-2 py-1.5 text-[12.5px] text-navy outline-none focus:border-royal" />
          </label>
          {filtreActif && (
            <button onClick={() => { setQuery(""); setCanalFilter("TOUS"); setStatutFilter("TOUS"); setJugeFilter("TOUS"); setDu(""); setAu(""); }} className="flex items-center gap-1 border border-line px-2.5 py-1.5 font-mono text-[10.5px] font-bold uppercase text-ink/55 transition-colors hover:border-crimson hover:text-crimson cursor-pointer">
              <IcX className="h-3 w-3" /> Réinit.
            </button>
          )}
          <span className="ml-auto font-mono text-[11px] text-ink/50">{filtered.length} résultat{filtered.length > 1 ? "s" : ""}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-navy text-white">
                {["Référence", "Personne", "Date & heure", "Lieu", "Canal", "Agent", "Scellement", "Mesure", ""].map((h, i) => (
                  <th key={i} className="px-3.5 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => {
                const p = byPerson(r.personneId);
                if (!p) return null;
                const st = statutDe(p, records);
                return (
                  <tr key={r.id} onClick={() => ouvrirDetail(r)} className={`group cursor-pointer border-t border-line transition-colors hover:bg-royal/[0.06] ${i % 2 ? "bg-paper/50" : ""}`}>
                    <td className="px-3.5 py-3 font-mono text-[12px] font-semibold text-royal whitespace-nowrap">{r.ref}</td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-navy font-display text-[11px] font-extrabold text-white">{initials(p)}</span>
                        <div>
                          <p className="text-sm font-semibold text-navy leading-tight">{p.nom} {p.prenom}</p>
                          <p className="font-mono text-[10.5px] text-ink/50">{p.dossier}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <p className="text-sm font-medium text-ink/85">{fmtDate(r.dateISO)}</p>
                      <p className="font-mono text-[10.5px] text-ink/50">{fmtHeure(r.dateISO)}</p>
                    </td>
                    <td className="px-3.5 py-3 text-[12.5px] text-ink/70 max-w-[170px] truncate">{r.lieu}</td>
                    <td className="px-3.5 py-3"><Chip tone="royal">{r.canal}</Chip></td>
                    <td className="px-3.5 py-3 text-[12.5px] font-medium text-ink/80 whitespace-nowrap">{r.agent}</td>
                    <td className="px-3.5 py-3">
                      {r.statut === "Validé"
                        ? <Chip tone="ok"><IcCheck className="h-3 w-3" /> Scellé</Chip>
                        : <Chip tone="warn"><span className="pulse-dot h-1.5 w-1.5 bg-warn" /> À sceller</Chip>}
                    </td>
                    <td className="px-3.5 py-3"><Chip tone={st.tone}><Dot tone={st.tone} />{st.label}</Chip></td>
                    <td className="px-3.5 py-3">
                      <span className="flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase text-ink/35 transition-colors group-hover:text-royal">
                        <IcEye className="h-3.5 w-3.5" /> Voir <IcChev className="h-3 w-3" />
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-ink/50">Aucun pointage ne correspond aux critères.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* panneau de détail */}
      {sel && selP && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-navy/50 cursor-default" onClick={() => setSelectedId(null)} aria-label="Fermer" />
          <div className="anim-slide-right relative h-full w-full max-w-md overflow-y-auto border-l border-line bg-white shadow-2xl">
            <div className="trico h-[4px]" />
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/50">Pointage {sel.ref} (EX-GRE-03)</p>
                <p className="font-display text-lg font-extrabold uppercase text-navy">{selP.nom} {selP.prenom}</p>
              </div>
              <button onClick={() => setSelectedId(null)} className="flex h-9 w-9 items-center justify-center border border-line text-ink/60 transition-colors hover:border-crimson hover:text-crimson cursor-pointer" aria-label="Fermer le panneau">
                <IcX className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-5 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center bg-navy font-display text-base font-extrabold text-white">{initials(selP)}</span>
                <div className="text-[12.5px] text-ink/70">
                  <p className="font-mono text-[11px]">{selP.dossier} · né(e) le {selP.naissance}</p>
                  <p>{selP.juge}</p>
                </div>
              </div>
              <dl className="space-y-2.5 text-[13px]">
                {[
                  ["Date & heure légales", fmtDateTime(sel.dateISO)],
                  ["Horodatage ISO 8601", sel.dateISO],
                  ["Agent vérificateur", sel.agent],
                  ["Lieu", sel.lieu],
                  ["Canal de vérification", `${sel.canal} — OTP confirmé`],
                  ["Scellement", sel.statut === "Validé" ? "Validé — empreinte opposable" : "En attente de resynchronisation (EX-TER-07)"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-4 border-b border-dashed border-line pb-2">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45 shrink-0">{k}</dt>
                    <dd className="text-right font-mono text-[12px] font-medium text-ink/90 break-all">{v}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45">Empreinte SHA-256</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="flex-1 break-all border border-line bg-paper/70 px-3 py-2 font-mono text-[11.5px] text-navy">
                    {sel.statut === "Validé" ? sel.hash : "EN ATTENTE DE SCELLEMENT"}
                  </code>
                  {sel.statut === "Validé" && (
                    <button
                      onClick={() => navigator.clipboard?.writeText(sel.hash).then(
                        () => notify("Empreinte copiée dans le presse-papiers", "ok"),
                        () => notify("Copie impossible dans ce navigateur", "err"),
                      )}
                      className="shrink-0 border border-line px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-wide text-navy transition-colors hover:border-royal hover:text-royal cursor-pointer"
                    >
                      Copier
                    </button>
                  )}
                </div>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45">Signature numérisée</p>
                <div className="mt-1.5 border border-line bg-white p-3">
                  <img src={sel.signature} alt={`Signature — ${selP.nom}`} className="h-14" />
                </div>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45">Obligations rattachées</p>
                <ul className="mt-2 space-y-1.5">
                  {selP.obligations.map((o) => (
                    <li key={o} className="flex gap-2 text-[12.5px] text-ink/80"><IcCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />{o}</li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => {
                  log("ATTESTATION_IMPRIMEE", `${sel.ref} — édition du récépissé depuis le portail greffe`, ACTEUR, "GREFFE");
                  setPrintNode(<div className="flex justify-center"><Recu p={selP} r={sel} /></div>);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 bg-navy px-4 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 active:scale-[0.985] cursor-pointer"
              >
                <IcPrinter className="h-4 w-4" /> Imprimer le récépissé
              </button>
              <p className="border border-line bg-paper/60 px-3.5 py-3 text-[11.5px] leading-relaxed text-ink/60">
                L'intégrité de ce pointage peut être vérifiée à tout moment par comparaison de l'empreinte avec le journal d'audit
                scellé (EX-ADM-02). Toute consultation de dossier est elle-même journalisée.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* édition imprimable */}
      {printNode && <div className="fixed inset-0 z-[80] overflow-auto bg-navy/60 p-6">{printNode}</div>}
    </div>
  );
}
