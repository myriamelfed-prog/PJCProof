import type { Personne, Pointage } from "../data";
import { fmtDateTime } from "../data";
import { IcPrinter, IcScale, IcX } from "./ui";

interface Props {
  p: Personne;
  r: Pointage;
  titre?: string;
  sousTitre?: string;
  onFermer?: () => void;
}

/**
 * Récépissé / attestation officielle de pointage (EX-TER-06, EX-PPS-03).
 * La classe `print-zone` isole ce bloc à l'impression.
 */
export default function Recu({ p, r, titre = "Récépissé de pointage", sousTitre, onFermer }: Props) {
  const scelle = r.statut === "Validé";
  const Field = ({ k, v, mono = false }: { k: string; v: string; mono?: boolean }) => (
    <div className="border-b border-dashed border-line py-1.5">
      <dt className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink/45">{k}</dt>
      <dd className={`mt-0.5 text-[12.5px] font-medium text-ink/95 ${mono ? "font-mono text-[11.5px]" : ""}`}>{v}</dd>
    </div>
  );

  return (
    <div className="print-zone relative max-w-2xl bg-white text-ink shadow-[0_24px_60px_rgba(12,23,35,0.35)]">
      <div className="trico h-[5px]" />
      <div className="px-7 py-6 sm:px-9">
        {/* en-tête officiel */}
        <header className="flex items-start justify-between gap-6 border-b-2 border-navy pb-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-navy">
              <IcScale className="h-6 w-6 text-white" />
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink/50">République française — Ministère de la justice</p>
              <h1 className="font-display text-xl font-black uppercase tracking-tight text-navy sm:text-2xl">{titre}</h1>
              {sousTitre && <p className="mt-0.5 text-[11.5px] text-ink/60">{sousTitre}</p>}
            </div>
          </div>
          <span
            className={`anim-stamp mt-1 shrink-0 border-[3px] px-3.5 py-2 text-center font-display text-[12px] font-black uppercase leading-tight ${
              scelle ? "border-ok text-ok" : "border-warn text-warn"
            }`}
          >
            {scelle ? (
              <>Enregistré<br />PJC</>
            ) : (
              <>Capture<br />locale</>
            )}
          </span>
        </header>

        {/* référence + personne */}
        <div className="mt-5 grid gap-x-8 sm:grid-cols-2">
          <dl>
            <Field k="Référence du pointage" v={r.ref} mono />
            <Field k="Personne contrôlée" v={`${p.nom} ${p.prenom}`} />
            <Field k="Née le" v={p.naissance} mono />
            <Field k="Dossier / ordonnance" v={p.dossier} mono />
            <Field k="Juge rapporteur" v={p.juge} />
          </dl>
          <dl>
            <Field k="Date & heure légales" v={fmtDateTime(r.dateISO)} mono />
            <Field k="Horodatage ISO 8601 (UTC)" v={r.dateISO} mono />
            <Field k="Lieu de pointage" v={r.lieu} />
            <Field k="Agent vérificateur" v={r.agent} />
            <Field k="Canal de vérification" v={`${r.canal} — code à usage unique confirmé`} />
          </dl>
        </div>

        {/* signature + scellement */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="border border-line p-3.5">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink/45">Signature de l'intéressé(e)</p>
            <img src={r.signature} alt="Signature numérisée" className="mt-1 h-14" />
            <p className="mt-1 text-[10.5px] text-ink/50">Recueillie en présence de l'agent — image numérisée, non biométrique.</p>
          </div>
          <div className="border border-line bg-paper/60 p-3.5">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink/45">
              {scelle ? "Scellement — empreinte SHA-256" : "Scellement différé (EX-TER-07)"}
            </p>
            <p className="mt-1.5 break-all font-mono text-[11px] leading-relaxed text-navy">
              {scelle ? r.hash : "EN ATTENTE — capture hors ligne, scellement à la resynchronisation"}
            </p>
            <p className="mt-1.5 text-[10.5px] text-ink/50">
              {scelle
                ? "Inscrite au journal d'audit scellé (EX-ADM-02) — opposable en cas de contestation."
                : "Le pointage sera scellé automatiquement au retour du réseau de service."}
            </p>
          </div>
        </div>

        <footer className="mt-5 flex items-end justify-between gap-4 border-t border-line pt-4">
          <p className="max-w-[340px] text-[10px] leading-relaxed text-ink/45">
            Document généré par la plateforme PJC. L'authenticité de ce pointage peut être vérifiée à tout moment par comparaison de
            l'empreinte avec le journal d'audit de la juridiction.
          </p>
          <div className="text-right">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-ink/45">L'agent vérificateur</p>
            <p className="mt-4 border-t border-dotted border-ink/40 pt-1 font-mono text-[11px] font-semibold text-navy">{r.agent}</p>
          </div>
        </footer>
      </div>

      {onFermer && (
        <div className="no-print flex items-center justify-end gap-2.5 border-t border-line bg-paper/70 px-5 py-3.5">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-navy px-4 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-white transition-all hover:bg-navy2 active:scale-[0.98] cursor-pointer"
          >
            <IcPrinter className="h-4 w-4" /> Imprimer / PDF
          </button>
          <button
            onClick={onFermer}
            className="flex items-center gap-2 border border-line px-4 py-2.5 font-display text-[12.5px] font-extrabold uppercase tracking-wide text-ink/70 transition-colors hover:border-crimson hover:text-crimson cursor-pointer"
          >
            <IcX className="h-4 w-4" /> Fermer
          </button>
        </div>
      )}
    </div>
  );
}
