import { useMemo, useRef, useState } from "react";
import {
  AGENTS, LIEUX, PERSONNES, fmtDate, fmtDateTime, genOtp, genHash, initials, lastRefNote, maskMail, maskTel, nextRef, statutDe,
  type Canal, type Personne, type Pointage,
} from "../data";
import type { AuditRole } from "../audit";
import SignaturePad from "./SignaturePad";
import Recu from "./Recu";
import { Chip, Dot, IcAlert, IcCheck, IcChev, IcClock, IcEye, IcMail, IcPen, IcRefresh, IcSearch, IcShield, IcSms, IcUser, IcWifi, IcWifiOff, IcX } from "./ui";

type Etape = 0 | 1 | 2 | 3 | 4 | 5;
const ETAPES = ["Identification", "Contrôle", "Vérification OTP", "Confirmation", "Signature", "Scellement"];

interface Props {
  records: Pointage[];
  onCreate: (r: Pointage) => void;
  onSeal: (ids: string[]) => void;
  log: (action: string, detail: string, actor: string, role: AuditRole) => void;
  notify: (msg: string, tone?: "ok" | "err" | "info") => void;
}

export default function TerminalPolice({ records, onCreate, onSeal, log, notify }: Props) {
  const [agent, setAgent] = useState(AGENTS[0]);
  const [lieu, setLieu] = useState(LIEUX[0]);
  const [reseau, setReseau] = useState(true);
  const [resync, setResync] = useState(false);

  const [q, setQ] = useState("");
  const [choisi, setChoisi] = useState<Personne | null>(null);

  const [etape, setEtape] = useState<Etape>(0);
  const [canal, setCanal] = useState<Canal | null>(null);
  const [otp, setOtp] = useState("");
  const [otpExpire, setOtpExpire] = useState(0);
  const [saisie, setSaisie] = useState("");
  const [essais, setEssais] = useState(3);
  const [erreur, setErreur] = useState("");
  const [shake, setShake] = useState(false);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [signature, setSignature] = useState("");
  const [aEncre, setAEncre] = useState(false);
  const [lu, setLu] = useState(false);
  const [termine, setTermine] = useState<Pointage | null>(null);

  const otpRef = useRef("");
  const timerRef = useRef(0);

  const resultats = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return PERSONNES.filter((p) => `${p.nom} ${p.prenom} ${p.dossier} ${p.naissance}`.toLowerCase().includes(t)).slice(0, 5);
  }, [q]);

  const pendings = useMemo(() => records.filter((r) => r.statut === "À sceller"), [records]);

  /* ---------- helpers ---------- */
  const reinit = () => {
    window.clearInterval(timerRef.current);
    setChoisi(null); setQ(""); setEtape(0); setCanal(null); setSaisie(""); setEssais(3);
    setErreur(""); setSignature(""); setAEncre(false); setLu(false); setTermine(null);
  };

  const envoyerCode = (c: Canal) => {
    if (!choisi) return;
    setEnvoiEnCours(true);
    setCanal(c); setSaisie(""); setErreur(""); setEssais(3);
    window.setTimeout(() => {
      otpRef.current = genOtp();
      setOtp(otpRef.current);
      setOtpExpire(Date.now() + 5 * 60_000);
      setEnvoiEnCours(false);
      setEtape(3);
      log("OTP_ENVOYE", `${choisi.dossier} (${choisi.nom} ${choisi.prenom}) — canal ${c}, validité 5 min`, agent, "AGENT");
      notify(`Code envoyé par ${c === "SMS" ? "SMS" : "e-mail"} — présenté à la personne`, "info");
    }, 900);
  };

  const confirmer = () => {
    if (Date.now() > otpExpire) {
      setErreur("Code expiré (validité 5 minutes). Renvoyez un nouveau code.");
      setShake(true); window.setTimeout(() => setShake(false), 450);
      return;
    }
    if (saisie === otp) { setErreur(""); setEtape(4); return; }
    const rest = essais - 1;
    setEssais(rest);
    setShake(true); window.setTimeout(() => setShake(false), 450);
    if (rest <= 0) setErreur("Nombre maximal d'essais atteint. Renvoyez un code pour reprendre la vérification.");
    else setErreur(`Code erroné — ${rest} essai${rest > 1 ? "s" : ""} restant${rest > 1 ? "s" : ""}. Vérifiez le ${canal === "SMS" ? "SMS reçu" : "courriel reçu"} avec la personne.`);
  };

  const valider = () => {
    if (!choisi || !canal || !signature) return;
    const rec: Pointage = {
      id: crypto.randomUUID(),
      ref: nextRef(records),
      personneId: choisi.id,
      dateISO: new Date().toISOString(),
      agent,
      lieu,
      canal,
      hash: reseau ? genHash() : "EN-ATTENTE-CAPTURE-LOCALE",
      signature,
      statut: reseau ? "Validé" : "À sceller",
      horsLigne: !reseau,
    };
    onCreate(rec);
    if (reseau) {
      log("POINTAGE_SCELLE", `${rec.ref} — ${choisi.nom} ${choisi.prenom} (${choisi.dossier}) — horodatage + empreinte inscrits, canal ${canal}`, agent, "AGENT");
      notify("Pointage scellé, horodaté et transmis au greffe", "ok");
    } else {
      log("POINTAGE_CAPTURE_LOCALE", `${rec.ref} — ${choisi.nom} ${choisi.prenom} (${choisi.dossier}) — capture hors ligne, scellement différé (EX-TER-07)`, agent, "AGENT");
      notify("Capture locale enregistrée — le scellement interviendra à la resynchronisation", "info");
    }
    setTermine(rec);
    setEtape(5);
  };

  const relancerResync = () => {
    if (resync || !pendings.length) return;
    setResync(true);
    window.setTimeout(() => {
      onSeal(pendings.map((r) => r.id));
      log("RESYNC_SCELLEMENT", `${pendings.length} capture${pendings.length > 1 ? "s" : ""} locale${pendings.length > 1 ? "s" : ""} scellée${pendings.length > 1 ? "s" : ""} après retour du réseau de service`, agent, "AGENT");
      notify(`${pendings.length} pointage${pendings.length > 1 ? "s" : ""} scellé${pendings.length > 1 ? "s" : ""} et transmis au greffe`, "ok");
      setResync(false);
    }, 1500);
  };

  const basculerReseau = () => {
    const suivant = !reseau;
    setReseau(suivant);
    if (!suivant) {
      log("MODE_DEGRADE", "Perte du réseau de service — bascule en capture locale (EX-TER-07)", agent, "AGENT");
      notify("Mode dégradé activé — les pointages seront capturés localement puis scellés à la resynchronisation", "info");
    } else {
      log("RESEAU_RETABLI", "Réseau de service rétabli — resynchronisation possible", agent, "AGENT");
      notify("Réseau de service rétabli", "ok");
    }
  };

  /* ---------- sous-blocs ---------- */
  const EtapeTracker = (
    <ol className="flex flex-wrap gap-1.5">
      {ETAPES.map((e, i) => (
        <li
          key={e}
          className={`flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wide transition-colors ${
            i < etape || (i === etape && etape < 5)
              ? i === etape
                ? "border-crimson bg-crimson text-white"
                : "border-ok/50 bg-ok/10 text-ok"
              : "border-line text-ink/35"
          } ${termine && i <= 5 ? "border-ok/50 bg-ok/10 text-ok" : ""}`}
        >
          {(i < etape || termine) && <IcCheck className="h-3 w-3" />}
          <span className="hidden md:inline">{i + 1}.</span> {e}
        </li>
      ))}
    </ol>
  );

  const StatutPuce = ({ p }: { p: Personne }) => {
    const st = statutDe(p, records);
    return <Chip tone={st.tone}><Dot tone={st.tone} />{st.label}</Chip>;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* entête du terminal */}
      <div className="rv is-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-royal">
            <IcShield className="w-4 h-4 text-crimson" /> Terminal de pointage — police nationale / gendarmerie
          </p>
          <h2 className="mt-1 font-display text-3xl font-black uppercase tracking-tight text-navy">Guichet de contrôle</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="block">
            <span className="mb-1 block font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-ink/50">Agent vérificateur</span>
            <select value={agent} onChange={(e) => setAgent(e.target.value)} className="border border-line bg-white px-3 py-2 text-sm font-medium text-navy outline-none focus:border-royal cursor-pointer">
              {AGENTS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-ink/50">Lieu de pointage</span>
            <select value={lieu} onChange={(e) => setLieu(e.target.value)} className="border border-line bg-white px-3 py-2 text-sm font-medium text-navy outline-none focus:border-royal cursor-pointer">
              {LIEUX.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
          <button
            role="switch"
            aria-checked={reseau}
            onClick={basculerReseau}
            className={`flex min-h-[44px] items-center gap-2.5 border px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wide transition-all cursor-pointer ${
              reseau ? "border-ok/50 bg-ok/10 text-ok" : "border-warn/60 bg-warn/10 text-warn"
            }`}
            title="Simuler la perte du réseau de service (EX-TER-07)"
          >
            {reseau ? <IcWifi className="h-4 w-4" /> : <IcWifiOff className="h-4 w-4" />}
            Réseau service : {reseau ? "connecté" : "dégradé"}
          </button>
        </div>
      </div>

      {!reseau && (
        <div className="mt-4 flex items-start gap-3 border border-warn/50 border-l-4 border-l-warn bg-warn/5 px-4 py-3">
          <IcWifiOff className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
          <p className="text-[13px] leading-relaxed text-ink/80">
            <strong className="font-semibold text-warn">Mode dégradé (EX-TER-07) :</strong> les pointages sont capturés localement avec
            horodatage de capture, puis <strong>scellés automatiquement</strong> (empreinte + journal d'audit) au retour du réseau de service.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* -------- colonne gauche : recherche + file -------- */}
        <div className="space-y-5">
          <div className="border border-line bg-white">
            <p className="border-b border-line px-5 py-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">
              Recherche du supervisé <span className="text-ink/35 normal-case font-body">(EX-TER-01)</span>
            </p>
            <div className="p-5">
              <div className="relative">
                <IcSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <input
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setChoisi(null); }}
                  placeholder="Nom, date de naissance ou n° de dossier…"
                  className="w-full border border-line bg-paper/60 py-2.5 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-ink/35 focus:border-royal focus:bg-white"
                />
              </div>
              <ul className="mt-3 space-y-1.5">
                {resultats.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => { setChoisi(p); setEtape(1); setCanal(null); setSaisie(""); setErreur(""); setSignature(""); setAEncre(false); setLu(false); setTermine(null); }}
                      className={`flex w-full items-center justify-between gap-3 border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        choisi?.id === p.id ? "border-navy bg-navy text-white" : "border-line hover:border-royal hover:bg-royal/5"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className={`flex h-9 w-9 items-center justify-center font-display text-[12px] font-extrabold ${choisi?.id === p.id ? "bg-flagred text-white" : "bg-navy text-white"}`}>{initials(p)}</span>
                        <span>
                          <span className="block text-sm font-semibold leading-tight">{p.nom} {p.prenom}</span>
                          <span className={`block font-mono text-[10.5px] ${choisi?.id === p.id ? "text-white/60" : "text-ink/50"}`}>{p.dossier} · {p.naissance}</span>
                        </span>
                      </span>
                      <IcChev className={`h-4 w-4 shrink-0 ${choisi?.id === p.id ? "text-white/70" : "text-ink/30"}`} />
                    </button>
                  </li>
                ))}
                {q.trim().length >= 2 && resultats.length === 0 && (
                  <li className="border border-dashed border-line px-3.5 py-3 text-[13px] text-ink/50">
                    Aucun dossier trouvé — vérifiez l'orthographe ou le n° de dossier.
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* file d'attente EX-TER-07 */}
          <div className={`border bg-white ${pendings.length ? "border-warn/60" : "border-line"}`}>
            <p className="flex items-center justify-between border-b border-line px-5 py-3">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">File de scellement (EX-TER-07)</span>
              {pendings.length > 0 && <Chip tone="warn"><span className="pulse-dot inline-block h-1.5 w-1.5 bg-warn" />{pendings.length} en attente</Chip>}
            </p>
            <div className="p-4">
              {pendings.length === 0 ? (
                <p className="text-[12.5px] text-ink/50">Aucune capture locale en attente. Toutes les mesures sont scellées.</p>
              ) : (
                <ul className="space-y-2">
                  {pendings.map((r) => {
                    const p = PERSONNES.find((x) => x.id === r.personneId);
                    return (
                      <li key={r.id} className="flex items-center justify-between gap-3 border border-warn/40 bg-warn/5 px-3 py-2">
                        <div>
                          <p className="font-mono text-[11px] font-semibold text-navy">{r.ref}</p>
                          <p className="text-[11.5px] text-ink/60">{p ? `${p.nom} ${p.prenom}` : "—"} · capturé {fmtDateTime(r.dateISO)}</p>
                        </div>
                        <Chip tone="warn">À sceller</Chip>
                      </li>
                    );
                  })}
                </ul>
              )}
              {pendings.length > 0 && (
                <button
                  onClick={relancerResync}
                  disabled={!reseau || resync}
                  className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
                    reseau && !resync ? "bg-navy text-white hover:bg-navy2 active:scale-[0.985]" : "cursor-not-allowed border border-line text-ink/35"
                  }`}
                >
                  <IcRefresh className={`h-4 w-4 ${resync ? "animate-spin" : ""}`} />
                  {resync ? "Scellement en cours…" : reseau ? `Resynchroniser & sceller (${pendings.length})` : "Réseau requis"}
                </button>
              )}
            </div>
          </div>

          <div className="border border-line bg-navy px-5 py-4 text-white">
            <p className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/55">
              <IcEye className="h-3.5 w-3.5 text-flagred" /> Journal du poste
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/75">{lastRefNote(records)}</p>
          </div>
        </div>

        {/* -------- colonne droite : parcours -------- */}
        <div className="border border-line bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
            <h3 className="font-display text-base font-extrabold uppercase text-navy">
              {termine ? "Récépissé délivré" : choisi ? `Pointage — ${choisi.nom} ${choisi.prenom}` : "Parcours de pointage"}
            </h3>
            {EtapeTracker}
          </div>

          <div className="p-5 sm:p-6">
            {/* étape 0 */}
            {!choisi && (
              <div className="flex flex-col items-center py-10 text-center">
                <span className="flex h-16 w-16 items-center justify-center border border-line bg-paper/70"><IcUser className="h-7 w-7 text-royal" /></span>
                <p className="mt-4 font-display text-lg font-extrabold uppercase text-navy">Présentez la personne</p>
                <p className="mt-1.5 max-w-sm text-[13.5px] text-ink/60">
                  Recherchez le dossier par nom, date de naissance ou numéro de dossier pour démarrer la procédure de contrôle.
                </p>
              </div>
            )}

            {/* étape 1 : contrôle */}
            {choisi && etape === 1 && !termine && (
              <div className="anim-fade-up space-y-4">
                <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
                  <div className="border border-line">
                    <div className="flex items-center gap-4 border-b border-line bg-paper/60 px-4 py-3.5">
                      <span className="flex h-14 w-14 items-center justify-center bg-navy font-display text-lg font-extrabold text-white">{initials(choisi)}</span>
                      <div>
                        <p className="font-display text-lg font-extrabold uppercase leading-tight text-navy">{choisi.nom} {choisi.prenom}</p>
                        <p className="font-mono text-[11px] text-ink/55">{choisi.dossier} · né(e) le {choisi.naissance}</p>
                      </div>
                    </div>
                    <dl className="px-4 py-3 text-[12.5px]">
                      {[["Juge rapporteur", choisi.juge], ["Cadence fixée", choisi.freqLabel], ["Contact SMS", maskTel(choisi.tel)], ["Contact e-mail", maskMail(choisi.email)]].map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-4 border-b border-dashed border-line py-1.5 last:border-0">
                          <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/45">{k}</dt>
                          <dd className="font-mono text-[11.5px] font-medium text-ink/90">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div className="space-y-3">
                    <div className="border border-line p-4">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink/55">Statut de la mesure (EX-TER-02)</p>
                      <div className="mt-2"><StatutPuce p={choisi} /></div>
                      <p className="mt-2 text-[12.5px] leading-relaxed text-ink/70">{statutDe(choisi, records).detail}</p>
                    </div>
                    <div className="border border-crimson/30 bg-crimson/[0.04] p-4">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-crimson">Obligations en vigueur</p>
                      <ul className="mt-2 space-y-1.5">
                        {choisi.obligations.map((o) => (
                          <li key={o} className="flex gap-2 text-[12px] leading-snug text-ink/80"><span className="mt-[5px] h-1 w-1 shrink-0 bg-crimson" />{o}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2.5">
                  <button onClick={reinit} className="min-h-[44px] border border-line px-5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-ink/60 transition-colors hover:border-crimson hover:text-crimson cursor-pointer">Annuler</button>
                  <button onClick={() => setEtape(2)} className="flex min-h-[44px] items-center gap-2 bg-crimson px-6 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-danger active:scale-[0.98] cursor-pointer">
                    Envoyer le code <IcChev className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* étape 2 : choix canal */}
            {choisi && etape === 2 && !termine && (
              <div className="anim-fade-up mx-auto max-w-xl space-y-4 py-2">
                <div className="text-center">
                  <p className="font-display text-lg font-extrabold uppercase text-navy">Vérification d'identité (EX-TER-03)</p>
                  <p className="mt-1.5 text-[13.5px] text-ink/60">
                    Canal <strong>choisi par la personne</strong> : un code à usage unique (6 chiffres, validité 5 min) sera envoyé sur le contact du dossier. L'agent n'en prend jamais connaissance.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {([["SMS", "SMS", IcSms, maskTel(choisi.tel)], ["MAIL", "E-mail", IcMail, maskMail(choisi.email)]] as const).map(([c, label, Icon, dest]) => (
                    <button
                      key={c}
                      disabled={envoiEnCours}
                      onClick={() => envoyerCode(c)}
                      className={`group flex min-h-[44px] flex-col items-start gap-2 border-2 px-5 py-4 text-left transition-all cursor-pointer ${
                        envoiEnCours && canal === c ? "border-royal bg-royal/10" : "border-line hover:border-royal hover:bg-royal/5"
                      } disabled:cursor-wait`}
                    >
                      <span className="flex w-full items-center justify-between">
                        <Icon className="h-6 w-6 text-royal" />
                        {envoiEnCours && canal === c && <IcRefresh className="h-4 w-4 animate-spin text-royal" />}
                      </span>
                      <span className="font-display text-base font-extrabold uppercase text-navy">{label}</span>
                      <span className="font-mono text-[11px] text-ink/50">→ {dest}</span>
                    </button>
                  ))}
                </div>
                <p className="text-center text-[12px] text-ink/50">
                  {envoiEnCours ? "Envoi du code en cours via la passerelle de notification…" : "En cas d'échec d'un canal, basculez sur l'autre (EX-TER-07)."}
                </p>
              </div>
            )}

            {/* étape 3 : confirmation */}
            {choisi && etape === 3 && !termine && (
              <div className="anim-fade-up mx-auto max-w-md space-y-4 py-2">
                <div className="text-center">
                  <p className="font-display text-lg font-extrabold uppercase text-navy">Confirmation du code (EX-TER-04)</p>
                  <p className="mt-1.5 text-[13px] text-ink/60">
                    Faites lire à la personne le code reçu par <strong>{canal === "SMS" ? "SMS" : "e-mail"}</strong> sur {canal === "SMS" ? maskTel(choisi.tel) : maskMail(choisi.email)}.
                  </p>
                </div>
                <div className={`border border-line bg-paper/50 px-4 py-3 text-center font-mono text-[12px] text-ink/60 ${shake ? "anim-shake" : ""}`}>
                  Code de démonstration : <span className="font-black tracking-[0.3em] text-crimson">{otp}</span>
                  <span className="ml-2 text-ink/40">({canal === "SMS" ? "simule l'écran du téléphone" : "simule la boîte de réception"})</span>
                </div>
                <input
                  autoFocus
                  inputMode="numeric"
                  maxLength={6}
                  value={saisie}
                  onChange={(e) => { setSaisie(e.target.value.replace(/\D/g, "")); setErreur(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && saisie.length === 6) confirmer(); }}
                  placeholder="••••••"
                  aria-label="Code à 6 chiffres"
                  className={`w-full border-2 bg-white py-3.5 text-center font-mono text-2xl font-bold tracking-[0.5em] text-navy outline-none transition-colors ${
                    erreur ? "border-danger" : "border-line focus:border-royal"
                  }`}
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-ink/50">
                  <span className="inline-flex items-center gap-1.5"><IcClock className="h-3.5 w-3.5" /> Expire à {new Date(otpExpire).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                  <span>Essais restants : <strong className={essais <= 1 ? "text-danger" : "text-ink/70"}>{essais}</strong> / 3</span>
                </div>
                {erreur && (
                  <p className="flex items-start gap-2 border border-danger/40 border-l-4 border-l-danger bg-danger/5 px-3.5 py-2.5 text-[12.5px] leading-snug text-danger" role="alert">
                    <IcAlert className="mt-0.5 h-4 w-4 shrink-0" /> {erreur}
                  </p>
                )}
                <div className="flex flex-wrap gap-2.5">
                  <button onClick={() => { setEtape(2); setCanal(null); setSaisie(""); setErreur(""); }} className="min-h-[44px] flex-1 border border-line px-4 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-ink/60 transition-colors hover:border-royal hover:text-royal cursor-pointer">
                    Renvoyer un code
                  </button>
                  <button
                    onClick={confirmer}
                    disabled={saisie.length !== 6}
                    className="min-h-[44px] flex-[2] bg-navy px-6 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all enabled:hover:bg-navy2 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    Confirmer le code
                  </button>
                </div>
              </div>
            )}

            {/* étape 4 : signature */}
            {choisi && etape === 4 && !termine && (
              <div className="anim-fade-up mx-auto max-w-2xl space-y-4 py-2">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-extrabold uppercase text-navy">Signature (EX-TER-05)</p>
                  <Chip tone="ok"><IcCheck className="h-3 w-3" /> Identité confirmée par OTP</Chip>
                </div>
                <p className="text-[13.5px] text-ink/60">
                  La personne signe sur la surface ci-dessous. La signature est numérisée en image — aucune donnée biométrique n'est collectée.
                </p>
                <SignaturePad onCapture={setSignature} onInkChange={setAEncre} />
                <label className="flex cursor-pointer items-start gap-3 border border-line bg-paper/50 px-4 py-3 text-[13px] text-ink/75">
                  <input type="checkbox" checked={lu} onChange={(e) => setLu(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#c42b2b]" />
                  <span>
                    <strong className="text-navy">Lu et approuvé.</strong> Je reconnais l'exactitude des informations ci-dessus, la date et
                    l'heure figurant sur le récépissé, et j'accepte leur enregistrement au registre du contrôle judiciaire.
                  </span>
                </label>
                <button
                  onClick={valider}
                  disabled={!aEncre || !lu}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 bg-crimson px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-white transition-all enabled:hover:bg-danger enabled:active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <IcPen className="h-4 w-4" />
                  {reseau ? "Valider, sceller et remettre le récépissé" : "Capturer localement (mode dégradé)"}
                </button>
              </div>
            )}

            {/* étape 5 : récépissé */}
            {termine && choisi && (
              <div className="anim-fade-up space-y-4">
                <Recu
                  p={choisi}
                  r={termine}
                  titre={termine.statut === "Validé" ? "Récépissé de pointage" : "Récépissé provisoire — capture locale"}
                  sousTitre={termine.statut === "Validé" ? "Document opposable — à conserver par la personne contrôlée" : "Sera scellé automatiquement à la resynchronisation (EX-TER-07)"}
                />
                <div className="flex flex-wrap justify-end gap-2.5">
                  <button onClick={() => window.print()} className="flex min-h-[44px] items-center gap-2 border border-line px-5 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-navy transition-colors hover:border-royal hover:text-royal cursor-pointer">
                    <IcEye className="h-4 w-4" /> Imprimer le récépissé
                  </button>
                  <button onClick={reinit} className="flex min-h-[44px] items-center gap-2 bg-navy px-6 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 active:scale-[0.98] cursor-pointer">
                    Nouveau pointage <IcX className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
