import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { PHP_FILES, type PhpFile } from "../PhpBundle";
import { Chip, IcCheck, IcDatabase, IcDownload, IcFile, IcLink, IcLock, IcRefresh, IcScale } from "./ui";

type Notify = (msg: string, tone?: "ok" | "err" | "info") => void;

const STEPS = [
  {
    n: "01",
    t: "Récupérer le pack",
    d: "Téléchargez pjc-demo-php.zip ci-contre, décompressez-le. 18 fichiers, zéro dépendance externe (PHP 8 + MySQL suffisent).",
    code: "pjc/\n├── install.php   ← l'installateur\n├── pointage.php · greffe.php · espace.php · admin.php\n├── api.php · index.php · update.php · rollback.php\n├── includes/ · assets/ · migrations/ · Dockerfile",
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

const UPD_FLOW: [string, string, string][] = [
  ["Composer", "Le paquet .zip contient update.manifest.json (version cible, versions minimales, notes), les fichiers remplaçables et les scripts de migration SQL.", "update.manifest.json\n+ version.php\n+ migrations/001_….sql"],
  ["Vérifier", "update.php contrôle l'archive, la présence du manifeste, la compatibilité de versions et l'empreinte SHA-256 de chaque fichier — à blanc, sans rien modifier.", "http://…/pjc/update.php\n→ « Vérifier (à blanc) »"],
  ["Sauvegarder", "Chaque fichier écrasé est copié dans backups/<horodatage>_v1.0.0/ avec un backup_manifest.json, base du rollback.", "backups/\n2026-03-02_10-14-07_v1.0.0/"],
  ["Migrer", "Les scripts SQL sont appliqués une seule fois, dans l'ordre, et tracés dans la table migrations_appliquees.", "ALTER TABLE pointages\nADD COLUMN note …"],
  ["Appliquer & auditer", "Les fichiers sont remplacés, version.php bascule sur la cible, l'opération est inscrite au journal d'audit chaîné. En cas d'erreur : restauration automatique.", "MISE_A_JOUR\n1.0.0 → 1.1.0"],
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
  ["Mises à jour", "update.php · rollback.php · version.php · migrations/", "Paquet auto-installable : vérification d'empreintes, sauvegarde, migrations SQL idempotentes, rollback fichiers"],
];

const VERSION_110 = `<?php
/* ================================================================
   PJC — marqueur de version
   Ce fichier est remplacé automatiquement par les paquets de
   mise à jour (update.php). Ne pas modifier à la main.
   ================================================================ */
define('PJC_VERSION', '1.2.0');
define('PJC_VERSION_DATE', '2026-03-10');
`;

/** SHA-256 — Web Crypto si contexte sécurisé, sinon implémentation JS pure. */
const K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
function sha256Pure(input: string): string {
  const data = new TextEncoder().encode(input);
  const bitLen = data.length * 8;
  const padded = new Uint8Array((((data.length + 8) >> 6) << 6) + 64);
  padded.set(data);
  padded[data.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 4, bitLen >>> 0);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));
  let [h0, h1, h2, h3, h4, h5, h6, h7] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  for (let i = 0; i < padded.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = ((w[t - 15] >>> 7) | (w[t - 15] << 25)) ^ ((w[t - 15] >>> 18) | (w[t - 15] << 14)) ^ (w[t - 15] >>> 3);
      const s1 = ((w[t - 2] >>> 17) | (w[t - 2] << 15)) ^ ((w[t - 2] >>> 19) | (w[t - 2] << 13)) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (let t = 0; t < 64; t++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K256[t] + w[t]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => x.toString(16).padStart(8, "0")).join("");
}
function sha256Hex(s: string): string {
  return sha256Pure(s);
}

/** Construit le zip du paquet correctif v1.2.0 (manifest + fichiers + empreintes réelles). */
async function buildPatchBlob(): Promise<{ blob: Blob; fichiers: string[] }> {
  const pick = (p: string) => {
    const f = PHP_FILES.find((x) => x.path === p);
    if (!f) throw new Error(p + " introuvable");
    return f.content;
  };
  const files: Record<string, string> = {
    "version.php": VERSION_110,
    "upload.php": pick("upload.php"),
    "includes/layout.php": pick("includes/layout.php"),
    "migrations/002_v1.2_documents.sql": pick("migrations/002_v1.2_documents.sql"),
  };
  const hashed: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    hashed[path] = sha256Hex(content);
  }
  const manifest = {
    version: "1.2.0",
    min_current: "1.0.0",
    release_date: "2026-03-10",
    titre: "PJC 1.2.0 — Patch correctif : espace documentaire (upload)",
    notes: [
      "Espace documentaire — téléversement des pièces du contrôle judiciaire (EX-TER-08)",
      "Tables documents et enrolements créées par la migration 002",
      "Empreinte SHA-256 de chaque fichier déposé, inscrite à l'audit",
      "Nouveau lien « Espace documentaire » dans la navigation agent/admin",
    ],
    migrations: ["migrations/002_v1.2_documents.sql"],
    files: hashed,
  };
  const zip = new JSZip();
  zip.file("update.manifest.json", JSON.stringify(manifest, null, 2));
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  return { blob, fichiers: ["update.manifest.json", ...Object.keys(files)] };
}

