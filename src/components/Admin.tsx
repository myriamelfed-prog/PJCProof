import { useMemo, useState } from "react";
import {
  fmtDateTime, loadAdmin, saveAdmin, statutDe,
  type Personne, type Pointage,
} from "../data";
import { verifyChain, type AuditEntry, type AuditRole } from "../audit";
import { Chip, IcAlert, IcBuilding, IcCheck, IcDatabase, IcDownload, IcKey, IcLink, IcPlus, IcPower, IcRefresh, IcScale, IcUsers } from "./ui";

interface Props {
  records: Pointage[];
  personnes: Personne[];
  audit: AuditEntry[];
  log: (action: string, detail: string, actor: string, role: AuditRole) => void;
  notify: (msg: string, tone?: "ok" | "err" | "info") => void;
}

const ADMIN = "adm.ROCHE";
type Tab = "agents" | "sites" | "hab" | "audit" | "stats";

const GRADES = ["Brigadier", "GAV", "Adjudant", "Gardien de la paix", "Major"];
const GRADE_PREFIX: Record<string, string> = {
  Brigadier: "BRIG", GAV: "GAV", Adjudant: "ADJ", "Gardien de la paix": "GPX", Major: "MAJ",
};

const ROLE_TONE: Record<AuditRole, "royal" | "ok" | "crimson" | "ink"> = {
  AGENT: "royal", GREFFE: "ok", ADMIN: "crimson", PPSMJ: "ink", "SYSTÈME": "ink",
};

const TH = "px-3.5 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white";
const TD = "px-3.5 py-3 text-sm text-ink/90 align-top";

