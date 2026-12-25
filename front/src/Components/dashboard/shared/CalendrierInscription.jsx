import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, MapPin } from "lucide-react";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const navBtn =
  "inline-flex items-center justify-center rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] transition hover:border-[#2A6B59]";

const debutJour = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const memeJour = (a, b) => a.getTime() === b.getTime();
const fmt = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—";

// Un évènement de plusieurs jours apparaît sur chacun de ses jours.
function couvre(e, jour) {
  if (!e.dateDebut) return false;
  const debut = debutJour(new Date(e.dateDebut));
  const fin = debutJour(new Date(e.dateFin || e.dateDebut));
  return jour >= debut && jour <= fin;
}

export default function CalendrierInscriptions({ evenements, onDetails }) {
  const aujourdhui = debutJour(new Date());
  const [mois, setMois] = useState(() => new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1));
  const [jourChoisi, setJourChoisi] = useState(null);

  const inscrits = useMemo(
    () =>
      evenements
        .filter((e) => e.isInscrit && e.statut === "accepte")
        .sort((a, b) => new Date(a.dateDebut) - new Date(b.dateDebut)),
    [evenements]
  );

  const annee = mois.getFullYear();
  const numMois = mois.getMonth();
  const decalage = (mois.getDay() + 6) % 7; // semaine commençant le lundi
  const nbJours = new Date(annee, numMois + 1, 0).getDate();
  const cases = [
    ...Array(decalage).fill(null),
    ...Array.from({ length: nbJours }, (_, i) => new Date(annee, numMois, i + 1)),
  ];

  const finMois = new Date(annee, numMois, nbJours);
  const liste = jourChoisi
    ? inscrits.filter((e) => couvre(e, jourChoisi))
    : inscrits.filter(
        (e) =>
          debutJour(new Date(e.dateDebut)) <= finMois &&
          debutJour(new Date(e.dateFin || e.dateDebut)) >= mois
      );

  const changerMois = (delta) => {
    setMois(new Date(annee, numMois + delta, 1));
    setJourChoisi(null);
  };

  const allerA = (date) => {
    const jour = debutJour(date);
    setMois(new Date(jour.getFullYear(), jour.getMonth(), 1));
    setJourChoisi(jour);
  };

  const prochain = inscrits.find((e) => new Date(e.dateFin || e.dateDebut) >= new Date());

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-[#E6E1D5] bg-white p-3 shadow-sm sm:p-5 lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold capitalize text-[#0F3D3E]">
            {mois.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
          </h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => changerMois(-1)} aria-label="Mois précédent" className={navBtn}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" onClick={() => allerA(aujourdhui)} className={navBtn}>
              Aujourd&apos;hui
            </button>
            <button type="button" onClick={() => changerMois(1)} aria-label="Mois suivant" className={navBtn}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {JOURS.map((j) => (
            <div key={j} className="py-1 text-center text-xs font-semibold text-[#737873]">{j}</div>
          ))}
          {cases.map((jour, i) => {
            if (!jour) return <div key={`vide-${i}`} />;
            const duJour = inscrits.filter((e) => couvre(e, jour));
            const choisi = jourChoisi && memeJour(jour, jourChoisi);
            return (
              <button key={jour.getDate()} type="button" onClick={() => setJourChoisi(choisi ? null : jour)}
                aria-label={`${jour.toLocaleDateString("fr-FR")}, ${duJour.length} évènement(s)`}
                className={`flex min-h-16 min-w-0 flex-col items-stretch gap-1 rounded-lg border p-1 text-left transition sm:min-h-24 ${
                  choisi ? "border-[#0F3D3E] bg-[#EBF3F0]" : "border-[#E6E1D5] hover:border-[#2A6B59]"
                }`}>
                <span className={`self-end text-xs font-semibold ${
                  memeJour(jour, aujourdhui) ? "rounded-full bg-[#D4AF37] px-1.5 text-white" : "text-[#0F3D3E]"
                }`}>
                  {jour.getDate()}
                </span>
                {duJour.slice(0, 2).map((e) => (
                  <span key={e.id} title={e.titre}
                    className="block truncate rounded bg-[#2A6B59] px-1 py-0.5 text-[10px] font-medium text-white sm:text-xs">
                    {e.titre}
                  </span>
                ))}
                {duJour.length > 2 && <span className="text-[10px] text-[#737873]">+{duJour.length - 2}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <aside className="rounded-2xl border border-[#E6E1D5] bg-white p-5 shadow-sm">
        <h3 className="mb-3 font-serif text-lg font-semibold text-[#0F3D3E]">
          {jourChoisi ? `Le ${jourChoisi.toLocaleDateString("fr-FR")}` : "Ce mois-ci"}
        </h3>

        {liste.length === 0 && (
          <p className="text-sm text-[#737873]">
            {inscrits.length === 0 ? "Vous n'êtes inscrit à aucun évènement." : "Aucun évènement sur cette période."}
          </p>
        )}

        <ul className="space-y-3">
          {liste.map((e) => (
            <li key={e.id} className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-3 text-sm text-[#4A4D4A]">
              <p className="font-semibold text-[#0F3D3E]">{e.titre}</p>
              <p className="mt-1 flex items-start gap-2">
                <Clock size={14} className="mt-0.5 shrink-0 text-[#2A6B59]" />
                {fmt(e.dateDebut)} → {fmt(e.dateFin)}
              </p>
              <p className="mt-1 flex items-start gap-2">
                <MapPin size={14} className="mt-0.5 shrink-0 text-[#2A6B59]" /> {e.localisation}
              </p>
              {onDetails && (
                <button type="button" onClick={() => onDetails(e)} className="mt-2 font-semibold text-[#2A6B59] underline">
                  Voir les détails
                </button>
              )}
            </li>
          ))}
        </ul>

        {prochain && (
          <button type="button" onClick={() => allerA(new Date(prochain.dateDebut))} className={`${navBtn} mt-4 w-full`}>
            Aller au prochain évènement
          </button>
        )}
      </aside>
    </div>
  );
}