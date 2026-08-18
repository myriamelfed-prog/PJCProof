import { useEffect, useMemo, useState } from "react";
import {
  countdown, dernierPointage, fmtDate, fmtDateTime, fmtHeure, initials, prochainPointage, statutDe,
  type Personne, type Pointage,
} from "../data";
import { Chip, Dot, IcAlert, IcCalendar, IcCheck, IcClock, IcMail, IcSms, IcUser } from "./ui";

interface Props {
  records: Pointage[];
  personnes: Personne[];
}

export default function EspaceSupervise({ records, personnes }: Props) {
  const [pid, setPid] = useState(personnes[0]?.id ?? "");
  const [, setTick] = useState(0);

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
            onChange={(e) => setPid(e.target.value)}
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
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{ backgroundImage: "repeating-linear-gradient(-45deg, transparent 0 26px, rgba(255,255,255,0.3) 26px 27px)" }}
          />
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
              {[
                [cd.d, "jours"],
                [cd.h, "heures"],
                [cd.m, "minutes"],
                [cd.s, "secondes"],
              ].map(([v, l], i) => (
                <div key={l} className="border border-white/15 bg-white/5 px-2 py-3 text-center">
                  <p className={`${big} ${i === 3 ? "text-flagred" : ""}`}>{String(v).padStart(2, "0")}</p>
                  <p className={small}>{l}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12.5px] leading-relaxed text-white/65">
              Présentez-vous muni(e) d'une pièce d'identité. Un code de vérification vous sera envoyé par{" "}
              <strong className="text-white">{p.email ? "SMS ou e-mail" : "SMS"}</strong> sur le contact enregistré au dossier :{" "}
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
            <p className="border-b border-line px-5 py-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink/55">
              Obligations fixées par ordonnance
            </p>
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

      {/* historique */}
      <div className="mt-6 border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h3 className="font-display text-base font-extrabold uppercase text-navy">Historique des pointages</h3>
          <Chip tone="ink">{hist.length} pointage{hist.length > 1 ? "s" : ""}</Chip>
        </div>
        {hist.length ? (
          <ul>
            {hist.map((r, i) => (
              <li key={r.id} className={`relative flex flex-wrap items-center gap-x-5 gap-y-1.5 px-5 py-3.5 transition-colors hover:bg-royal/[0.04] ${i !== hist.length - 1 ? "border-b border-line" : ""}`}>
                <span className="absolute left-0 top-0 h-full w-[3px] bg-ok" />
                <span className="flex h-10 w-10 items-center justify-center border border-line bg-paper/70">
                  <IcClock className="h-4.5 w-4.5 text-royal" />
                </span>
                <div className="min-w-[180px]">
                  <p className="text-sm font-semibold text-navy">{fmtDate(r.dateISO)}</p>
                  <p className="font-mono text-[11px] text-ink/50">{fmtHeure(r.dateISO)} · {r.ref}</p>
                </div>
                <p className="flex-1 text-[12.5px] text-ink/65 truncate">{r.lieu} — {r.agent}</p>
                <Chip tone="royal">{r.canal}</Chip>
                <Chip tone="ok"><IcCheck className="h-3 w-3" /> Scellé & horodaté</Chip>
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
    </div>
  );
}
