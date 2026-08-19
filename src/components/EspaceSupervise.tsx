import { useEffect, useMemo, useState } from "react";
import {
  countdown, dernierPointage, echeancesMois, enroleDe, fmtDate, fmtDateTime, fmtHeure, fmtTaille, initials, isSameDay,
  loadDocs, loadEnrolements, maskMail, maskTel, prochainesEcheances, prochainPointage, statutDe,
  type Canal, type Personne, type Pointage,
} from "../data";
import type { AuditRole } from "../audit";
import Recu from "./Recu";
import { Chip, Dot, IcAlert, IcBell, IcCalendar, IcCheck, IcChevL, IcChevR, IcClock, IcMail, IcPrinter, IcSms, IcUser } from "./ui";

interface Props {
  records: Pointage[];
  personnes: Personne[];
  log: (action: string, detail: string, actor: string, role: AuditRole) => void;
  notify: (msg: string, tone?: "ok" | "err" | "info") => void;
}

export default function EspaceSupervise({ records, personnes, log, notify }: Props) {
  const [pid, setPid] = useState(personnes[0]?.id ?? "");
  const [, setTick] = useState(0);
  const [mois, setMois] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [canalRappel, setCanalRappel] = useState<Canal>(() => {
    const v = localStorage.getItem("pjc-rappel-canal");
    return v === "MAIL" ? "MAIL" : "SMS";
  });
  const [rappelTest, setRappelTest] = useState<string | null>(null);
  const [attestation, setAttestation] = useState<Pointage | null>(null);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const p = useMemo(() => personnes.find((x) => x.id === pid) ?? personnes[0], [personnes, pid]);
  if (!p) return null;

  const st = statutDe(p, records);
  const next = prochainPointage(p, records);
  const cd = countdown(next);
  const hist = records
    .filter((r) => r.personneId === p.id)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  const last = dernierPointage(p, records);

  /* espace documentaire + enrôlement (EX-TER-08/09) */
  const docs = loadDocs().filter((d) => d.personneId === p.id);
  const enr = enroleDe(p.id, loadEnrolements());

  /* calendrier */
  const echeances = echeancesMois(p, records, mois.y, mois.m);
  const joursPointes = hist.map((r) => new Date(r.dateISO));
  const premierJour = (new Date(mois.y, mois.m, 1).getDay() + 6) % 7; // lundi = 0
  const nbJours = new Date(mois.y, mois.m + 1, 0).getDate();
  const moisLabel = new Date(mois.y, mois.m, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const naviguer = (delta: number) => {
    const d = new Date(mois.y, mois.m + delta, 1);
    setMois({ y: d.getFullYear(), m: d.getMonth() });
  };
  const estEcheance = (day: number) => echeances.some((e) => e.getDate() === day);
  const estPointe = (day: number) => joursPointes.some((d) => d.getDate() === day && d.getMonth() === mois.m && d.getFullYear() === mois.y);
  const auj = new Date();

  /* rappels */
  const prochaines = prochainesEcheances(p, records, 3);
  const contact = canalRappel === "SMS" ? maskTel(p.tel) : maskMail(p.email);
  const envoyerRappelTest = () => {
    const d = prochaines[0];
    const veille = new Date(d); veille.setDate(veille.getDate() - 1);
    const msg = `PJC — Rappel : votre pointage est prévu le ${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} avant 18h00, ${p.freqLabel.toLowerCase()}. Munissez-vous d'une pièce d'identité.`;
    setRappelTest(msg);
    log("RAPPEL_TEST", `Rappel J-1 simulé (${canalRappel}) pour ${p.nom} ${p.prenom} — échéance du ${d.toLocaleDateString("fr-FR")}`, "portail-supervisé", "PPSMJ");
    notify(`Rappel J-1 simulé envoyé par ${canalRappel === "SMS" ? "SMS" : "e-mail"}`, "ok");
  };
  const changerCanal = (c: Canal) => {
    setCanalRappel(c);
    localStorage.setItem("pjc-rappel-canal", c);
  };

  const big = "font-display text-4xl sm:text-5xl font-black tabular-nums text-white";
  const small = "mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/50";

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="rv is-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-royal">
            <IcUser className="w-4 h-4 text-crimson" /> Espace personnel — personne placée sous contrôle judiciaire
          </p>
          <h2 className="mt-1 font-display text-3xl font-black uppercase tracking-tight text-navy">Mes pointages</h2>
        </div>
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/50">Profil de démonstration</span>
          <select
            value={p.id}
            onChange={(e) => { setPid(e.target.value); setAttestation(null); }}
            className="border border-line bg-white px-3 py-2 text-sm font-medium text-navy outline-none focus:border-royal cursor-pointer"
          >
            {personnes.map((x) => (
              <option key={x.id} value={x.id}>{x.nom} {x.prenom} — {x.dossier}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* compte à rebours */}
        <div className="relative overflow-hidden bg-navy text-white">
          <div className="trico absolute inset-x-0 top-0 h-[4px]" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "repeating-linear-gradient(-45deg, transparent 0 26px, rgba(255,255,255,0.3) 26px 27px)" }} />
          <div className="relative p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center bg-white/10 font-display text-lg font-extrabold">{initials(p)}</span>
                <div>
                  <p className="font-display text-xl font-black uppercase">{p.nom} {p.prenom}</p>
                  <p className="font-mono text-[11px] text-white/55">{p.dossier} · {p.freqLabel}</p>
                </div>
              </div>
              <Chip tone={st.tone}><Dot tone={st.tone} />{st.label}</Chip>
            </div>
            <p className="mt-7 flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/55">
              <IcCalendar className="h-4 w-4 text-flagred" /> Prochain pointage — {next.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}, avant 18h00
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:gap-4">
              {[[cd.d, "jours"], [cd.h, "heures"], [cd.m, "minutes"], [cd.s, "secondes"]].map(([v, l], i) => (
                <div key={l as string} className="border border-white/15 bg-white/5 px-2 py-3 text-center">
                  <p className={`${big} ${i === 3 ? "text-flagred" : ""}`}>{String(v).padStart(2, "0")}</p>
                  <p className={small}>{l}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12.5px] leading-relaxed text-white/65">
              Présentez-vous muni(e) d'une pièce d'identité. Un code de vérification vous sera envoyé par{" "}
              <strong className="text-white">SMS ou e-mail</strong> sur le contact enregistré au dossier :{" "}
              <span className="font-mono text-white/85">{p.tel}</span>.
            </p>
            {last && (
              <p className="mt-3 border-t border-white/15 pt-3 font-mono text-[11px] text-white/55">
                Dernier pointage : {fmtDateTime(last.dateISO)} — {last.lieu} · réf. {last.ref}
              </p>
            )}
          </div>
        </div>

        {/* obligations + contact greffe */}
        <div className="space-y-5">
          <div className="border border-line bg-white">
            <p className="border-b border-line px-5 py-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">Obligations fixées par ordonnance</p>
            <ul className="divide-y divide-line">
              {p.obligations.map((o) => (
                <li key={o} className="flex gap-3 px-5 py-3 text-[13.5px] text-ink/85 transition-colors hover:bg-ok/[0.04]">
                  <IcCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />{o}
                </li>
              ))}
            </ul>
          </div>
          <div className="border border-warn/40 border-l-4 border-l-warn bg-warn/5 px-5 py-4">
            <p className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-warn">
              <IcAlert className="h-4 w-4" /> En cas d'impossibilité
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink/80">
              Tout empêchement (hospitalisation, convocation, force majeure) doit être signalé <strong>avant</strong> l'échéance au
              greffe du juge des libertés et de la détention, justificatif à l'appui.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12px] text-navy">
              <span className="inline-flex items-center gap-1.5"><IcMail className="h-3.5 w-3.5 text-royal" /> greffe-jld.tj-bordeaux@justice.fr</span>
              <span className="inline-flex items-center gap-1.5"><IcSms className="h-3.5 w-3.5 text-royal" /> 05 47 33 •• ••</span>
            </div>
          </div>
        </div>
      </div>

      {/* calendrier + rappels */}
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h3 className="font-display text-base font-extrabold uppercase text-navy">Calendrier des pointages (EX-PPS-01)</h3>
            <div className="flex items-center gap-1">
              <button onClick={() => naviguer(-1)} aria-label="Mois précédent" className="flex h-9 w-9 items-center justify-center border border-line text-ink/60 transition-colors hover:border-royal hover:text-royal cursor-pointer"><IcChevL className="h-4 w-4" /></button>
              <span className="min-w-[150px] text-center font-display text-sm font-extrabold uppercase text-navy">{moisLabel}</span>
              <button onClick={() => naviguer(1)} aria-label="Mois suivant" className="flex h-9 w-9 items-center justify-center border border-line text-ink/60 transition-colors hover:border-royal hover:text-royal cursor-pointer"><IcChevR className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="grid grid-cols-7 gap-1 text-center">
              {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
                <span key={d} className="pb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink/40">{d}</span>
              ))}
              {Array.from({ length: premierJour }).map((_, i) => <span key={`v${i}`} />)}
              {Array.from({ length: nbJours }).map((_, i) => {
                const day = i + 1;
                const pointe = estPointe(day);
                const ech = estEcheance(day) && !pointe;
                const today = isSameDay(new Date(mois.y, mois.m, day), auj);
                const passee = new Date(mois.y, mois.m, day) < new Date(auj.getFullYear(), auj.getMonth(), auj.getDate());
                return (
                  <div
                    key={day}
                    title={pointe ? "Pointage effectué" : ech ? "Échéance prévue" : undefined}
                    className={`relative flex h-12 flex-col items-center justify-center border text-sm transition-colors sm:h-14 ${
                      pointe ? "border-ok/50 bg-ok/10 font-bold text-ok"
                        : ech ? (passee ? "border-danger/50 bg-danger/5 font-bold text-danger" : "border-royal/50 bg-royal/5 font-bold text-royal")
                          : "border-line/70 text-ink/60 hover:bg-paper/70"
                    } ${today ? "ring-2 ring-crimson ring-inset" : ""}`}
                  >
                    {day}
                    {pointe && <IcCheck className="absolute bottom-1 h-3 w-3" />}
                    {ech && <span className={`absolute bottom-1.5 h-1.5 w-1.5 rotate-45 ${passee ? "bg-danger" : "bg-royal"}`} />}
                  </div>
                );
              })}
            </div>
            <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-3 font-mono text-[10.5px] uppercase tracking-wide text-ink/50">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-ok" /> Effectué</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rotate-45 bg-royal" /> Échéance à venir</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rotate-45 bg-danger" /> Échéance dépassée</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 border-2 border-crimson" /> Aujourd'hui</span>
            </div>
          </div>
        </div>

        {/* rappels automatiques */}
        <div className="border border-line bg-white">
          <p className="flex items-center gap-2 border-b border-line px-5 py-3.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">
            <IcBell className="h-4 w-4 text-crimson" /> Rappels automatiques J-1 (EX-PPS-02)
          </p>
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink/45">Canal préféré :</span>
              {(["SMS", "MAIL"] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => changerCanal(c)}
                  className={`flex min-h-[36px] items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-all cursor-pointer ${
                    canalRappel === c ? "border-navy bg-navy text-white" : "border-line text-ink/55 hover:border-royal hover:text-royal"
                  }`}
                >
                  {c === "SMS" ? <IcSms className="h-3.5 w-3.5" /> : <IcMail className="h-3.5 w-3.5" />} {c === "SMS" ? "SMS" : "E-mail"}
                </button>
              ))}
              <span className="ml-auto font-mono text-[11px] text-ink/50">{contact}</span>
            </div>
            <ul className="space-y-2">
              {prochaines.map((d, i) => {
                const veille = new Date(d); veille.setDate(veille.getDate() - 1);
                return (
                  <li key={i} className="flex items-center justify-between gap-3 border border-line bg-paper/50 px-3.5 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold text-navy">Échéance du {d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</p>
                      <p className="font-mono text-[10.5px] text-ink/50">Rappel programmé le {veille.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} à 18h00</p>
                    </div>
                    <Chip tone="royal">{canalRappel === "SMS" ? "SMS" : "MAIL"}</Chip>
                  </li>
                );
              })}
            </ul>
            <button onClick={envoyerRappelTest} className="flex min-h-[44px] w-full items-center justify-center gap-2 border border-royal/60 px-4 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-royal transition-all hover:bg-royal hover:text-white active:scale-[0.985] cursor-pointer">
              <IcBell className="h-4 w-4" /> Envoyer un rappel test maintenant
            </button>
            {rappelTest && (
              <div className="anim-fade-up border border-line bg-paper/70 p-3.5">
                <p className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink/45">
                  {canalRappel === "SMS" ? <IcSms className="h-3.5 w-3.5 text-royal" /> : <IcMail className="h-3.5 w-3.5 text-royal" />}
                  Aperçu du message reçu {canalRappel === "SMS" ? "par SMS" : "par e-mail"}
                </p>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink/80">{rappelTest}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* espace documentaire (EX-TER-08) */}
      <div className="mt-6 border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <h3 className="font-display text-base font-extrabold uppercase text-navy">Mes documents</h3>
          <div className="flex flex-wrap gap-2">
            <Chip tone={enr?.telOk ? "ok" : "ink"}><IcSms className="h-3 w-3" /> Téléphone {enr?.telOk ? "vérifié" : "non vérifié"}</Chip>
            <Chip tone={enr?.mailOk ? "ok" : "ink"}><IcMail className="h-3 w-3" /> E-mail {enr?.mailOk ? "vérifié" : "non vérifié"}</Chip>
            {enr?.sigNumerique && (
              <Chip tone={enr.repliManuscrit ? "warn" : "royal"}>
                <IcCheck className="h-3 w-3" /> Signature {enr.repliManuscrit ? "manuscrite (repli)" : "numérique"}
              </Chip>
            )}
          </div>
        </div>
        {docs.length ? (
          <ul>
            {docs.map((d, i) => (
              <li key={d.id} className={`flex flex-wrap items-center gap-x-5 gap-y-1.5 px-5 py-3.5 transition-colors hover:bg-royal/[0.04] ${i !== docs.length - 1 ? "border-b border-line" : ""}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-royal/10"><IcCalendar className="h-4.5 w-4.5 text-royal" /></span>
                <div className="min-w-[200px] flex-1">
                  <p className="text-sm font-semibold text-navy">{d.nomFichier}</p>
                  <p className="font-mono text-[10.5px] text-ink/50">{d.type} · {fmtTaille(d.taille)} · déposé le {fmtDateTime(d.dateISO)} par {d.uploadePar}</p>
                </div>
                <span className="font-mono text-[10.5px] text-ink/40">empreinte {d.empreinte.slice(0, 10)}…</span>
                <a
                  href={d.dataUrl}
                  download={d.nomFichier}
                  onClick={() => log("DOCUMENT_TELECHARGE", `« ${d.nomFichier} » téléchargé depuis l'espace supervisé (${p.dossier})`, `${p.prenom} ${p.nom}`, "PPSMJ")}
                  className="flex items-center gap-1.5 border border-line px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-wide text-navy transition-colors hover:border-royal hover:text-royal"
                >
                  <IcPrinter className="h-3.5 w-3.5" /> Télécharger
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-ink/50">
            Aucun document dans votre espace. {enr ? "" : "Votre première visite au poste de pointage permettra à l'agent d'y déposer l'ordonnance de contrôle judiciaire (EX-TER-08)."}
          </p>
        )}
        {enr?.sigNumerique && (
          <div className="border-t border-line px-5 py-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink/45">Votre signature enregistrée lors de la première visite</p>
            <div className="mt-2 inline-block border border-line bg-white p-2.5">
              <img src={enr.sigNumerique} alt="Signature enregistrée" className="h-14" />
            </div>
          </div>
        )}
      </div>

      {/* historique */}
      <div className="mt-6 border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h3 className="font-display text-base font-extrabold uppercase text-navy">Historique des pointages</h3>
          <Chip tone="ink">{hist.length} pointage{hist.length > 1 ? "s" : ""}</Chip>
        </div>
        {hist.length ? (
          <ul>
            {hist.map((r, i) => (
              <li key={r.id} className={`relative flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-royal/[0.04] ${i !== hist.length - 1 ? "border-b border-line" : ""}`}>
                <span className={`absolute left-0 top-0 h-full w-[3px] ${r.statut === "Validé" ? "bg-ok" : "bg-warn"}`} />
                <span className="flex h-10 w-10 items-center justify-center border border-line bg-paper/70">
                  <IcClock className="h-4.5 w-4.5 text-royal" />
                </span>
                <div className="min-w-[170px]">
                  <p className="text-sm font-semibold text-navy">{fmtDate(r.dateISO)}</p>
                  <p className="font-mono text-[11px] text-ink/50">{fmtHeure(r.dateISO)} · {r.ref}</p>
                </div>
                <p className="min-w-0 flex-1 truncate text-[12.5px] text-ink/65">{r.lieu} — {r.agent}</p>
                <Chip tone="royal">{r.canal}</Chip>
                {r.statut === "Validé"
                  ? <Chip tone="ok"><IcCheck className="h-3 w-3" /> Scellé & horodaté</Chip>
                  : <Chip tone="warn"><span className="pulse-dot h-1.5 w-1.5 bg-warn" /> Scellement en cours</Chip>}
                <button
                  onClick={() => setAttestation(r)}
                  className="flex min-h-[38px] items-center gap-1.5 border border-line px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wide text-navy transition-colors hover:border-crimson hover:text-crimson cursor-pointer"
                  title="Télécharger l'attestation signée et horodatée (EX-PPS-03)"
                >
                  <IcPrinter className="h-3.5 w-3.5" /> Attestation
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-ink/50">
            Aucun pointage enregistré pour le moment. Le premier pointage est à effectuer selon la cadence fixée par l'ordonnance.
          </p>
        )}
      </div>

      <p className="mt-5 text-center font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink/40">
        Vos justificatifs sont conservés 2 ans après la fin de la mesure, puis purgés (RGPD — registre PJC-04)
      </p>

      {/* modale attestation */}
      {attestation && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy/60 p-4 sm:p-8" role="dialog" aria-modal="true">
          <div className="anim-fade-up w-full max-w-2xl">
            <Recu
              p={p}
              r={attestation}
              titre="Attestation de pointage"
              sousTitre="Justificatif signé et horodaté — opposable (EX-PPS-03)"
              onFermer={() => setAttestation(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