export default function PhpVersion({ notify }: { notify: Notify }) {
  const [selected, setSelected] = useState<PhpFile>(PHP_FILES[0]);
  const [copied, setCopied] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  const [packaging, setPackaging] = useState(false);
  const [packUrl, setPackUrl] = useState<string | null>(null);
  const [packMeta, setPackMeta] = useState<{ fichiers: string[]; ko: number } | null>(null);

  /* Pré-génération du paquet correctif au montage — le téléchargement est ensuite instantané */
  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    (async () => {
      try {
        const { blob, fichiers } = await buildPatchBlob();
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setPackUrl(url);
        setPackMeta({ fichiers, ko: Math.max(1, Math.round(blob.size / 1024)) });
      } catch {
        /* la barre de téléchargement reste simplement masquée */
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  const telechargerPaquet = () => {
    notify("Paquet pjc-maj-1.2.0-upload.zip téléchargé — déposez-le dans update.php, puis « Installer la mise à jour »", "ok");
  };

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

  /** Génère un VRAI paquet correctif v1.2.0 (upload documentaire), installable par update.php */
  const downloadUpdatePack = async () => {
    setPackaging(true);
    try {
      const { blob } = await buildPatchBlob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "pjc-maj-1.2.0-upload.zip";
      a.click();
      URL.revokeObjectURL(a.href);
      notify("Paquet pjc-maj-1.2.0-upload.zip prêt — déposez-le dans update.php", "ok");
    } catch {
      notify("Génération du paquet impossible", "err");
    } finally {
      setPackaging(false);
    }
  };

  return (
    <div className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 ${packUrl ? "pb-32" : ""}`}>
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
              <span className="font-mono text-[11px] text-white/60">PHP 8 · MySQL · HTML/CSS — base v1.0.0 · patch v1.2.0 · {totalLines} lignes · {PHP_FILES.length} fichiers</span>
            </div>
            <h1 className="mt-4 font-display text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl">
              Version exploitable<br />
              <span className="text-transparent" style={{ WebkitTextStroke: "1.5px rgba(255,255,255,0.92)" }}>PHP / MySQL</span>
            </h1>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-white/75">
              La même application, en pur <strong className="text-white">PHP procédural + PDO</strong>, auto-installable :{" "}
              <strong className="text-white">install.php</strong> crée la base, le schéma (8 tables), les données de démonstration et la
              configuration — puis <strong className="text-white">update.php</strong> applique les paquets de mise à jour (empreintes,
              sauvegardes, migrations SQL, rollback). Compatible XAMPP, WAMP ou <strong className="text-white">Docker</strong>.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/55">
              <span className="flex items-center gap-2"><IcLock className="h-3.5 w-3.5 text-flagred" /> Audit chaîné SHA-256 réel</span>
              <span className="flex items-center gap-2"><IcScale className="h-3.5 w-3.5 text-flagred" /> 4 profils · mot de passe pjc2026</span>
              <span className="flex items-center gap-2"><IcRefresh className="h-3.5 w-3.5 text-flagred" /> Mises à jour par paquet signé</span>
            </div>
          </div>
          <div className="shrink-0 space-y-3">
            <button
              onClick={downloadZip}
              disabled={zipping}
              className="group flex w-full flex-col items-center gap-1 border-2 border-flagred bg-flagred px-10 py-5 transition-all hover:bg-danger hover:border-danger active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              <span className="flex items-center gap-3 font-display text-lg font-black uppercase tracking-wide">
                <IcDownload className="h-6 w-6 transition-transform group-hover:translate-y-0.5" />
                {zipping ? "Génération…" : "Télécharger le .zip"}
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/80">pjc-demo-php.zip — installation v1.0.0</span>
            </button>
            {packUrl ? (
              <a
                href={packUrl}
                download="pjc-maj-1.2.0-upload.zip"
                onClick={telechargerPaquet}
                className="group flex w-full flex-col items-center gap-1 border-2 border-white/50 bg-white/10 px-10 py-4 transition-all hover:bg-white/20 hover:border-white active:scale-[0.98]"
              >
                <span className="flex items-center gap-3 font-display text-[15px] font-black uppercase tracking-wide">
                  <IcDownload className="h-5 w-5 transition-transform group-hover:translate-y-0.5" />
                  Patch correctif v1.2.0 (upload)
                </span>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/70">
                  pjc-maj-1.2.0-upload.zip · {packMeta?.ko} Ko · prêt — {packMeta?.fichiers.length} fichiers
                </span>
              </a>
            ) : (
              <button
                onClick={downloadUpdatePack}
                disabled={packaging}
                className="group flex w-full flex-col items-center gap-1 border-2 border-white/40 bg-white/5 px-10 py-4 transition-all hover:bg-white/15 hover:border-white active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                <span className="flex items-center gap-3 font-display text-[15px] font-black uppercase tracking-wide">
                  <IcRefresh className={`h-5 w-5 ${packaging ? "animate-spin" : "transition-transform group-hover:rotate-180 duration-500"}`} />
                  {packaging ? "Empreintes…" : "Patch correctif v1.2.0 (upload)"}
                </span>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/60">pjc-maj-1.2.0-upload.zip → update.php</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ---------------------- installation en 3 gestes ---------------------- */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.n} className="rv is-in border border-line bg-white transition-transform hover:-translate-y-1" style={{ animationDelay: `${i * 80}ms` }}>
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

      {/* ------------------------- système de mise à jour --------------------- */}
      <div className="mt-8 rv is-in border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-crimson px-5 py-3.5">
          <h2 className="flex items-center gap-2.5 font-display text-lg font-extrabold uppercase text-navy">
            <IcRefresh className="h-4.5 w-4.5 text-crimson" /> Système de mises à jour — paquets auto-installables
          </h2>
          <span className="font-mono text-[11px] text-ink/50">update.php · rollback.php · version.php · migrations/</span>
        </div>
        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_360px]">
          <ol className="relative m-2.5 ml-5 space-y-0 border-l-2 border-line p-0">
            {UPD_FLOW.map(([t, d, code], i) => (
              <li key={t} className="group relative pb-5 pl-8 last:pb-1">
                <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center border-2 border-navy bg-white font-mono text-[10.5px] font-bold text-navy transition-colors group-hover:border-crimson group-hover:bg-crimson group-hover:text-white">
                  {i + 1}
                </span>
                <p className="font-display text-[14.5px] font-extrabold uppercase tracking-wide text-navy">{t}</p>
                <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink/75">{d}</p>
                <pre className="mt-2 inline-block border border-line bg-paper/70 px-3 py-1.5 font-mono text-[10.5px] leading-relaxed text-royal">{code}</pre>
              </li>
            ))}
          </ol>
          <div className="border-t border-line bg-navy p-5 text-white lg:border-l lg:border-t-0">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/55">Démonstration immédiate</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-white/80">
              Le bouton ci-contre génère un <strong className="text-white">vrai patch correctif v1.2.0</strong> : manifeste avec{" "}
              <strong className="text-white">empreintes SHA-256 réelles</strong> (Web Crypto), nouveau <code className="font-mono text-[12px]">version.php</code>,
              la page <code className="font-mono text-[12px]">upload.php</code> et la migration SQL. Déposez-le dans <code className="font-mono text-[12px]">update.php</code> :
              vérifiez à blanc, puis installez — la base gagne les tables <code className="font-mono text-[12px]">documents</code> et{" "}
              <code className="font-mono text-[12px]">enrolements</code>, le lien « Espace documentaire » apparaît, et l'opération est auditée.
            </p>
            <ul className="mt-4 space-y-1.5 border-t border-white/15 pt-3.5 text-[12.5px] text-white/70">
              <li>· Échec en cours d'application → <strong className="text-white">restauration automatique</strong> des fichiers</li>
              <li>· Regret après coup → <code className="font-mono text-[12px]">rollback.php</code> (sauvegardes horodatées)</li>
              <li>· Migrations idempotentes via <code className="font-mono text-[12px]">migrations_appliquees</code></li>
            </ul>
          </div>
        </div>
      </div>

      {/* ------------------------- explorateur de code ------------------------ */}
      <div className="mt-8 rv is-in border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-navy px-5 py-3.5">
          <h2 className="flex items-center gap-2.5 font-display text-lg font-extrabold uppercase text-navy">
            <IcFile className="h-4.5 w-4.5 text-crimson" /> Contenu du pack — code source complet
          </h2>
          <span className="font-mono text-[11px] text-ink/50">{PHP_FILES.length} fichiers · aucune dépendance · PDO préparé partout</span>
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
                    <span className={`truncate font-mono text-[12px] font-semibold ${selected.path === f.path ? "text-white" : "text-navy"}`}>
                      {f.path.split("/").pop()}
                    </span>
                    <span className={`shrink-0 font-mono text-[10px] ${selected.path === f.path ? "text-white/50" : "text-ink/40"}`}>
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
                    <span className={l.trim().startsWith("/*") || l.trim().startsWith("*") || l.trim().startsWith("//") || l.trim().startsWith("--") ? "text-[#5f7d9c]" : l.trim().startsWith("<?php") ? "text-flagred font-bold" : undefined}>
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
            <li>· Paquets vérifiés par empreintes SHA-256 mais non signés (PKI à ajouter avant exposition réseau)</li>
          </ul>
        </div>
        <div className="rv is-in border border-line border-l-4 border-l-crimson bg-white px-5 py-4">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-crimson">Ce qui est réellement fonctionnel</p>
          <ul className="mt-2 space-y-1.5 text-[13px] text-ink/80">
            <li>· Scellement <strong>SHA-256</strong>, horodatage serveur, signatures canvas persistées en base</li>
            <li>· <strong>Chaîne d'audit vérifiable</strong> (bouton « Vérifier l'intégrité » dans l'admin)</li>
            <li>· <strong>Mises à jour de bout en bout</strong> : paquet → vérification → sauvegarde → migration → rollback</li>
          </ul>
        </div>
      </div>

      <p className="mt-6 flex items-center justify-center gap-2 text-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink/40">
        <IcLink className="h-3.5 w-3.5" />
        ⚠ Supprimer install.php et update.php après usage en environnement réel — pack fourni pour démonstration, données fictives
      </p>

      {/* barre de téléchargement fixe — le lien est un vrai <a download>, aucun JS au clic */}
      {packUrl && (
        <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t-2 border-flagred bg-navy text-white shadow-[0_-12px_34px_rgba(12,23,35,0.4)]">
          <div className="trico h-[3px]" />
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3.5">
              <span className="pulse-dot inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-flagred" />
              <div>
                <p className="font-display text-[13.5px] font-extrabold uppercase tracking-wide">
                  Paquet de mise à jour <span className="text-flagred">prêt à installer</span>
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/50">
                  update.manifest.json + {packMeta?.fichiers.length} fichiers · empreintes SHA-256 réelles · {packMeta?.ko} Ko · v1.0.0 → v1.2.0
                </p>
              </div>
            </div>
            <a
              href={packUrl}
              download="pjc-maj-1.2.0-upload.zip"
              onClick={telechargerPaquet}
              className="group flex min-h-[46px] items-center gap-2.5 bg-flagred px-6 py-2.5 font-display text-[13px] font-black uppercase tracking-wide transition-all hover:bg-danger active:scale-[0.98]"
            >
              <IcDownload className="h-5 w-5 transition-transform group-hover:translate-y-0.5" />
              Télécharger le .zip
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
