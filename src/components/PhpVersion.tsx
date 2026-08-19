import { useMemo, useState } from "react";
import JSZip from "jszip";
import { PHP_FILES, type PhpFile } from "../PhpBundle";
import { Chip, IcCheck, IcDatabase, IcDownload, IcFile, IcLink, IcLock, IcScale } from "./ui";

type Notify = (msg: string, tone?: "ok" | "err" | "info") => void;

const STEPS = [
  {
    n: "01",
    t: "Récupérer le pack",
    d: "Téléchargez pjc-demo-php.zip ci-contre, décompressez-le. 13 fichiers, zéro dépendance externe (PHP 8 + MySQL suffisent).",
    code: "pjc/\n├── install.php   ← l'installateur\n├── pointage.php · greffe.php · espace.php · admin.php\n├── api.php · index.php\n├── includes/ · assets/ · Dockerfile",
  },
  {
    n: "02",
    t: "Servir & installer",
    d: "XAMPP/WAMP : copiez le dossier dans htdocs/, ouvrez install.php, cliquez « Installer ». Docker : la base MySQL et le schéma suivent automatiquement.",
    code: "# XAMPP → http://localhost/pjc/install.php\n# Docker\ndocker compose up -d --build\n# → http://localhost:8080/install.php",
  },
  {
    n: "03",
    t: "Démontrer les 4 profils",
    d: "Mot de passe commun pjc2026. L'OTP SMS/e-mail est simulé (code affiché dans un encart passerelle) ; le scellement, l'audit chaîné et les exports sont réels.",
    code: "agent    → terminal de pointage\ngreffe   → consultation & signalements\nsupervisé→ calendrier & attestations\nadmin    → audit + habilitations",
  },
];

const MATRIX: [string, string, string][] = [
  ["EX-TER-01 → 06", "pointage.php + api.php", "Recherche, obligations, OTP (3 essais / 5 min), signature canvas, scellement SHA-256, récépissé imprimable"],
  ["EX-TER-07", "pointage.php + api.php", "Commutateur « Réseau service », captures « À sceller » en file, bouton Resynchroniser & sceller"],
  ["EX-GRE-01 → 03", "greffe.php", "Statistiques, graphe 14 jours, filtres (juge, période, canal), détail signature + empreinte copiable"],
  ["EX-GRE-04", "greffe.php + audit", "Signalements JLD/parquet : En attente → Transmis → Accusé de prise en charge JLD"],
  ["EX-GRE-05", "greffe.php", "Export CSV (BOM, « ; ») et impression PDF — tous deux journalisés"],
  ["EX-PPS-01 → 03", "espace.php", "Compte à rebours, calendrier mensuel des échéances, rappel J-1 persistant, attestation horodatée"],
  ["EX-ADM-01", "admin.php", "Comptes agents (suspension/réactivation + revue), sites par ressort, matrice d'habilitations"],
  ["EX-ADM-02", "bootstrap.php + admin.php", "Chaîne SHA-256 vérifiable (Vérifier l'intégrité), export JSON, 1 événement par action sensible"],
  ["EX-ADM-03", "admin.php", "Indicateurs globaux et activité par ressort de juridiction"],
];

