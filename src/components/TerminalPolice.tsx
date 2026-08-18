import { useEffect, useMemo, useState } from "react";
import SignaturePad from "./SignaturePad";
import {
  AGENTS, LIEUX, PERSONNES, fmtDateTime, fmtHeure, genHash, genOtp, initials, lastRefNote,
  maskMail, maskTel, nextRef, statutDe, type Canal, type Personne, type Pointage,
} from "../data";
import { Chip, Dot, IcCheck, IcChev, IcClock, IcMail, IcPrinter, IcScale, IcSearch, IcSend, IcSms, IcStamp, IcUser } from "./ui";

type Step = "recherche" | "dossier" | "otp" | "signature" | "recap";
const STEPS: { id: Step; label: string }[] = [
  { id: "recherche", label: "Recherche" },
  { id: "dossier", label: "Dossier" },
  { id: "otp", label: "Code OTP" },
  { id: "signature", label: "Signature" },
  { id: "recap", label: "Récépissé" },
];
const OTP_TTL = 300; // secondes

interface Props {
  records: Pointage[];
  onCreate: (r: Pointage) => void;
  notify: (msg: string, tone?: "ok" | "err" | "info") => void;
}

export default function TerminalPolice({ records, onCreate, notify }: Props) {
  const [step, setStep] = useState<Step>("recherche");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Personne | null>(null);
  const [canal, setCanal] = useState<Canal>("SMS");
  const [agent, setAgent] = useState(AGENTS[0]);
  const [lieu, setLieu] = useState(LIEUX[0]);

  const [otp, setOtp] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [otpStatus, setOtpStatus] = useState<"envoyé" | "vérifié" | "expiré">("envoyé");
  const [shake, setShake] = useState(false);

  const [signature, setSignature] = useState("");
  const [hasInk, setHasInk] = useState(false);
  const [created, setCreated] = useState<Pointage | null>(null);
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PERSONNES;
    return PERSONNES.filter(
      (p) =>
        `${p.nom} ${p.prenom}`.toLowerCase().includes(q) ||
        `${p.prenom} ${p.nom}`.toLowerCase().includes(q) ||
        p.dossier.toLowerCase().includes(q),
    );
  }, [query]);

  const remaining = sentAt ? Math.max(0, OTP_TTL - Math.floor((Date.now() - sentAt) / 1000)) : 0;

  useEffect(() => {
    if (sentAt && otpStatus === "envoyé" && remaining === 0) setOtpStatus("expiré");
  }, [remaining, sentAt, otpStatus]);

  const sendOtp = (code?: string) => {
    const c = code ?? genOtp();
    setOtp(c);
    setOtpInput("");
    setAttempts(0);
    setOtpStatus("envoyé");
    setSentAt(Date.now());
    setStep("otp");
    notify(`Code envoyé par ${canal} à ${selected ? (canal === "SMS" ? maskTel(selected.tel) : maskMail(selected.email)) : ""}`, "info");
  };

  const verify = () => {
    if (otpInput === otp) {
      setOtpStatus("vérifié");
      setStep("signature");
      notify("Identité confirmée — recueillir la signature", "ok");
    } else {
      const n = attempts + 1;
      setAttempts(n);
      setShake(true);
      setTimeout(() => setShake(false), 450);
      setOtpInput("");
      if (n >= 3) notify("3 échecs — renvoyer un nouveau code", "err");
      else notify(`Code erroné — essai ${n}/3`, "err");
    }
  };

  const finalize = () => {
    if (!selected || !hasInk) return;
    const rec: Pointage = {
      id: `rec-${Date.now()}`,
      ref: nextRef(records),
      personneId: selected.id,
      dateISO: new Date().toISOString(),
      agent,
      lieu,
      canal,
      hash: genHash(),
      signature,
      statut: "Validé",
    };
    onCreate(rec);
    setCreated(rec);
    setSessionIds((s) => [rec.id, ...s]);
    setStep("recap");
    notify(`Pointage ${rec.ref} enregistré et scellé`, "ok");
  };

  const reset = () => {
    setStep("recherche");
    setSelected(null);
    setQuery("");
    setSignature("");
    setHasInk(false);
    setCreated(null);
    setSentAt(null);
    setOtpStatus("envoyé");
    setOtpInput("");
  };

  const stepIdx = STEPS.findIndex((s) => s.id === step);
  const session = records.filter((r) => sessionIds.includes(r.id));

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* en-tête terminal */}
      <div className="rv is-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-royal">
            <IcScale className="w-4 h-4 text-crimson" /> Terminal de pointage — forces de sécurité intérieure
          </p>
          <h2 className="mt-1 font-display text-3xl font-black uppercase tracking-tight text-navy">
            Enregistrer un pointage
          </h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Agent</span>
            <select
              value={agent}
              onChange={(e) => setAgent(e.target.value)}
              className="border border-line bg-white px-3 py-2 text-sm font-medium text-navy outline-none focus:border-royal cursor-pointer"
            >
              {AGENTS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Lieu de pointage</span>
            <select
              value={lieu}
              onChange={(e) => setLieu(e.target.value)}
              className="border border-line bg-white px-3 py-2 text-sm font-medium text-navy outline-none focus:border-royal cursor-pointer"
            >
              {LIEUX.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* fil d'étapes */}
      <ol className="mt-6 flex flex-wrap items-center gap-y-2">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex items-center">
            <span
              className={`flex items-center gap-2 border px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                i < stepIdx ? "border-ok/50 bg-ok/10 text-ok" :
                i === stepIdx ? "border-navy bg-navy text-white" : "border-line bg-white text-ink/40"
              }`}
            >
              <span className={i < stepIdx ? "text-ok" : i === stepIdx ? "text-flagred" : ""}>
                {i < stepIdx ? <IcCheck className="h-3.5 w-3.5" /> : i + 1}
              </span>
              {s.label}
            </span>
            {i < STEPS.length - 1 && <span className={`mx-1.5 h-[2px] w-5 ${i < stepIdx ? "bg-ok" : "bg-line"}`} />}
          </li>
        ))}
      </ol>

      <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-6">
        {/* ------------------------- colonne principale ------------------------- */}
        <div className="space-y-5">
          {step === "recherche" && (
            <div className="anim-fade-up border border-line bg-white">
              <div className="border-b-2 border-navy px-5 py-4 flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-extrabold uppercase text-navy">Recherche du supervisé</h3>
                <Chip tone="royal">{PERSONNES.length} mesures actives</Chip>
              </div>
              <div className="p-5">
                <div className="relative">
                  <IcSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink/40" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Nom, prénom ou n° de dossier (ex. CJ-2025-01431)"
                    className="w-full border border-line bg-paper/60 py-3 pl-11 pr-4 text-[15px] outline-none transition-colors placeholder:text-ink/35 focus:border-royal focus:bg-white"
                  />
                </div>
                <ul className="mt-4 divide-y divide-line border border-line">
                  {results.map((p) => {
                    const st = statutDe(p, records);
                    return (
                      <li key={p.id}>
                        <button
                          onClick={() => { setSelected(p); setCanal("SMS"); setStep("dossier"); }}
                          className="group flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-royal/[0.05] cursor-pointer"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-navy font-display text-sm font-extrabold text-white">
                            {initials(p)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-display text-[15px] font-bold uppercase text-navy">
                              {p.nom} <span className="font-body font-medium normal-case">{p.prenom}</span>
                            </span>
                            <span className="block font-mono text-[11px] text-ink/50">
                              {p.dossier} · né(e) le {p.naissance} · {p.freqLabel}
                            </span>
                          </span>
                          <Chip tone={st.tone}><Dot tone={st.tone} />{st.label}</Chip>
                          <IcChev className="h-4 w-4 shrink-0 text-ink/30 transition-transform group-hover:translate-x-1 group-hover:text-royal" />
                        </button>
                      </li>
                    );
                  })}
                  {results.length === 0 && (
                    <li className="px-4 py-8 text-center text-sm text-ink/50">
                      Aucun dossier trouvé pour « {query} ». Vérifier l'orthographe ou saisir le n° de dossier.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {step === "dossier" && selected && (
            <div className="anim-fade-up border border-line bg-white">
              <div className="flex items-center justify-between border-b-2 border-navy px-5 py-4">
                <h3 className="font-display text-lg font-extrabold uppercase text-navy">Contrôle du dossier</h3>
                <button onClick={reset} className="font-mono text-[11px] font-bold uppercase tracking-wide text-ink/50 underline-offset-4 hover:text-crimson hover:underline cursor-pointer">
                  ← Autre personne
                </button>
              </div>
              <div className="grid gap-6 p-5 md:grid-cols-[1fr_1.2fr]">
                <div>
                  <div className="flex items-center gap-4">
                    <span className="flex h-16 w-16 items-center justify-center bg-navy font-display text-xl font-extrabold text-white">
                      {initials(selected)}
                    </span>
                    <div>
                      <p className="font-display text-xl font-black uppercase text-navy">
                        {selected.nom} <span className="font-body font-medium normal-case">{selected.prenom}</span>
                      </p>
                      <p className="font-mono text-[11.5px] text-ink/55">né(e) le {selected.naissance}</p>
                    </div>
                  </div>
                  <dl className="mt-5 space-y-2.5 text-[13.5px]">
                    {[
                      ["Dossier", selected.dossier],
                      ["Juge", selected.juge],
                      ["Cadence", selected.freqLabel],
                      ["Statut", ""],
                    ].map(([k, v]) => {
                      const st = statutDe(selected, records);
                      return (
                        <div key={k} className="flex items-baseline justify-between gap-4 border-b border-dashed border-line pb-2">
                          <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/45">{k}</dt>
                          <dd className="text-right font-medium text-navy">{v || <Chip tone={st.tone}><Dot tone={st.tone} />{st.label}</Chip>}</dd>
                        </div>
                      );
                    })}
                  </dl>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink/60">{statutDe(selected, records).detail}</p>
                </div>
                <div>
                  <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Obligations en vigueur</p>
                  <ul className="mt-2.5 space-y-2">
                    {selected.obligations.map((o) => (
                      <li key={o} className="flex gap-2.5 border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink/85">
                        <IcCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />{o}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Canal d'envoi du code de vérification</p>
                  <div className="mt-2.5 grid grid-cols-2 gap-3">
                    {(["SMS", "MAIL"] as Canal[]).map((c) => (
                      <button
                        key={c}
                        onClick={() => setCanal(c)}
                        className={`flex items-center gap-3 border-2 px-3.5 py-3 text-left transition-all cursor-pointer ${
                          canal === c ? "border-crimson bg-crimson/5" : "border-line bg-white hover:border-ink/30"
                        }`}
                      >
                        {c === "SMS" ? <IcSms className="h-5 w-5 text-crimson" /> : <IcMail className="h-5 w-5 text-crimson" />}
                        <span>
                          <span className="block font-display text-sm font-extrabold uppercase text-navy">{c === "SMS" ? "SMS" : "E-mail"}</span>
                          <span className="block truncate font-mono text-[10.5px] text-ink/55 max-w-[130px]">
                            {c === "SMS" ? maskTel(selected.tel) : maskMail(selected.email)}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => sendOtp()}
                    className="mt-5 flex w-full items-center justify-center gap-2.5 bg-crimson px-5 py-3.5 font-display text-[15px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-danger active:scale-[0.985] cursor-pointer"
                  >
                    <IcSend className="h-4.5 w-4.5" /> Envoyer le code de vérification
                  </button>
                  <p className="mt-2 text-center font-mono text-[10.5px] uppercase tracking-wide text-ink/40">
                    Code à usage unique · 5 min · 3 essais — l'agent ne voit jamais le code en clair
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === "otp" && selected && (
            <div className="anim-fade-up border border-line bg-white">
              <div className="flex items-center justify-between border-b-2 border-navy px-5 py-4">
                <h3 className="font-display text-lg font-extrabold uppercase text-navy">Vérification d'identité</h3>
                <span className={`font-mono text-[11px] font-bold uppercase tracking-wide ${otpStatus === "expiré" ? "text-danger" : "text-ok"}`}>
                  {otpStatus === "expiré" ? "Code expiré" : `Expire dans ${String(Math.floor(remaining / 60))}:${String(remaining % 60).padStart(2, "0")}`}
                </span>
              </div>
              <div className="p-5 sm:p-8">
                <p className="max-w-lg text-sm leading-relaxed text-ink/75">
                  Un code à 6 chiffres a été envoyé par <strong>{canal}</strong> à{" "}
                  <strong className="font-mono">{canal === "SMS" ? maskTel(selected.tel) : maskMail(selected.email)}</strong>. Demander à
                  la personne de le communiquer.
                </p>
                <div className={`mt-6 max-w-sm ${shake ? "anim-shake" : ""}`}>
                  <input
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    onKeyDown={(e) => e.key === "Enter" && otpInput.length === 6 && otpStatus !== "expiré" && verify()}
                    disabled={otpStatus === "expiré"}
                    inputMode="numeric"
                    autoFocus
                    placeholder="••••••"
                    className="w-full border-2 border-navy bg-paper/50 py-4 text-center font-mono text-4xl font-bold tracking-[0.5em] text-navy outline-none transition-colors placeholder:text-ink/20 focus:border-crimson focus:bg-white disabled:opacity-40"
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-[11px] text-ink/50">
                      Essais : <strong className={attempts ? "text-danger" : ""}>{attempts}/3</strong>
                    </span>
                    <span className="font-mono text-[11px] text-ink/50 flex items-center gap-1.5">
                      <IcClock className="h-3.5 w-3.5" /> {canal} simulé — voir panneau de droite
                    </span>
                  </div>
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={verify}
                    disabled={otpInput.length !== 6 || otpStatus === "expiré"}
                    className="flex items-center gap-2 bg-navy px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                  >
                    <IcCheck className="h-4 w-4" /> Vérifier le code
                  </button>
                  <button
                    onClick={() => sendOtp()}
                    className="border border-navy px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-navy transition-colors hover:bg-navy hover:text-white cursor-pointer"
                  >
                    Renvoyer un code
                  </button>
                  <button onClick={() => setStep("dossier")} className="px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-wide text-ink/50 underline-offset-4 hover:text-crimson hover:underline cursor-pointer">
                    Annuler
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === "signature" && selected && (
            <div className="anim-fade-up border border-line bg-white">
              <div className="flex items-center justify-between border-b-2 border-navy px-5 py-4">
                <h3 className="font-display text-lg font-extrabold uppercase text-navy">Signature de la personne contrôlée</h3>
                <Chip tone="ok"><IcCheck className="h-3 w-3" /> Identité vérifiée</Chip>
              </div>
              <div className="p-5">
                <p className="mb-4 text-sm text-ink/75">
                  <strong className="text-navy">{selected.prenom} {selected.nom}</strong> — faites signer dans le cadre ci-dessous,
                  puis validez le pointage. La signature sera scellée avec l'horodatage.
                </p>
                <SignaturePad onCapture={setSignature} onInkChange={setHasInk} />
                <button
                  onClick={finalize}
                  disabled={!hasInk}
                  className="mt-5 flex w-full items-center justify-center gap-2.5 bg-crimson px-5 py-4 font-display text-[15px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-danger active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                >
                  <IcStamp className="h-5 w-5" /> Valider, sceller & horodater le pointage
                </button>
              </div>
            </div>
          )}

          {step === "recap" && created && selected && (
            <div className="anim-fade-up">
              <div className="print-zone border border-line bg-white">
                <div className="trico h-[5px]" />
                <div className="relative px-6 py-6 sm:px-8">
                  <span className="anim-stamp pointer-events-none absolute right-6 top-6 border-[3px] border-ok/70 px-3 py-1.5 font-display text-sm font-black uppercase tracking-widest text-ok/80">
                    Enregistré
                  </span>
                  <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink/50">
                    Récépissé de pointage — contrôle judiciaire
                  </p>
                  <p className="mt-1 font-display text-2xl font-black uppercase text-navy">{created.ref}</p>
                  <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                    {[
                      ["Personne contrôlée", `${selected.prenom} ${selected.nom} — né(e) le ${selected.naissance}`],
                      ["Dossier", `${selected.dossier} · ${selected.juge}`],
                      ["Date & heure légales", fmtDateTime(created.dateISO)],
                      ["Horodatage ISO 8601", created.dateISO],
                      ["Agent vérificateur", created.agent],
                      ["Lieu de pointage", created.lieu],
                      ["Vérification d'identité", `Code OTP ${created.canal} confirmé`],
                      ["Empreinte SHA-256", created.hash.slice(0, 8) + "…" + created.hash.slice(-8)],
                    ].map(([k, v]) => (
                      <div key={k} className="border-b border-dashed border-line pb-2">
                        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45">{k}</p>
                        <p className="mt-0.5 break-all font-mono text-[13px] font-medium text-ink/90">{v}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45">Signature numérisée</p>
                      <img src={created.signature} alt="Signature" className="mt-1 h-16" />
                    </div>
                    <p className="max-w-xs text-[11.5px] leading-relaxed text-ink/55">
                      Ce pointage est inscrit au journal d'audit scellé de la plateforme PJC. Toute falsification est détectable par
                      comparaison d'empreinte (art. 441-1 C. pén.).
                    </p>
                  </div>
                </div>
              </div>
              <div className="no-print mt-4 flex flex-wrap gap-3">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2.5 bg-navy px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 active:scale-[0.985] cursor-pointer"
                >
                  <IcPrinter className="h-4.5 w-4.5" /> Imprimer le récépissé
                </button>
                <button
                  onClick={reset}
                  className="border border-navy px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-navy transition-colors hover:bg-navy hover:text-white cursor-pointer"
                >
                  Nouveau pointage
                </button>
              </div>
            </div>
          )}
        </div>

        {/* --------------------------- colonne latérale --------------------------- */}
        <aside className="mt-6 space-y-5 lg:mt-0">
          {/* simulateur de notification */}
          <div className="border border-line bg-white">
            <p className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Passerelle SMS / e-mail</span>
              <Chip tone="warn">Démo</Chip>
            </p>
            {sentAt && selected ? (
              <div className="p-4">
                <div className="border border-line bg-navy p-4 text-white">
                  <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
                    {canal === "SMS" ? <IcSms className="h-3.5 w-3.5" /> : <IcMail className="h-3.5 w-3.5" />}
                    {canal === "SMS" ? `SMS → ${maskTel(selected.tel)}` : `E-mail → ${maskMail(selected.email)}`}
                  </p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-white/80">
                    [PJC] Votre code de pointage :
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em] text-white">{otp}</p>
                  <p className="mt-2 text-[11px] text-white/55">Valable 5 min. Ne le communiquez qu'à l'agent présent.</p>
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wide text-ink/50">
                    <span>Statut : <strong className={otpStatus === "expiré" ? "text-danger" : otpStatus === "vérifié" ? "text-ok" : "text-royal"}>{otpStatus}</strong></span>
                    <span>{remaining}s</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-line">
                    <div
                      className={`h-full transition-all duration-1000 ease-linear ${otpStatus === "expiré" ? "bg-danger" : "bg-royal"}`}
                      style={{ width: `${(remaining / OTP_TTL) * 100}%` }}
                    />
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-ink/50">
                  En production, le code transite par la passerelle chiffrée et n'est jamais affiché côté agent.
                </p>
              </div>
            ) : (
              <p className="p-4 text-[12.5px] leading-relaxed text-ink/50">
                En attente d'envoi. Sélectionnez un dossier puis envoyez le code de vérification : la notification simulée s'affichera ici.
              </p>
            )}
          </div>

          {/* journal de session */}
          <div className="border border-line bg-white">
            <p className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Journal de session</span>
              <Chip tone="ink">{session.length} ptg</Chip>
            </p>
            {session.length ? (
              <ul className="divide-y divide-line">
                {session.map((r) => {
                  const p = PERSONNES.find((x) => x.id === r.personneId);
                  return (
                    <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                      <IcCheck className="h-4 w-4 shrink-0 text-ok" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-navy">{p ? `${p.nom} ${p.prenom}` : r.personneId}</p>
                        <p className="font-mono text-[10.5px] text-ink/50">{r.ref} · {fmtHeure(r.dateISO)}</p>
                      </div>
                      <Chip tone="royal">{r.canal}</Chip>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-5 text-center text-[12.5px] text-ink/45">Aucun pointage cette session.</p>
            )}
          </div>

          {/* mémo procédure */}
          <div className="border border-line bg-navy p-4 text-white">
            <p className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/55">
              <IcUser className="h-3.5 w-3.5 text-flagred" /> Mémo agent
            </p>
            <ul className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-white/80">
              <li className="flex gap-2"><span className="font-mono text-flagred">1.</span> Contrôler le titre d'identité présenté.</li>
              <li className="flex gap-2"><span className="font-mono text-flagred">2.</span> Vérifier la cadence et le jour de pointage.</li>
              <li className="flex gap-2"><span className="font-mono text-flagred">3.</span> En cas d'absence de réseau : procédure dégradée, double visa.</li>
            </ul>
            <p className="mt-3 border-t border-white/15 pt-2.5 font-mono text-[10.5px] text-white/45">{lastRefNote(records)}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
