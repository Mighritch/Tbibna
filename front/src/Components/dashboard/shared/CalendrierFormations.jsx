import { useState } from "react";
import { ChevronLeft, ChevronRight, Calendar, Clock } from "lucide-react";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const navBtn =
  "inline-flex items-center justify-center rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#F3EFE6]";

// Lit uniquement la partie AAAA-MM-JJ pour éviter un décalage d'un jour lié au fuseau horaire.
const jourDe = (v) => (v ? new Date(`${String(v).slice(0, 10)}T00:00:00`) : null);
const debutDe = (f) => jourDe(f.dateDebut || f.dateFin);
const finDe = (f) => jourDe(f.dateFin || f.dateDebut);
const heure = (v) => (v ? String(v).slice(0, 5) : "?");
const couvre = (f, jour) => Boolean(debutDe(f)) && jour >= debutDe(f) && jour <= finDe(f);

export default function CalendrierFormations({ formations, onDetails }) {
  const maintenant = new Date();
  const aujourdhui = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const [mois, setMois] = useState(() => new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1));
  const [jourChoisi, setJourChoisi] = useState(null);

  const inscrites = formations.filter((f) => f.isInscrit && (!f.statut || f.statut === "acceptee"));
  const datees = inscrites.filter(debutDe).sort((a, b) => debutDe(a) - debutDe(b));
  const sansDate = inscrites.filter((f) => !debutDe(f));

  const annee = mois.getFullYear();
  const numMois = mois.getMonth();
  const nbJours = new Date(annee, numMois + 1, 0).getDate();
  const finMois = new Date(annee, numMois, nbJours);
  const cases = [
    ...Array((mois.getDay() + 6) % 7).fill(null), // semaine commençant le lundi
    ...Array.from({ length: nbJours }, (_, i) => new Date(annee, numMois, i + 1)),
  ];

  const liste = jourChoisi
    ? datees.filter((f) => couvre(f, jourChoisi))
    : datees.filter((f) => debutDe(f) <= finMois && finDe(f) >= mois);
  const prochaine = datees.find((f) => finDe(f) >= aujourdhui);

  const changerMois = (delta) => {
    setMois(new Date(annee, numMois + delta, 1));
    setJourChoisi(null);
  };
  const allerA = (jour) => {
    setMois(new Date(jour.getFullYear(), jour.getMonth(), 1));
    setJourChoisi(jour);
  };

  const carte = (f) => (
    <li key={f.id} className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-3 text-sm text-[#4A4D4A]">
      <p className="font-semibold text-[#0F3D3E]">{f.titre}</p>
      {debutDe(f) && (
        <p className="mt-1 flex items-center gap-2">
          <Calendar size={14} className="shrink-0 text-[#2A6B59]" />
          {debutDe(f).toLocaleDateString("fr-FR")} → {finDe(f).toLocaleDateString("fr-FR")}
        </p>
      )}
      {(f.heureDebut || f.heureFin) && (
        <p className="mt-1 flex items-center gap-2">
          <Clock size={14} className="shrink-0 text-[#2A6B59]" />
          {heure(f.heureDebut)} - {heure(f.heureFin)}
        </p>
      )}
      {onDetails && (
        <button type="button" onClick={() => onDetails(f)} className="mt-2 font-semibold text-[#2A6B59] underline">
          Voir les détails
        </button>
      )}
    </li>
  );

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
            const duJour = datees.filter((f) => couvre(f, jour));
            const choisi = jourChoisi?.getTime() === jour.getTime();
            return (
              <button key={jour.getDate()} type="button" onClick={() => setJourChoisi(choisi ? null : jour)}
                aria-label={`${jour.toLocaleDateString("fr-FR")}, ${duJour.length} formation(s)`}
                className={`flex min-h-16 min-w-0 flex-col items-stretch gap-1 rounded-lg border p-1 text-left transition sm:min-h-24 ${
                  choisi ? "border-[#0F3D3E] bg-[#F3EFE6]" : "border-[#E6E1D5] hover:border-[#2A6B59]"
                }`}>
                <span className={`self-end text-xs font-semibold ${
                  jour.getTime() === aujourdhui.getTime() ? "rounded-full bg-[#D4AF37] px-1.5 text-white" : "text-[#0F3D3E]"
                }`}>
                  {jour.getDate()}
                </span>
                {duJour.slice(0, 2).map((f) => (
                  <span key={f.id} title={f.titre}
                    className="block truncate rounded bg-[#2A6B59] px-1 py-0.5 text-[10px] font-medium text-white sm:text-xs">
                    {f.titre}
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
            {inscrites.length === 0 ? "Vous n'êtes inscrit(e) à aucune formation." : "Aucune formation sur cette période."}
          </p>
        )}
        <ul className="space-y-3">{liste.map(carte)}</ul>

        {prochaine && (
          <button type="button" onClick={() => allerA(debutDe(prochaine))} className={`${navBtn} mt-4 w-full`}>
            Aller à la prochaine formation
          </button>
        )}

        {sansDate.length > 0 && (
          <>
            <h3 className="mb-3 mt-5 text-sm font-semibold text-[#737873]">Sans date précisée</h3>
            <ul className="space-y-3">{sansDate.map(carte)}</ul>
          </>
        )}
      </aside>
    </div>
  );
}