export default function PhpVersion({ notify }: { notify: Notify }) {
  const [selected, setSelected] = useState<PhpFile>(PHP_FILES[0]);
  const [copied, setCopied] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  const lines = useMemo(() => selected.content.split("\n").length, [selected]);
  const totalLines = useMemo(() => PHP_FILES.reduce((a, f) => a + f.content.split("\n").length, 0), []);
  const groups = useMemo(() => {
    const g = new Map<string, PhpFile[]>();
    PHP_FILES.forEach((f) => {
      if (!g.has(f.group)) g.set(f.group, []);
      g.get(f.group)!.push(f);
    });
    return g;
  }, []);

  const copy = async (f: PhpFile) => {
    try {
      await navigator.clipboard.writeText(f.content);
      setCopied(f.path);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      notify("Copie impossible dans ce navigateur", "err");
    }
  };

  const downloadFile = (f: PhpFile) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([f.content], { type: "text/plain;charset=utf-8" }));
    a.download = f.path.split("/").pop() ?? f.path;
    a.click();
    URL.revokeObjectURL(a.href);
    notify(`${f.path} téléchargé`, "ok");
  };

  const downloadZip = async () => {
    setZipping(true);
    try {
      const zip = new JSZip();
      const root = zip.folder("pjc-demo-php");
      PHP_FILES.forEach((f) => root?.file(f.path, f.content));
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "pjc-demo-php.zip";
      a.click();
      URL.revokeObjectURL(a.href);
      notify("Pack PHP/MySQL téléchargé — ouvrez lisez-moi.txt", "ok");
    } catch {
      notify("Génération du zip impossible", "err");
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* ------------------------- bannière ------------------------- */}
      <div className="rv is-in relative overflow-hidden bg-navy text-white">
        <div className="trico absolute inset-x-0 top-0 h-[5px]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.13]"
          style={{ backgroundImage: "repeating-linear-gradient(-45deg, transparent 0 24px, rgba(255,255,255,0.28) 24px 25px)" }}
        />
        <div className="relative flex flex-col gap-8 px-6 py-9 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="crimson"><IcDatabase className="h-3 w-3" /> Pack de déploiement</Chip>
              <span className="font-mono text-[11px] text-white/60">PHP 8 · MySQL · HTML/CSS — v1.0 · {totalLines} lignes · 13 fichiers</span>
            </div>
            <h1 className="mt-4 font-display text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl">
              Version exploitable<br />
              <span className="text-transparent" style={{ WebkitTextStroke: "1.5px rgba(255,255,255,0.92)" }}>PHP / MySQL</span>
            </h1>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-white/75">
              La même application, en pur <strong className="text-white">PHP procédural + PDO</strong>, auto-installable :{" "}
              <strong className="text-white">install.php</strong> crée la base, le schéma (8 tables), les données de démonstration et la
              configuration. Compatible XAMPP, WAMP ou <strong className="text-white">Docker</strong> — aucun framework requis.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/55">
              <span className="flex items-center gap-2"><IcLock className="h-3.5 w-3.5 text-flagred" /> Audit chaîné SHA-256 réel</span>
              <span className="flex items-center gap-2"><IcScale className="h-3.5 w-3.5 text-flagred" /> 4 profils · mot de passe pjc2026</span>
              <span className="flex items-center gap-2"><IcLink className="h-3.5 w-3.5 text-flagred" /> Mêmes exigences EX-TER/GRE/PPS/ADM</span>
            </div>
          </div>
          <div className="shrink-0">
            <button
              onClick={downloadZip}
              disabled={zipping}
              className="group flex flex-col items-center gap-1 border-2 border-flagred bg-flagred px-10 py-6 transition-all hover:bg-danger hover:border-danger active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              <span className="flex items-center gap-3 font-display text-lg font-black uppercase tracking-wide">
                <IcDownload className="h-6 w-6 transition-transform group-hover:translate-y-0.5" />
                {zipping ? "Génération…" : "Télécharger le .zip"}
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/80">pjc-demo-php.zip — prêt à installer</span>
            </button>
            <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
              puis http://localhost/pjc/install.php
            </p>
          </div>
        </div>
      </div>

      {/* ---------------------- installation en 3 gestes ---------------------- */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.n} className={`rv is-in border border-line bg-white transition-transform hover:-translate-y-1`} style={{ animationDelay: `${i * 80}ms` }}>
            <div className="border-b-2 border-navy px-5 py-3.5">
              <span className="font-mono text-[11px] font-bold text-crimson">{s.n}</span>
              <h3 className="font-display text-[15px] font-extrabold uppercase text-navy">{s.t}</h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-[13px] leading-relaxed text-ink/75">{s.d}</p>
              <pre className="mt-3 overflow-x-auto border border-line bg-navy px-3.5 py-3 font-mono text-[11px] leading-relaxed text-white/85">{s.code}</pre>
            </div>
          </div>
        ))}
      </div>

      {/* ------------------------- explorateur de code ------------------------ */}
      <div className="mt-8 rv is-in border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-navy px-5 py-3.5">
          <h2 className="flex items-center gap-2.5 font-display text-lg font-extrabold uppercase text-navy">
            <IcFile className="h-4.5 w-4.5 text-crimson" /> Contenu du pack — code source complet
          </h2>
          <span className="font-mono text-[11px] text-ink/50">13 fichiers · aucune dépendance · PDO préparé partout</span>
        </div>
        <div className="grid lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="max-h-[560px] overflow-y-auto border-b border-line lg:border-b-0 lg:border-r">
            {[...groups.entries()].map(([g, files]) => (
              <div key={g}>
                <p className="sticky top-0 z-10 border-b border-line bg-paper px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">
                  {g}
                </p>
                {files.map((f) => (
                  <button
                    key={f.path}
                    onClick={() => setSelected(f)}
                    title={f.desc}
                    className={`flex w-full items-center justify-between gap-2 border-b border-line px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      selected.path === f.path ? "bg-navy text-white" : "hover:bg-royal/5"
                    }`}
                  >
                    <span className={`font-mono text-[12px] font-semibold ${selected.path === f.path ? "text-white" : "text-navy"}`}>
                      {f.path.split("/").pop()}
                    </span>
                    <span className={`font-mono text-[10px] ${selected.path === f.path ? "text-white/50" : "text-ink/40"}`}>
                      {f.content.split("\n").length} l.
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="flex max-h-[560px] flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/70 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-mono text-[12.5px] font-bold text-navy">{selected.path}</p>
                <p className="truncate text-[11.5px] text-ink/55">{selected.desc}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  onClick={() => copy(selected)}
                  className={`border px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    copied === selected.path ? "border-ok bg-ok text-white" : "border-line text-navy hover:border-royal hover:text-royal"
                  }`}
                >
                  {copied === selected.path ? <span className="flex items-center gap-1"><IcCheck className="h-3 w-3" /> Copié</span> : "Copier"}
                </button>
                <button
                  onClick={() => downloadFile(selected)}
                  className="border border-line px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wide text-navy transition-colors hover:border-royal hover:text-royal cursor-pointer"
                >
                  ⬇ Fichier
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-[#0a1a2e]">
              <pre className="min-w-max px-4 py-4 font-mono text-[11.5px] leading-[1.55] text-[#c7d5e6]">
                {selected.content.split("\n").map((l, i) => (
                  <span key={i} className="block whitespace-pre">
                    <span className="mr-4 inline-block w-8 select-none text-right text-white/25">{i + 1}</span>
                    <span className={l.trim().startsWith("/*") || l.trim().startsWith("*") || l.trim().startsWith("//") ? "text-[#5f7d9c]" : l.trim().startsWith("<?php") ? "text-flagred font-bold" : undefined}>
                      {l || " "}
                    </span>
                  </span>
                ))}
              </pre>
            </div>
            <p className="border-t border-line bg-paper/70 px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/45">
              {selected.path} — {lines} lignes
            </p>
          </div>
        </div>
      </div>

      {/* ------------------------- traçabilité EX ↔ fichiers ------------------- */}
      <div className="mt-8 rv is-in border border-line bg-white">
        <div className="border-b-2 border-navy px-5 py-3.5">
          <h2 className="font-display text-lg font-extrabold uppercase text-navy">Traçabilité — exigences du cahier des charges ↔ fichiers PHP</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-navy text-white">
                {["Exigences", "Fichiers concernés", "Implémentation"].map((t) => (
                  <th key={t} className="px-4 py-2.5 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em]">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX.map(([ex, files, impl], i) => (
                <tr key={ex} className={`border-t border-line transition-colors hover:bg-royal/5 ${i % 2 ? "bg-paper/50" : ""}`}>
                  <td className="px-4 py-3 font-mono text-[12px] font-bold text-crimson whitespace-nowrap">{ex}</td>
                  <td className="px-4 py-3 font-mono text-[12px] font-semibold text-royal whitespace-nowrap">{files}</td>
                  <td className="px-4 py-3 text-[13px] text-ink/80">{impl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ------------------------------ garde-fous ------------------------------ */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rv is-in border border-line border-l-4 border-l-royal bg-white px-5 py-4">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-royal">Limites assumées de la démo</p>
          <ul className="mt-2 space-y-1.5 text-[13px] text-ink/80">
            <li>· Passerelle SMS/e-mail <strong>simulée</strong> — le code OTP s'affiche dans un encart dédié (brancher OVH SMS / Twilio dans <code className="font-mono text-[12px]">api.php</code>)</li>
            <li>· Authentification simplifiée (mot de passe commun) — brancher le SSO intranet en production</li>
            <li>· Pas de CSRF/limiteurs — à ajouter avant toute exposition réseau</li>
          </ul>
        </div>
        <div className="rv is-in border border-line border-l-4 border-l-crimson bg-white px-5 py-4">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-crimson">Ce qui est réellement fonctionnel</p>
          <ul className="mt-2 space-y-1.5 text-[13px] text-ink/80">
            <li>· Scellement <strong>SHA-256</strong>, horodatage serveur, signatures canvas persistées en base</li>
            <li>· <strong>Chaîne d'audit vérifiable</strong> (bouton « Vérifier l'intégrité » dans l'admin)</li>
            <li>· Exports CSV/PDF/JSON, calendrier, mode dégradé et resynchronisation — de bout en bout</li>
          </ul>
        </div>
      </div>

      <p className="mt-6 text-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink/40">
        ⚠ Supprimer install.php après installation en environnement réel — pack fourni pour démonstration, données fictives
      </p>
    </div>
  );
}
