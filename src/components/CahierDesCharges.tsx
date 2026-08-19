import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Chip, IcScale, IcShield, IcLock, IcCheck, IcAlert } from "./ui";

const SECTIONS = [
  { id: "s01", n: "01", t: "Contexte & objectifs" },
  { id: "s02", n: "02", t: "Périmètre & définitions" },
  { id: "s03", n: "03", t: "Acteurs & habilitations" },
  { id: "s04", n: "04", t: "Exigences fonctionnelles" },
  { id: "s05", n: "05", t: "Parcours type d'un pointage" },
  { id: "s06", n: "06", t: "Exigences techniques" },
  { id: "s07", n: "07", t: "Sécurité, RGPD & conformité" },
  { id: "s08", n: "08", t: "Performance & accessibilité" },
  { id: "s09", n: "09", t: "Calendrier & jalons" },
  { id: "s10", n: "10", t: "Analyse des risques" },
  { id: "s11", n: "11", t: "Livrables & recette" },
];

/* ------------------------------ helpers ------------------------------ */

function Sec({ id, n, title, children }: { id: string; n: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="rv scroll-mt-28 border border-line bg-white shadow-[0_1px_0_rgba(12,23,35,0.05)]">
      <header className="flex items-baseline gap-4 border-b-2 border-navy px-6 py-4 sm:px-8">
        <span className="font-mono text-xs font-bold text-crimson">{n}</span>
        <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-navy">{title}</h2>
      </header>
      <div className="px-6 py-6 sm:px-8 space-y-5">{children}</div>
    </section>
  );
}

function Prio({ p }: { p: "P0" | "P1" | "P2" }) {
  const map = {
    P0: { tone: "crimson" as const, label: "P0 · Indispensable" },
    P1: { tone: "royal" as const, label: "P1 · Souhaité" },
    P2: { tone: "ink" as const, label: "P2 · Optionnel" },
  };
  return <Chip tone={map[p].tone}>{map[p].label}</Chip>;
}