export default function Admin({ records, personnes, audit, log, notify }: Props) {
  const [tab, setTab] = useState<Tab>("agents");
  const [b, setB] = useState(loadAdmin);
  const [verifEnCours, setVerifEnCours] = useState(false);

  /* formulaires */
  const [nNom, setNNom] = useState("");
  const [nGrade, setNGrade] = useState(GRADES[0]);
  const [nSite, setNSite] = useState("s1");
  const [sNom, setSNom] = useState("");
  const [sType, setSType] = useState<"Commissariat" | "Brigade">("Commissariat");
  const [sRessort, setSRessort] = useState("TJ Bordeaux");

  const mutate = (fn: (draft: ReturnType<typeof loadAdmin>) => void) => {
    const next = structuredClone(b);
    fn(next);
    setB(next);
    saveAdmin(next);
  };

  /* ---------- agents (EX-ADM-01) ---------- */
  const creerAgent = () => {
    if (nNom.trim().length < 2) { notify("Saisissez un nom d'agent (2 caractères minimum)", "err"); return; }
    const badge = `${GRADE_PREFIX[nGrade]}-${String(Math.floor(100 + Math.random() * 900))}`;
    mutate((d) => {
      d.agents.push({ badge, nom: nNom.trim().toUpperCase(), grade: nGrade, siteId: nSite, actif: true });
      d.perms.push({ compte: badge, terminal: true, greffe: false, exportCsv: false, signalement: false });
    });
    log("ADMIN_AGENT_CREE", `Compte ${badge} (${nNom.trim().toUpperCase()}, ${nGrade}) créé — habilitation Terminal par défaut`, ADMIN, "ADMIN");
    notify(`Compte ${badge} créé — revue trimestrielle à programmer`, "ok");
    setNNom("");
  };

  const basculerAgent = (badge: string) => {
    const a = b.agents.find((x) => x.badge === badge);
    if (!a) return;
    mutate((d) => { const x = d.agents.find((y) => y.badge === badge); if (x) x.actif = !x.actif; });
    log(a.actif ? "ADMIN_AGENT_SUSPENDU" : "ADMIN_AGENT_REACTIVE", `Compte ${badge} (${a.nom}) ${a.actif ? "suspendu" : "réactivé"}`, ADMIN, "ADMIN");
    notify(`Compte ${badge} ${a.actif ? "suspendu" : "réactivé"}`, a.actif ? "info" : "ok");
  };

  const revue = (badge: string, coche: boolean) => {
    mutate((d) => { const x = d.agents.find((y) => y.badge === badge); if (x) x.revue = coche ? new Date().toLocaleDateString("fr-FR") : undefined; });
    if (coche) log("ADMIN_REVUE_TRIMESTRIELLE", `Revue trimestrielle des accès validée pour ${badge}`, ADMIN, "ADMIN");
  };

  /* ---------- sites ---------- */
  const creerSite = () => {
    if (sNom.trim().length < 3) { notify("Saisissez un nom de site (3 caractères minimum)", "err"); return; }
    const id = `s${Date.now()}`;
    mutate((d) => { d.sites.push({ id, nom: sNom.trim(), type: sType, ressort: sRessort, actif: true }); });
    log("ADMIN_SITE_CREE", `Site « ${sNom.trim()} » (${sType}, ${sRessort}) rattaché au dispositif`, ADMIN, "ADMIN");
    notify(`Site « ${sNom.trim()} » ajouté`, "ok");
    setSNom("");
  };

  const basculerSite = (id: string) => {
    const s = b.sites.find((x) => x.id === id);
    if (!s) return;
    mutate((d) => { const x = d.sites.find((y) => y.id === id); if (x) x.actif = !x.actif; });
    log("ADMIN_SITE_MODIFIE", `Site « ${s.nom} » ${s.actif ? "retiré du service" : "remis en service"}`, ADMIN, "ADMIN");
    notify(`Site « ${s.nom} » ${s.actif ? "retiré" : "remis en service"}`, "info");
  };

  /* ---------- habilitations ---------- */
  const basculerPerm = (compte: string, cle: "terminal" | "greffe" | "exportCsv" | "signalement") => {
    const cur = b.perms.find((x) => x.compte === compte);
    if (!cur) return;
    const labels = { terminal: "Terminal de pointage", greffe: "Portail greffe", exportCsv: "Exports CSV/PDF", signalement: "Signalements JLD" };
    mutate((d) => { const x = d.perms.find((y) => y.compte === compte); if (x) x[cle] = !x[cle]; });
    log("ADMIN_HABILITATION", `${compte} — « ${labels[cle]} » ${cur[cle] ? "retirée" : "accordée"}`, ADMIN, "ADMIN");
  };

  /* ---------- audit (EX-ADM-02) ---------- */
  const verif = useMemo(() => verifyChain(audit), [audit]);
  const lancerVerif = () => {
    if (verifEnCours) return;
    setVerifEnCours(true);
    window.setTimeout(() => {
      const v = verifyChain(audit);
      log("AUDIT_VERIFIE", `Contrôle d'intégrité manuel — ${v.total} maillons recalculés, ${v.ok ? "chaîne intègre (RAS)" : `RUPTURE au maillon ${v.brokenAt}`}`, ADMIN, "ADMIN");
      notify(v.ok ? `Chaîne d'audit intègre — ${v.total} maillons vérifiés` : `Anomalie détectée au maillon ${v.brokenAt} — escalade requise`, v.ok ? "ok" : "err");
      setVerifEnCours(false);
    }, 900);
  };
  const exportJournal = () => {
    const blob = new Blob([JSON.stringify(audit, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pjc-journal-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    log("AUDIT_EXPORT", `Journal d'audit exporté (JSON) — ${audit.length} entrées`, ADMIN, "ADMIN");
    notify("Journal d'audit exporté au format JSON", "ok");
  };

  /* ---------- indicateurs (EX-ADM-03) ---------- */
  const scelles = records.filter((r) => r.statut === "Validé").length;
  const manquants = personnes.filter((p) => statutDe(p, records).tone === "danger").length;
  const ressorts = useMemo(() => {
    const map = new Map<string, { sites: typeof b.sites; n: number; last?: string }>();
    for (const s of b.sites) {
      const e = map.get(s.ressort) ?? { sites: [], n: 0 };
      e.sites.push(s);
      e.n += records.filter((r) => r.lieu === s.nom).length;
      const lr = records.filter((r) => r.lieu === s.nom).sort((x, y) => y.dateISO.localeCompare(x.dateISO))[0];
      if (lr && (!e.last || lr.dateISO > e.last)) e.last = lr.dateISO;
      map.set(s.ressort, e);
    }
    return Array.from(map.entries());
  }, [b.sites, records]);
  const maxRessort = Math.max(...ressorts.map(([, e]) => e.n), 1);

  const Switch = ({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) => (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center border transition-colors cursor-pointer ${on ? "border-ok bg-ok/25" : "border-line bg-paper"}`}
    >
      <span className={`absolute h-4 w-4 transition-all ${on ? "left-6 bg-ok" : "left-1 bg-ink/30"}`} />
    </button>
  );

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "agents", label: "Comptes agents", icon: <IcUsers className="h-4 w-4" /> },
    { id: "sites", label: "Sites & ressorts", icon: <IcBuilding className="h-4 w-4" /> },
    { id: "hab", label: "Habilitations", icon: <IcKey className="h-4 w-4" /> },
    { id: "audit", label: "Journal d'audit", icon: <IcDatabase className="h-4 w-4" /> },
    { id: "stats", label: "Indicateurs", icon: <IcScale className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="rv is-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-royal">
            <IcKey className="w-4 h-4 text-crimson" /> Back-office — administration du dispositif
          </p>
          <h2 className="mt-1 font-display text-3xl font-black uppercase tracking-tight text-navy">Administration PJC</h2>
        </div>
        <Chip tone="crimson">Session {ADMIN} · RGS**</Chip>
      </div>

      {/* onglets */}
      <div className="mt-6 flex flex-wrap gap-1.5 border-b-2 border-navy">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-3 font-display text-[12.5px] font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
              tab === t.id ? "bg-navy text-white" : "bg-white text-ink/55 border border-b-0 border-line hover:text-navy"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* ---------------- agents ---------------- */}
      {tab === "agents" && (
        <div className="anim-fade-up mt-5 space-y-5">
          <div className="flex flex-wrap items-end gap-3 border border-line bg-white px-5 py-4">
            <label className="block flex-1 min-w-[180px]">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Nom de l'agent</span>
              <input value={nNom} onChange={(e) => setNNom(e.target.value)} placeholder="ex. P. MOREL" className="w-full border border-line bg-paper/60 px-3 py-2.5 text-sm outline-none focus:border-royal focus:bg-white" />
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Grade</span>
              <select value={nGrade} onChange={(e) => setNGrade(e.target.value)} className="border border-line bg-white px-3 py-2.5 text-sm cursor-pointer">
                {GRADES.map((g) => <option key={g}>{g}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Site de rattachement</span>
              <select value={nSite} onChange={(e) => setNSite(e.target.value)} className="border border-line bg-white px-3 py-2.5 text-sm cursor-pointer">
                {b.sites.filter((s) => s.actif).map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
              </select>
            </label>
            <button onClick={creerAgent} className="flex min-h-[44px] items-center gap-2 bg-crimson px-5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-danger active:scale-[0.98] cursor-pointer">
              <IcPlus className="h-4 w-4" /> Créer le compte
            </button>
          </div>
          <div className="overflow-x-auto border border-line bg-white">
            <table className="w-full">
              <thead><tr className="bg-navy">{["Badge", "Agent", "Grade", "Site", "Statut", "Revue trimestrielle", ""].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
              <tbody>
                {b.agents.map((a, i) => (
                  <tr key={a.badge} className={`border-t border-line transition-colors hover:bg-royal/5 ${i % 2 ? "bg-paper/50" : ""}`}>
                    <td className={`${TD} font-mono font-semibold text-royal`}>{a.badge}</td>
                    <td className={`${TD} font-semibold text-navy`}>{a.nom}</td>
                    <td className={TD}>{a.grade}</td>
                    <td className={`${TD} text-[12.5px]`}>{b.sites.find((s) => s.id === a.siteId)?.nom ?? "—"}</td>
                    <td className={TD}>{a.actif ? <Chip tone="ok"><IcCheck className="h-3 w-3" /> Actif</Chip> : <Chip tone="danger">Suspendu</Chip>}</td>
                    <td className={TD}>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={!!a.revue} onChange={(e) => revue(a.badge, e.target.checked)} className="h-4 w-4 accent-[#177245]" />
                        <span className={`font-mono text-[11px] ${a.revue ? "text-ok" : "text-warn"}`}>{a.revue ? `validée le ${a.revue}` : "à programmer (T3 2026)"}</span>
                      </label>
                    </td>
                    <td className={TD}>
                      <button onClick={() => basculerAgent(a.badge)} className={`flex min-h-[36px] items-center gap-1.5 border px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase transition-colors cursor-pointer ${a.actif ? "border-danger/50 text-danger hover:bg-danger hover:text-white" : "border-ok/60 text-ok hover:bg-ok hover:text-white"}`}>
                        <IcPower className="h-3.5 w-3.5" /> {a.actif ? "Suspendre" : "Réactiver"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- sites ---------------- */}
      {tab === "sites" && (
        <div className="anim-fade-up mt-5 space-y-5">
          <div className="flex flex-wrap items-end gap-3 border border-line bg-white px-5 py-4">
            <label className="block flex-1 min-w-[220px]">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Nom du site</span>
              <input value={sNom} onChange={(e) => setSNom(e.target.value)} placeholder="ex. Commissariat de Pessac" className="w-full border border-line bg-paper/60 px-3 py-2.5 text-sm outline-none focus:border-royal focus:bg-white" />
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Type</span>
              <select value={sType} onChange={(e) => setSType(e.target.value as typeof sType)} className="border border-line bg-white px-3 py-2.5 text-sm cursor-pointer">
                <option>Commissariat</option><option>Brigade</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Ressort</span>
              <select value={sRessort} onChange={(e) => setSRessort(e.target.value)} className="border border-line bg-white px-3 py-2.5 text-sm cursor-pointer">
                {["TJ Bordeaux", "TJ Libourne", "TJ Langon"].map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <button onClick={creerSite} className="flex min-h-[44px] items-center gap-2 bg-crimson px-5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-danger active:scale-[0.98] cursor-pointer">
              <IcPlus className="h-4 w-4" /> Rattacher le site
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {b.sites.map((s) => (
              <div key={s.id} className={`border bg-white p-4 transition-all hover:-translate-y-0.5 ${s.actif ? "border-line" : "border-line opacity-60"}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center bg-navy text-white"><IcBuilding className="h-5 w-5" /></span>
                  <Chip tone={s.actif ? "ok" : "ink"}>{s.actif ? "En service" : "Hors service"}</Chip>
                </div>
                <p className="mt-3 font-display text-[15px] font-extrabold uppercase leading-tight text-navy">{s.nom}</p>
                <p className="mt-1 font-mono text-[11px] text-ink/55">{s.type} · ressort {s.ressort}</p>
                <p className="mt-1 font-mono text-[11px] text-ink/55">{records.filter((r) => r.lieu === s.nom).length} pointages enregistrés</p>
                <button onClick={() => basculerSite(s.id)} className={`mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 border px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase transition-colors cursor-pointer ${s.actif ? "border-danger/50 text-danger hover:bg-danger hover:text-white" : "border-ok/60 text-ok hover:bg-ok hover:text-white"}`}>
                  <IcPower className="h-3.5 w-3.5" /> {s.actif ? "Retirer du service" : "Remettre en service"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- habilitations ---------------- */}
      {tab === "hab" && (
        <div className="anim-fade-up mt-5 overflow-x-auto border border-line bg-white">
          <table className="w-full">
            <thead>
              <tr className="bg-navy">
                <th className={TH}>Compte</th>
                <th className={TH}>Terminal de pointage</th>
                <th className={TH}>Portail greffe</th>
                <th className={TH}>Exports CSV / PDF</th>
                <th className={TH}>Signalements JLD</th>
              </tr>
            </thead>
            <tbody>
              {b.perms.map((h, i) => (
                <tr key={h.compte} className={`border-t border-line transition-colors hover:bg-royal/5 ${i % 2 ? "bg-paper/50" : ""}`}>
                  <td className={`${TD} font-mono font-semibold text-royal`}>{h.compte}</td>
                  {(["terminal", "greffe", "exportCsv", "signalement"] as const).map((cle) => (
                    <td key={cle} className={TD}><Switch on={h[cle]} onToggle={() => basculerPerm(h.compte, cle)} label={`${h.compte} — ${cle}`} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-3 text-[12px] text-ink/55">
            Chaque modification d'habilitation est inscrite au journal d'audit scellé (EX-ADM-02) et fait l'objet d'une revue trimestrielle (EX-ADM-01).
          </p>
        </div>
      )}

      {/* ---------------- audit ---------------- */}
      {tab === "audit" && (
        <div className="anim-fade-up mt-5 space-y-4">
          <div className={`flex flex-wrap items-center justify-between gap-3 border border-l-4 px-5 py-4 ${verif.ok ? "border-ok/40 border-l-ok bg-ok/5" : "border-danger/40 border-l-danger bg-danger/5"}`}>
            <div className="flex items-center gap-3">
              <IcLink className={`h-6 w-6 ${verif.ok ? "text-ok" : "text-danger"}`} />
              <div>
                <p className={`font-display text-[15px] font-extrabold uppercase ${verif.ok ? "text-ok" : "text-danger"}`}>
                  {verif.ok ? "Chaîne d'intégrité vérifiée" : `Rupture de chaîne détectée (maillon ${verif.brokenAt})`}
                </p>
                <p className="text-[12.5px] text-ink/65">
                  {verif.total} maillons recalculés — chaque entrée est liée à la précédente par son empreinte (anti-falsification).
                </p>
              </div>
            </div>
            <div className="flex gap-2.5">
              <button onClick={lancerVerif} className="flex min-h-[44px] items-center gap-2 border border-navy px-4 py-2 font-display text-[11.5px] font-extrabold uppercase tracking-wide text-navy transition-colors hover:bg-navy hover:text-white cursor-pointer">
                <IcRefresh className={`h-4 w-4 ${verifEnCours ? "animate-spin" : ""}`} /> {verifEnCours ? "Recalcul…" : "Vérifier l'intégrité"}
              </button>
              <button onClick={exportJournal} className="flex min-h-[44px] items-center gap-2 bg-navy px-4 py-2 font-display text-[11.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 cursor-pointer">
                <IcDownload className="h-4 w-4" /> Export JSON
              </button>
            </div>
          </div>
          <div className="overflow-x-auto border border-line bg-white">
            <table className="w-full">
              <thead>
                <tr className="bg-navy">{["#", "Horodatage", "Acteur", "Profil", "Action", "Détail", "Empreinte (extrait)"].map((h) => <th key={h} className={TH}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {[...audit].reverse().map((e) => (
                  <tr key={e.seq} className="border-t border-line align-top transition-colors hover:bg-royal/5">
                    <td className={`${TD} font-mono text-[11px] text-ink/45`}>#{String(e.seq).padStart(3, "0")}</td>
                    <td className={`${TD} font-mono text-[11.5px] whitespace-nowrap`}>{fmtDateTime(e.ts)}</td>
                    <td className={`${TD} font-semibold text-navy whitespace-nowrap`}>{e.actor}</td>
                    <td className={TD}><Chip tone={ROLE_TONE[e.role]}>{e.role}</Chip></td>
                    <td className={`${TD} font-mono text-[11px] font-bold text-crimson whitespace-nowrap`}>{e.action}</td>
                    <td className={`${TD} text-[12.5px] text-ink/75 max-w-[380px]`}>{e.detail}</td>
                    <td className={`${TD} font-mono text-[10.5px] text-ink/45`} title={`prev: ${e.prevHash}`}>{e.hash.slice(0, 10)}…</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- indicateurs ---------------- */}
      {tab === "stats" && (
        <div className="anim-fade-up mt-5 space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { v: records.length, l: "pointages au registre", tone: "text-navy", border: "border-l-royal" },
              { v: `${Math.round((scelles / Math.max(records.length, 1)) * 100)} %`, l: "scellés & opposables", tone: "text-ok", border: "border-l-ok" },
              { v: manquants, l: "manquements actifs", tone: "text-danger", border: "border-l-danger" },
              { v: personnes.length, l: "mesures suivies", tone: "text-navy", border: "border-l-navy" },
            ].map((s) => (
              <div key={s.l} className={`border border-line ${s.border} border-l-4 bg-white p-4 transition-transform hover:-translate-y-0.5`}>
                <p className={`font-display text-4xl font-black tabular-nums ${s.tone}`}>{s.v}</p>
                <p className="mt-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/55">{s.l}</p>
              </div>
            ))}
          </div>
          <div className="border border-line bg-white p-5">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-base font-extrabold uppercase text-navy">Activité par ressort de juridiction (EX-ADM-03)</h3>
              <span className="font-mono text-[11px] text-ink/50">base : {records.length} pointages</span>
            </div>
            <div className="mt-5 space-y-5">
              {ressorts.map(([nom, e]) => (
                <div key={nom}>
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-display text-[13.5px] font-extrabold uppercase text-navy">{nom}</p>
                    <p className="font-mono text-[11px] text-ink/55">
                      {e.n} pointage{e.n > 1 ? "s" : ""} · {e.sites.filter((s) => s.actif).length}/{e.sites.length} sites actifs
                      {e.last && <> · dernière activité {fmtDateTime(e.last)}</>}
                    </p>
                  </div>
                  <div className="relative h-8 w-full border border-line bg-paper/70">
                    <div className="anim-bar absolute inset-y-0 left-0 flex items-center bg-navy px-2.5 transition-colors hover:bg-navy2" style={{ width: `${Math.max(6, (e.n / maxRessort) * 100)}%` }}>
                      <span className="font-mono text-[10.5px] font-bold text-white">{Math.round((e.n / Math.max(records.length, 1)) * 100)} %</span>
                    </div>
                  </div>
                  <p className="mt-1 text-[11.5px] text-ink/50">{e.sites.map((s) => s.nom).join(" · ")}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-start gap-3 border border-line border-l-4 border-l-royal bg-white px-5 py-4">
            <IcAlert className="mt-0.5 h-4 w-4 shrink-0 text-royal" />
            <p className="text-[12.5px] leading-relaxed text-ink/70">
              Les indicateurs sont consolidés chaque nuit et archivés 5 ans. En production, ils alimentent le tableau de bord national du
              bureau de l'exécution des peines et servent de base au dimensionnement des effectifs de guichet (cible : pointage &lt; 2 min).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