function ReqTable({ rows }: { rows: [string, ReactNode, "P0" | "P1" | "P2"][] }) {
  return (
    <div className="overflow-x-auto border border-line">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-navy text-white">
            <th className="px-3 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] w-28">Réf.</th>
            <th className="px-3 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em]">Exigence</th>
            <th className="px-3 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] w-40">Priorité</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, txt, p], i) => (
            <tr key={id} className={`border-t border-line align-top transition-colors hover:bg-royal/5 ${i % 2 ? "bg-paper/60" : ""}`}>
              <td className="px-3 py-2.5 font-mono text-xs font-semibold text-royal whitespace-nowrap">{id}</td>
              <td className="px-3 py-2.5 text-ink/90">{txt}</td>
              <td className="px-3 py-2.5"><Prio p={p} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Callout({ title, tone = "crimson", children }: { title: string; tone?: "crimson" | "royal"; children: ReactNode }) {
  const border = tone === "crimson" ? "border-l-crimson" : "border-l-royal";
  const icon = tone === "crimson" ? <IcAlert className="w-4 h-4 text-crimson shrink-0" /> : <IcShield className="w-4 h-4 text-royal shrink-0" />;
  return (
    <div className={`border border-line ${border} border-l-4 bg-paper/70 px-4 py-3.5`}>
      <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70 mb-1.5">
        {icon} {title}
      </p>
      <div className="text-sm text-ink/85 leading-relaxed">{children}</div>
    </div>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2.5 text-sm text-ink/85 leading-relaxed">
      <span className="mt-[7px] w-1.5 h-1.5 shrink-0 bg-crimson" />
      <span>{children}</span>
    </li>
  );
}

const TH = "px-3 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white";
const TD = "px-3 py-2.5 text-sm text-ink/90 align-top";

/* ------------------------------ composant ---------------------------- */

export default function CahierDesCharges() {
  const [active, setActive] = useState("s01");
  const [prog, setProg] = useState(0);
  const docRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const spy = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-30% 0px -60% 0px" },
    );
    const reveal = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            reveal.unobserve(e.target);
          }
        }),
      { threshold: 0.06 },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) spy.observe(el);
    });
    document.querySelectorAll(".rv").forEach((el) => reveal.observe(el));
    return () => {
      spy.disconnect();
      reveal.disconnect();
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const el = docRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = Math.max(1, r.height - window.innerHeight * 0.35);
      setProg(Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.2) / total)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      {/* barre de progression de lecture */}
      <div className="fixed left-0 top-[67px] z-30 h-[3px] w-full bg-transparent pointer-events-none sm:top-[69px]">
        <div className="h-full bg-crimson transition-[width] duration-150 ease-out" style={{ width: `${prog * 100}%` }} />
      </div>

      <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-8">
        {/* --------------------- table des matières --------------------- */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <nav className="border border-line bg-white">
              <p className="border-b border-line px-4 py-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">
                Table des matières
              </p>
              <ul>
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => jump(s.id)}
                      className={`group flex w-full items-baseline gap-2.5 border-l-2 px-3.5 py-2 text-left text-[13px] transition-all cursor-pointer ${
                        active === s.id
                          ? "border-l-crimson bg-crimson/5 font-semibold text-navy"
                          : "border-l-transparent text-ink/70 hover:border-l-line hover:bg-paper/70 hover:text-navy"
                      }`}
                    >
                      <span className={`font-mono text-[10px] ${active === s.id ? "text-crimson" : "text-ink/40"}`}>{s.n}</span>
                      {s.t}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="border border-line bg-navy text-white px-4 py-3.5">
              <p className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/60">
                <IcLock className="w-3.5 h-3.5 text-flagred" /> Classification
              </p>
              <p className="mt-1 font-display text-sm font-bold">DIFFUSION RESTREINTE</p>
              <p className="mt-1 text-[12px] text-white/65 leading-snug">
                Ne pas diffuser hors des services de la chancellerie et des juridictions pilotes.
              </p>
            </div>
          </div>
        </aside>

        {/* --------------------------- document --------------------------- */}
        <div ref={docRef} className="space-y-6">
          {/* page de garde */}
          <header className="rv is-in relative overflow-hidden bg-navy text-white">
            <div className="trico absolute inset-x-0 top-0 h-[5px]" />
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(45deg, transparent 0 22px, rgba(255,255,255,0.25) 22px 23px)",
              }}
            />
            <div className="relative px-6 py-8 sm:px-10 sm:py-10 lg:flex lg:items-end lg:justify-between lg:gap-10">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone="crimson">Cahier des charges</Chip>
                  <span className="font-mono text-[11px] text-white/60">Réf. PJC-CDC-2026-01 · Version 1.0</span>
                </div>
                <h1 className="mt-4 font-display text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-6xl">
                  Pointage
                  <br />
                  <span className="text-transparent" style={{ WebkitTextStroke: "1.5px rgba(255,255,255,0.92)" }}>
                    judiciaire
                  </span>{" "}
                  contrôlé
                </h1>
                <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/75">
                  Dématérialisation du pointage des personnes placées sous <strong className="text-white">contrôle judiciaire</strong> :
                  vérification d'identité par code <strong className="text-white">OTP envoyé par SMS / e-mail</strong>,{" "}
                  <strong className="text-white">signature électronique</strong> recueillie en présence d'un agent,{" "}
                  <strong className="text-white">horodatage qualifié eIDAS</strong> et consultation en temps réel par le{" "}
                  <strong className="text-white">greffe</strong>.
                </p>
                <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 border-t border-white/15 pt-5">
                  {[
                    ["Émis le", "12 février 2026"],
                    ["Maîtrise d'ouvrage", "Services judiciaires — bureau de l'exécution"],
                    ["Statut", "En relecture v1.0"],
                    ["Annexes", "4 (DPIA, maquettes, API, exploitation)"],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">{k}</dt>
                      <dd className="mt-1 text-[12.5px] font-medium leading-snug text-white/90">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="mt-8 hidden lg:mt-0 lg:block lg:shrink-0">
                <div className="anim-stamp flex flex-col items-center justify-center border-[3px] border-flagred/80 px-7 py-6 text-flagred">
                  <IcScale className="w-12 h-12" />
                  <p className="mt-2 text-center font-display text-[13px] font-black uppercase leading-tight">
                    Projet PJC
                    <br />
                    art. 138 · 142-7 CPP
                  </p>
                </div>
              </div>
            </div>
          </header>

          {/* versions */}
          <div className="rv grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <div className="border border-line bg-white">
              <p className="border-b border-line px-5 py-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">
                Historique des versions
              </p>
              <table className="w-full">
                <thead>
                  <tr className="bg-paper/80">
                    <th className={TH.replace("text-white", "text-ink/60")}>Version</th>
                    <th className={TH.replace("text-white", "text-ink/60")}>Date</th>
                    <th className={TH.replace("text-white", "text-ink/60")}>Objet</th>
                  </tr>
                </thead>
                <tbody className="[&_td]:border-t [&_td]:border-line">
                  <tr><td className={`${TD} font-mono font-semibold`}>0.1</td><td className={TD}>04/11/2025</td><td className={TD}>Première rédaction — expression du besoin greffe</td></tr>
                  <tr><td className={`${TD} font-mono font-semibold`}>0.9</td><td className={TD}>18/12/2025</td><td className={TD}>Consolidation après audition police nationale, gendarmerie et DPO</td></tr>
                  <tr><td className={`${TD} font-mono font-semibold text-crimson`}>1.0</td><td className={TD}>12/02/2026</td><td className={TD}>Version soumise à validation — comité de pilotage</td></tr>
                </tbody>
              </table>
            </div>
            <div className="border border-line bg-white px-5 py-4">
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Chiffres clés cibles</p>
              <ul className="mt-3 space-y-2.5">
                {[
                  ["< 2 min", "durée unitaire d'un pointage"],
                  ["< 10 s", "réception du code OTP"],
                  ["99,5 %", "disponibilité en heures ouvrées"],
                  ["24 h", "délai max. de signalement d'un manquement"],
                ].map(([v, l]) => (
                  <li key={l} className="flex items-baseline gap-3 border-b border-dashed border-line pb-2 last:border-0">
                    <span className="font-display text-lg font-black text-crimson tabular-nums">{v}</span>
                    <span className="text-[12.5px] text-ink/70">{l}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 01 */}
          <Sec id="s01" n="01" title="Contexte & objectifs">
            <p className="text-sm leading-relaxed text-ink/85">
              Le <strong>contrôle judiciaire</strong> (articles 138 et suivants du Code de procédure pénale) soumet la personne mise en
              cause à des obligations, parmi lesquelles l'<strong>obligation de pointage</strong> périodique auprès d'un commissariat ou
              d'une brigade de gendarmerie. On estime à près de <strong>95 000</strong> le nombre de mesures actives chaque année. Le
              dispositif actuel, intégralement papier, présente trois faiblesses majeures : la valeur probante limitée des registres
              manuscrits, la charge de ressaisie pour les forces de sécurité intérieure, et l'absence de visibilité temps réel du greffe,
              qui découvre les manquements avec plusieurs jours de retard.
            </p>
            <div className="grid gap-px border border-line bg-line sm:grid-cols-3">
              {[
                ["01", "Sécuriser", "Chaque pointage est scellé : code OTP sur le contact personnel de l'intéressé, signature manuscrite numérisée, horodatage qualifié et empreinte SHA-256 opposables."],
                ["02", "Simplifier", "Un parcours agent en 8 étapes et moins de deux minutes, sans ressaisie : le pointage alimente directement le dossier suivi par le greffe."],
                ["03", "Alerter", "Le greffe visualise en temps réel les pointages et les absences ; tout manquement est signalé au juge dans les 24 heures."],
              ].map(([n, t, d]) => (
                <div key={n} className="group bg-white p-5 transition-colors hover:bg-royal/[0.04]">
                  <p className="font-mono text-[11px] font-bold text-crimson">{n}</p>
                  <p className="mt-1.5 font-display text-lg font-extrabold uppercase text-navy">{t}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink/70">{d}</p>
                </div>
              ))}
            </div>
          </Sec>

          {/* 02 */}
          <Sec id="s02" n="02" title="Périmètre & définitions">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="border border-ok/30 bg-ok/5 p-4">
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-ok">Dans le périmètre</p>
                <ul className="mt-2.5 space-y-2">
                  <Bullet>Pointage des personnes sous contrôle judiciaire en commissariat et brigade</Bullet>
                  <Bullet>Portail greffe : consultation, recherche, alertes, exports</Bullet>
                  <Bullet>Espace personnel du supervisé : calendrier, historique, justificatifs</Bullet>
                  <Bullet>Notifications SMS / e-mail (OTP, rappels, accusés)</Bullet>
                </ul>
              </div>
              <div className="border border-line bg-paper/60 p-4">
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink/55">Hors périmètre</p>
                <ul className="mt-2.5 space-y-2">
                  <Bullet>Surveillance électronique (bracelet — ressort de la DDSE)</Bullet>
                  <Bullet>Convocations du parquet et audiences</Bullet>
                  <Bullet>Gestion des mesures de sûreté post-sentencielles</Bullet>
                </ul>
              </div>
            </div>
            <dl className="grid gap-px border border-line bg-line sm:grid-cols-2">
              {[
                ["Pointage", "Acte par lequel la personne contrôlée atteste de sa présence au lieu désigné, à la fréquence fixée par le juge."],
                ["PPSMJ", "Personne placée sous main de justice — ici, sous contrôle judiciaire."],
                ["OTP", "Mot de passe à usage unique (6 chiffres), envoyé par SMS ou e-mail, valable 5 minutes, 3 essais."],
                ["Horodatage qualifié", "Service conforme à l'art. 41 du règlement eIDAS n° 910/2014, liant date et heure certaines aux données."],
                ["Manquement", "Absence de pointage au-delà du délai fixé ; fait l'objet d'un signalement au JLD et au parquet."],
                ["Seau / scellement", "Empreinte cryptographique SHA-256 du pointage, ancrée dans le journal d'audit infalsifiable."],
              ].map(([t, d]) => (
                <div key={t} className="bg-white p-4">
                  <dt className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-royal">{t}</dt>
                  <dd className="mt-1.5 text-[13px] leading-relaxed text-ink/75">{d}</dd>
                </div>
              ))}
            </dl>
          </Sec>

          {/* 03 */}
          <Sec id="s03" n="03" title="Acteurs, profils & habilitations">
            <div className="overflow-x-auto border border-line">
              <table className="w-full">
                <thead>
                  <tr className="bg-navy">
                    <th className={TH}>Acteur</th>
                    <th className={TH}>Missions</th>
                    <th className={TH}>Accès</th>
                    <th className={TH}>Authentification</th>
                  </tr>
                </thead>
                <tbody className="[&_td]:border-t [&_td]:border-line">
                  {[
                    ["Personne contrôlée", "Se présente au pointage, confirme le code reçu, signe", "Espace supervisé (lecture de son historique)", "Présentation physique + OTP sur contact personnel"],
                    ["Officier de police / gendarme", "Vérifie l'identité, envoie l'OTP, fait signer, délivre le récépissé", "Terminal de pointage (service connecté)", "Compte agent — SSO du réseau intranet, badge service"],
                    ["Greffe du JLD", "Suit les mesures, traite les manquements, exporte, archive", "Portail greffe — lecture complète de la juridiction", "Compte nominatif + double facteur"],
                    ["Juge (JLD) / parquet", "Consulte l'historique de ses dossiers, reçoit les signalements", "Lecture seule sur ses dossiers", "SSO magistrat"],
                    ["Administrateur", "Gère comptes, sites, habilitations ; consulte le journal d'audit", "Back-office technique", "Authentification forte RGS**"],
                  ].map((r) => (
                    <tr key={r[0]} className="transition-colors hover:bg-royal/5 [&:hover_td:first-child]:font-semibold">
                      <td className={`${TD} font-medium text-navy`}>{r[0]}</td>
                      <td className={TD}>{r[1]}</td>
                      <td className={TD}>{r[2]}</td>
                      <td className={TD}>{r[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <p className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Matrice simplifiée des droits</p>
              <div className="overflow-x-auto border border-line">
                <table className="w-full text-center">
                  <thead>
                    <tr className="bg-paper/80">
                      <th className={`${TH.replace("text-white", "text-ink/60")} text-left`}>Fonction</th>
                      {["Agent", "Greffe", "Supervisé", "Juge"].map((h) => <th key={h} className={TH.replace("text-white", "text-ink/60")}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="font-mono text-sm [&_td]:border-t [&_td]:border-line">
                    {[
                      ["Enregistrer un pointage", "✓", "—", "—", "—"],
                      ["Consulter son historique", "—", "—", "✓", "—"],
                      ["Consulter la juridiction", "—", "✓", "—", "✓"],
                      ["Signaler un manquement", "—", "✓", "—", "✓"],
                      ["Exporter / imprimer", "✓ (récépissé)", "✓", "✓ (ses justificatifs)", "—"],
                    ].map((r) => (
                      <tr key={r[0]} className="transition-colors hover:bg-royal/5">
                        <td className={`${TD} font-body text-left`}>{r[0]}</td>
                        {r.slice(1).map((c, i) => (
                          <td key={i} className={`${TD} ${c === "✓" ? "font-bold text-ok" : "text-ink/35"}`}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Sec>

          {/* 04 */}
          <Sec id="s04" n="04" title="Exigences fonctionnelles">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink/60">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink/55">Lecture des priorités :</span>
              <Prio p="P0" /><Prio p="P1" /><Prio p="P2" />
            </div>
            <div className="space-y-6">
              <div>
                <h3 className="mb-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-navy">4.1 — Terminal de pointage (police / gendarmerie)</h3>
                <ReqTable
                  rows={[
                    ["EX-TER-01", <>Recherche du supervisé par <strong>nom</strong>, <strong>date de naissance</strong> ou <strong>n° de dossier</strong>, avec liste de résultats immédiate.</>, "P0"],
                    ["EX-TER-02", <>Affichage des <strong>obligations en vigueur</strong>, de la cadence de pointage et du statut de la mesure avant tout envoi de code.</>, "P0"],
                    ["EX-TER-03", <>Envoi d'un <strong>OTP par SMS ou e-mail</strong> au contact personnel figurant au dossier ; canal au choix de l'intéressé.</>, "P0"],
                    ["EX-TER-04", <>Saisie du code : <strong>3 essais</strong>, validité <strong>5 minutes</strong>, renvoi possible après expiration ou échec.</>, "P0"],
                    ["EX-TER-05", <>Recueil de la <strong>signature manuscrite</strong> sur surface tactile, avec effacement et reprise avant validation.</>, "P0"],
                    ["EX-TER-06", <>Délivrance d'un <strong>récépissé horodaté</strong> (référence, agent, lieu, empreinte, signature) — imprimable.</>, "P0"],
                    ["EX-TER-07", <><strong>Mode dégradé</strong> : en cas de perte réseau, le pointage est capté localement puis scellé à la resynchronisation.</>, "P1"],
                    ["EX-TER-08", <>Lors de la <strong>première visite</strong> : l'agent <strong>téléverse les documents</strong> du contrôle judiciaire (ordonnance, pièces) dans l'espace documentaire de la personne, et fait <strong>vérifier son e-mail et son téléphone</strong> par codes OTP avant tout pointage.</>, "P0"],
                    ["EX-TER-09", <>Recueil d'une <strong>première signature numérique</strong> (nom en toutes lettres + consentement scellé) ; en cas d'échec, <strong>repli sur la signature manuscrite</strong> EX-TER-05, le motif étant inscrit à l'audit.</>, "P0"],
                  ]}
                />
              </div>
              <div>
                <h3 className="mb-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-navy">4.2 — Portail greffe</h3>
                <ReqTable
                  rows={[
                    ["EX-GRE-01", <>Tableau de bord : <strong>pointages du jour</strong>, personnes attendues, <strong>manquements</strong> à traiter, activité sur 14 jours.</>, "P0"],
                    ["EX-GRE-02", <>Recherche multi-critères : nom, n° de dossier, <strong>juge rapporteur</strong>, période, canal de vérification.</>, "P0"],
                    ["EX-GRE-03", <>Détail complet de chaque pointage : <strong>signature, horodatage, empreinte, agent, lieu</strong> — vérifiables.</>, "P0"],
                    ["EX-GRE-04", <><strong>Signalement automatique</strong> du manquement au JLD et au parquet sous 24 h, avec accusé de prise en charge.</>, "P1"],
                    ["EX-GRE-05", <>Exports <strong>CSV / PDF</strong> tracés dans le journal d'audit (qui, quoi, quand).</>, "P1"],
                  ]}
                />
              </div>
              <div>
                <h3 className="mb-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-navy">4.3 — Espace supervisé & administration</h3>
                <ReqTable
                  rows={[
                    ["EX-PPS-01", <>Calendrier personnel des <strong>prochains pointages</strong> et historique complet, consultable à tout moment.</>, "P1"],
                    ["EX-PPS-02", <>Rappel automatique <strong>J-1</strong> (SMS ou e-mail selon préférence) avant chaque échéance.</>, "P1"],
                    ["EX-PPS-03", <>Téléchargement du <strong>justificatif de pointage</strong> signé et horodaté.</>, "P2"],
                    ["EX-ADM-01", <>Gestion des <strong>agents, sites et habilitations</strong>, avec revue trimestrielle des comptes.</>, "P1"],
                    ["EX-ADM-02", <>Journal d'<strong>audit infalsifiable</strong> de chaque action sensible (consultation, export, modification).</>, "P0"],
                    ["EX-ADM-03", <>Indicateurs d'activité par juridiction (volumétrie, délais, taux de manquement).</>, "P2"],
                  ]}
                />
              </div>
            </div>
          </Sec>

          {/* 05 */}
          <Sec id="s05" n="05" title="Parcours type d'un pointage">
            <Callout title="Première visite — enrôlement préalable (EX-TER-08 · EX-TER-09)" tone="royal">
              Avant son tout premier pointage, la personne passe par une phase d'<strong>enrôlement</strong> : l'agent téléverse les
              documents du contrôle judiciaire (ordonnance, pièces d'identité) dans son espace documentaire, fait{" "}
              <strong>vérifier son téléphone et son e-mail</strong> par codes OTP, puis recueille une <strong>première signature
              numérique</strong> (nom en toutes lettres + consentement). Si la signature numérique échoue, on bascule sur la{" "}
              <strong>signature manuscrite</strong> (EX-TER-05). Ce n'est qu'une fois cet enrôlement validé que le parcours ci-dessous
              devient accessible.
            </Callout>
            <ol className="relative space-y-0 border-l-2 border-line pl-0 ml-2.5">
              {[
                ["Présentation", "La personne contrôlée se présente au commissariat ou à la brigade désignée, munie d'une pièce d'identité."],
                ["Identification", "L'agent recherche le dossier et vérifie l'identité (titre présenté / identité déclarée croisée avec la fiche)."],
                ["Contrôle des obligations", "Cadence, jour et tranches horaires sont affichés ; le statut de la mesure est vérifié avant d'aller plus loin."],
                ["Envoi de l'OTP", "Un code à 6 chiffres est envoyé par SMS ou e-mail au contact du dossier — l'agent ne le voit jamais."],
                ["Confirmation", "La personne communique le code reçu ; 3 essais, validité 5 minutes."],
                ["Signature", "La personne signe sur la surface tactile du terminal ; la signature est numérisée et associée au pointage."],
                ["Scellement", "Horodatage qualifié + empreinte SHA-256 inscrits au journal d'audit infalsifiable."],
                ["Récépissé", "Récépissé imprimé remis à la personne ; le pointage apparaît instantanément au greffe."],
              ].map(([t, d], i) => (
                <li key={t} className="group relative pb-5 pl-8 last:pb-0">
                  <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center border-2 border-navy bg-white font-mono text-[10.5px] font-bold text-navy transition-colors group-hover:border-crimson group-hover:bg-crimson group-hover:text-white">
                    {i + 1}
                  </span>
                  <p className="font-display text-[15px] font-extrabold uppercase tracking-wide text-navy">{t}</p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-ink/75">{d}</p>
                </li>
              ))}
            </ol>
          </Sec>

          {/* 06 */}
          <Sec id="s06" n="06" title="Exigences techniques">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="border border-line bg-paper/50 p-4">
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal">Architecture cible</p>
                <ul className="mt-3 space-y-2">
                  <Bullet>Application web responsive — postes de service et kiosques tactiles</Bullet>
                  <Bullet>API REST/JSON versionnée, interfaçable avec le SI du greffe</Bullet>
                  <Bullet>Hébergement qualifié <strong>SecNumCloud</strong>, données sur le territoire national</Bullet>
                  <Bullet>SSO agents (réseau intranet) et authentification forte pour le greffe</Bullet>
                  <Bullet>Passerelle SMS/e-mail avec bascule automatique entre canaux</Bullet>
                  <Bullet>Autorité d'horodatage qualifiée (TSA) conforme eIDAS</Bullet>
                  <Bullet>Sauvegardes chiffrées quotidiennes, plan de reprise ≤ 4 h</Bullet>
                </ul>
              </div>
              <div className="border border-line bg-paper/50 p-4">
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal">Engagements de service</p>
                <ul className="mt-3 space-y-2">
                  <Bullet>Disponibilité <strong>99,5 %</strong> en heures ouvrées (lun–sam, 8h–20h)</Bullet>
                  <Bullet>Pointage unitaire complet en <strong>moins de 2 minutes</strong></Bullet>
                  <Bullet>Réception OTP en <strong>moins de 10 secondes</strong> (99 % des cas)</Bullet>
                  <Bullet><strong>500 sessions</strong> simultanées par ressort de cour d'appel</Bullet>
                  <Bullet>Temps de réponse applicatif <strong>&lt; 400 ms</strong> (percentile 95)</Bullet>
                  <Bullet>Compatibilité avec des terminaux anciens (2 Go RAM, 10 ans d'âge)</Bullet>
                </ul>
              </div>
            </div>
            <Callout title="Interopérabilité" tone="royal">
              Le portail greffe doit pouvoir consommer l'API des services judiciaires pour pré-alimenter les mesures (ordonnances de
              contrôle judiciaire, mainlevées, modifications d'obligations) et éviter toute double saisie. Les données échangées sont
              limitées au strict nécessaire (minimisation).
            </Callout>
          </Sec>

          {/* 07 */}
          <Sec id="s07" n="07" title="Sécurité, RGPD & conformité">
            <Callout title="Cadre réglementaire">
              RGPD — base légale : mission d'intérêt public / obligation légale (art. 6-1-c et e) ; données pénales encadrées par la
              directive « Police-Justice » transposée. Authentification au niveau <strong>RGS**</strong>, horodatage{" "}
              <strong>qualifié eIDAS</strong> (règlement n° 910/2014). Une <strong>analyse d'impact (AIPD)</strong> est requise avant
              toute mise en production, avec saisine du DPO et publication au registre CNIL.
            </Callout>
            <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
              <Bullet>Chiffrement <strong>TLS 1.3</strong> en transit, <strong>AES-256</strong> au repos</Bullet>
              <Bullet>Signature conservée en <strong>image</strong> — aucune biométrie comportementale (art. 9 RGPD écarté)</Bullet>
              <Bullet>Séparation stricte données d'identité / données de procédure</Bullet>
              <Bullet>Cloisonnement par juridiction — accès « besoin d'en connaître »</Bullet>
              <Bullet>Journal d'audit nominatif de toute consultation de dossier</Bullet>
              <Bullet>OTP à usage unique, jamais journalisé au-delà de 24 h</Bullet>
              <Bullet>Purge automatique à l'issue des durées de conservation</Bullet>
              <Bullet>Tests d'intrusion annuels + programme de divulgation responsable</Bullet>
            </ul>
            <div>
              <p className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Durées de conservation</p>
              <div className="overflow-x-auto border border-line">
                <table className="w-full">
                  <thead>
                    <tr className="bg-navy"><th className={TH}>Catégorie de données</th><th className={TH}>Durée</th><th className={TH}>Sort à l'échéance</th></tr>
                  </thead>
                  <tbody className="[&_td]:border-t [&_td]:border-line">
                    <tr><td className={TD}>Identité + pointages + signatures</td><td className={`${TD} font-mono font-semibold`}>2 ans après la fin de la mesure</td><td className={TD}>Purge automatique tracée</td></tr>
                    <tr><td className={TD}>Journal d'audit</td><td className={`${TD} font-mono font-semibold`}>5 ans</td><td className={TD}>Archivage intermédiaire</td></tr>
                    <tr><td className={TD}>Codes OTP</td><td className={`${TD} font-mono font-semibold`}>24 h</td><td className={TD}>Destruction immédiate</td></tr>
                    <tr><td className={TD}>Notifications envoyées</td><td className={`${TD} font-mono font-semibold`}>6 mois</td><td className={TD}>Purge automatique</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </Sec>

          {/* 08 */}
          <Sec id="s08" n="08" title="Performance & accessibilité">
            <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
              <Bullet>Conformité <strong>RGAA 4.1 — niveau AA</strong> (audit avant la V1)</Bullet>
              <Bullet>Parcours 100 % clavier, navigation au lecteur d'écran testée</Bullet>
              <Bullet>Contrastes ≥ 4,5:1, tailles de texte ajustables</Bullet>
              <Bullet>Interface utilisable avec des gants de service (cibles tactiles ≥ 44 px)</Bullet>
              <Bullet>Messages d'erreur explicites, jamais techniques pour l'agent</Bullet>
              <Bullet>Double canal de notification (SMS <em>et</em> e-mail) pour couvrir les zones blanches</Bullet>
            </ul>
          </Sec>

          {/* 09 */}
          <Sec id="s09" n="09" title="Calendrier & jalons">
            <div className="border border-line bg-white p-5">
              <div className="relative">
                <div className="mb-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-ink/45">
                  {["T3 2026", "T4 2026", "T1 2027", "T2 2027", "T3 2027"].map((t) => <span key={t}>{t}</span>)}
                </div>
                {[
                  ["Phase 1 — MVP", "6 sites pilotes du ressort de Bordeaux", 0, 22, "bg-navy"],
                  ["Phase 2 — V1", "Ressort étendu à 3 départements + raccordement greffe", 20, 40, "bg-royal"],
                  ["Phase 3 — Généralisation", "Déploiement national + espace supervisé", 58, 42, "bg-crimson"],
                ].map(([t, d, left, width, color], i) => (
                  <div key={t as string} className="mb-4 last:mb-0">
                    <div className="mb-1 flex items-baseline justify-between">
                      <p className="font-display text-[13px] font-extrabold uppercase tracking-wide text-navy">{t}</p>
                      <p className="text-[11.5px] text-ink/55">{d}</p>
                    </div>
                    <div className="relative h-7 w-full bg-paper border border-line">
                      {[20, 40, 60, 80].map((g) => (
                        <span key={g} className="absolute inset-y-0 border-l border-dashed border-line" style={{ left: `${g}%` }} />
                      ))}
                      <div
                        className={`anim-bar absolute inset-y-0 flex items-center ${color}`}
                        style={{ left: `${left}%`, width: `${width}%`, animationDelay: `${i * 0.15}s` }}
                      >
                        <span className="px-2 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white/90 truncate">
                          {["Juil → Oct 26", "Nov 26 → Fév 27", "Mar → Sep 27"][i]}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-px border border-line bg-line sm:grid-cols-3">
              {[
                ["M1", "Juin 2026", "Sélection des 6 sites pilotes et formation des agents référents"],
                ["M2", "Octobre 2026", "Premier pointage en production sur le ressort pilote"],
                ["M3", "Septembre 2027", "Généralisation nationale et ouverture de l'espace supervisé"],
              ].map(([m, d, t]) => (
                <div key={m} className="bg-white p-4 transition-colors hover:bg-crimson/[0.04]">
                  <p className="font-display text-2xl font-black text-crimson">{m}</p>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-ink/50">{d}</p>
                  <p className="mt-1.5 text-[13px] leading-snug text-ink/75">{t}</p>
                </div>
              ))}
            </div>
          </Sec>

          {/* 10 */}
          <Sec id="s10" n="10" title="Analyse des risques">
            <div className="overflow-x-auto border border-line">
              <table className="w-full">
                <thead>
                  <tr className="bg-navy">
                    <th className={TH}>Risque identifié</th>
                    <th className={TH}>Prob.</th>
                    <th className={TH}>Impact</th>
                    <th className={TH}>Mesures de maîtrise</th>
                  </tr>
                </thead>
                <tbody className="[&_td]:border-t [&_td]:border-line">
                  {[
                    ["Usurpation d'identité lors du pointage", "F", "C", ["OTP sur contact personnel + contrôle du titre d'identité", "Scellement horodaté opposable, photo du dossier affichée à l'agent"]],
                    ["Zone blanche : OTP SMS non reçu", "M", "M", ["Bascule e-mail automatique (EX-TER-03)", "Procédure dégradée encadrée avec double visa de l'agent"]],
                    ["Indisponibilité de la plateforme", "F", "H", ["Mode dégradé local EX-TER-07, scellement différé", "Engagement de reprise ≤ 4 h, astreinte 7 j/7"]],
                    ["Fuite de données de personnes mises en cause", "F", "C", ["Hébergement SecNumCloud, chiffrement AES-256, moindre privilège", "AIPD préalable, notification CNIL 72 h"]],
                    ["Rejet du dispositif par les agents", "M", "M", ["Tests ergonomiques en service, cibles tactiles ≥ 44 px", "Formation et kit de déploiement, ambassadeurs par site"]],
                  ].map(([r, pr, im, m]) => (
                    <tr key={r as string} className="transition-colors hover:bg-royal/5">
                      <td className={`${TD} font-medium text-navy`}>{r}</td>
                      <td className={TD}><Chip tone={pr === "M" ? "warn" : "ink"}>{pr === "M" ? "Moyenne" : "Faible"}</Chip></td>
                      <td className={TD}><Chip tone={im === "C" ? "danger" : im === "H" ? "crimson" : "warn"}>{im === "C" ? "Critique" : im === "H" ? "Haut" : "Moyen"}</Chip></td>
                      <td className={TD}>
                        <ul className="space-y-1">
                          {(m as string[]).map((x) => <li key={x} className="flex gap-2"><IcCheck className="mt-0.5 w-3.5 h-3.5 shrink-0 text-ok" />{x}</li>)}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Sec>

          {/* 11 */}
          <Sec id="s11" n="11" title="Livrables & recette">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="border border-line p-4">
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal">Livrables attendus</p>
                <ul className="mt-3 space-y-2">
                  {[
                    "Spécifications fonctionnelles et techniques détaillées",
                    "Application web : terminal agent, portail greffe, espace supervisé",
                    "API documentée (OpenAPI) + jeux d'essai",
                    "Dossier d'AIPD et registre des traitements",
                    "Rapport d'audit de sécurité et tests d'intrusion",
                    "Kit de formation agents / greffes + guides utilisateurs",
                    "Dossier d'exploitation et plan de réversibilité",
                  ].map((l) => (
                    <li key={l} className="flex gap-2.5 text-[13.5px] text-ink/85">
                      <IcCheck className="mt-0.5 w-4 h-4 shrink-0 text-ok" />{l}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border border-line p-4">
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal">Critères de recette (VABF / VSR)</p>
                <ol className="mt-3 space-y-2.5">
                  {[
                    "Aucune anomalie bloquante ou majeure ouverte",
                    "Pointage complet < 2 min mesuré sur 95 % des cas en pilote",
                    "OTP reçu < 10 s dans 99 % des envois",
                    "Intégrité du scellement vérifiable sur 100 % de l'échantillon audité",
                    "Audit RGAA ≥ 95 % de conformité AA",
                    "Journal d'audit complet et infalsifiable démontré",
                  ].map((c, i) => (
                    <li key={c} className="flex gap-3 text-[13.5px] text-ink/85">
                      <span className="font-mono text-[11px] font-bold text-crimson mt-0.5">C{i + 1}</span>{c}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="grid gap-px border border-line bg-line sm:grid-cols-3">
              {["La maîtrise d'ouvrage", "Le titulaire du marché", "Le délégué à la protection des données"].map((r) => (
                <div key={r} className="bg-white p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink/50">{r}</p>
                  <div className="mt-10 border-b-2 border-dotted border-ink/40" />
                  <p className="mt-1.5 text-[11px] font-mono text-ink/45">Signature & cachet — date</p>
                </div>
              ))}
            </div>
            <p className="border-t-2 border-navy pt-4 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-ink/50">
              Fin du document — PJC-CDC-2026-01 · v1.0 · 11 sections · Diffusion restreinte
            </p>
          </Sec>
        </div>
      </div>
    </div>
  );
}
