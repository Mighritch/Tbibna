import { useEffect, useMemo, useState } from "react";
import { Search, MapPin, Users, Clock, CalendarDays, ArrowUpDown, User as UserIcon, Heart, ChevronLeft, ChevronRight, Stethoscope, Tag, CheckCircle2, UserPlus } from "lucide-react";

const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : "—";

const ITEMS_PER_PAGE = 4;

const TYPES_LABELS = {
  congres: "Congrès",
  conference: "Conférence",
  seminaire: "Séminaire",
};

const PUBLICS_LABELS = {
  etudiants: "Étudiants",
  medecins: "Médecins",
  les_deux: "Étudiants et médecins",
};

const TRIS = {
  date: { label: "Date (par défaut)", fn: null },
  prix_asc: { label: "Prix : croissant", fn: (a, b) => (a.prix ?? 0) - (b.prix ?? 0) },
  prix_desc: { label: "Prix : décroissant", fn: (a, b) => (b.prix ?? 0) - (a.prix ?? 0) },
  part_asc: {
    label: "Participants : croissant",
    fn: (a, b) => (a.nombreDeParticipant ?? 0) - (b.nombreDeParticipant ?? 0),
  },
  part_desc: {
    label: "Participants : décroissant",
    fn: (a, b) => (b.nombreDeParticipant ?? 0) - (a.nombreDeParticipant ?? 0),
  },
};

export default function EvenementsEtudiant() {
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [onlyFavoris, setOnlyFavoris] = useState(false);
  const [onlyInscrits, setOnlyInscrits] = useState(false);
  const [togglingIds, setTogglingIds] = useState({});
  const [inscribingIds, setInscribingIds] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/evenements/publies", { credentials: "include" });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) setEvenements(data);
      } catch {
        if (!cancelled) setError("Impossible de charger les évènements.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleFavori = async (id) => {
    if (togglingIds[id]) return;

    const current = evenements.find((e) => e.id === id);
    if (!current) return;

    const optimisticValue = !current.isFavori;

    setTogglingIds((prev) => ({ ...prev, [id]: true }));
    setEvenements((prev) =>
      prev.map((e) => (e.id === id ? { ...e, isFavori: optimisticValue } : e))
    );

    try {
      const res = await fetch(`/api/evenements/${id}/favori`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) throw new Error();
      const data = await res.json();

      setEvenements((prev) =>
        prev.map((e) => (e.id === id ? { ...e, isFavori: Boolean(data.isFavori) } : e))
      );
    } catch {
      setEvenements((prev) =>
        prev.map((e) => (e.id === id ? { ...e, isFavori: current.isFavori } : e))
      );
      setError("Impossible de mettre à jour vos favoris.");
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleToggleInscription = async (ev) => {
    if (inscribingIds[ev.id]) return;

    setInscribingIds((prev) => ({ ...prev, [ev.id]: true }));
    setError("");
    setSuccessMessage("");

    try {
      const method = ev.isInscrit ? "DELETE" : "POST";
      const res = await fetch(`/api/evenements/${ev.id}/inscription`, {
        method,
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Impossible de mettre à jour votre inscription.");
      }

      setEvenements((prev) => prev.map((e) => (e.id === data.id ? data : e)));
      setSuccessMessage(
        data.isInscrit
          ? `Vous êtes inscrit à « ${data.titre} ».`
          : `Votre inscription à « ${data.titre} » a été annulée.`
      );
    } catch (err) {
      setError(err.message || "Impossible de mettre à jour votre inscription.");
    } finally {
      setInscribingIds((prev) => {
        const next = { ...prev };
        delete next[ev.id];
        return next;
      });
    }
  };

  const favorisCount = useMemo(
    () => evenements.filter((e) => e.isFavori).length,
    [evenements]
  );

  const inscritsCount = useMemo(
    () => evenements.filter((e) => e.isInscrit).length,
    [evenements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    let list = evenements.filter((e) => {
      if (onlyFavoris && !e.isFavori) return false;
      if (onlyInscrits && !e.isInscrit) return false;
      if (q && !(e.titre ?? "").toLowerCase().includes(q)) return false;
      return true;
    });

    const sorter = TRIS[sortBy]?.fn;
    if (sorter) list = [...list].sort(sorter);

    return list;
  }, [evenements, search, sortBy, onlyFavoris, onlyInscrits]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedEvenements = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filtered, safeCurrentPage]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">Évènements</h1>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => {
              setOnlyInscrits((prev) => !prev);
              setCurrentPage(1);
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm transition ${
              onlyInscrits
                ? "border-[#0F3D3E] bg-[#0F3D3E] text-white"
                : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"
            }`}
          >
            <CheckCircle2
              size={16}
              className={onlyInscrits ? "text-emerald-300" : "text-[#2A6B59]"}
            />
            <span>Mes inscriptions ({inscritsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOnlyFavoris((prev) => !prev);
              setCurrentPage(1);
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm transition ${
              onlyFavoris
                ? "border-[#2A6B59] bg-[#2A6B59] text-white"
                : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#2A6B59]"
            }`}
          >
            <Heart
              size={16}
              className={onlyFavoris ? "fill-white text-white" : "text-[#2A6B59]"}
            />
            <span>Mes favoris ({favorisCount})</span>
          </button>

          <div className="relative w-full sm:w-72">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Rechercher par titre..."
              className="w-full rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]"
            />
          </div>

          <div className="relative w-full sm:w-60">
            <ArrowUpDown
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
            />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]"
            >
              {Object.entries(TRIS).map(([key, t]) => (
                <option key={key} value={key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading && <p className="text-sm text-[#737873]">Chargement...</p>}

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMessage}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white p-10 text-center text-sm text-[#737873]">
          {onlyInscrits
            ? "Vous n'êtes inscrit à aucun évènement."
            : onlyFavoris
            ? "Vous n'avez aucun évènement en favoris."
            : search.trim()
            ? "Aucun évènement ne correspond à votre recherche."
            : "Aucun évènement disponible pour le moment."}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        {paginatedEvenements.map((e) => {
          const nombreInscrits = e.nombreInscrits ?? 0;
          const placesRestantes =
            e.placesRestantes ?? Math.max(0, (e.nombreDeParticipant ?? 0) - nombreInscrits);
          const isComplet = Boolean(e.isComplet);
          const reserveMedecins = e.publicCible === "medecins";

          return (
            <article
              key={e.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleFavori(e.id)}
                      disabled={Boolean(togglingIds[e.id])}
                      aria-label={e.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
                      title={e.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                        e.isFavori
                          ? "border-red-200 bg-red-50 text-red-600"
                          : "border-[#E6E1D5] bg-white text-[#737873] hover:border-red-200 hover:text-red-500"
                      }`}
                    >
                      <Heart
                        size={17}
                        className={e.isFavori ? "fill-red-500 text-red-500" : ""}
                      />
                    </button>

                    {e.typeEvenement && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-1 text-xs font-semibold text-white">
                        <Tag size={12} />
                        {TYPES_LABELS[e.typeEvenement] ?? e.typeEvenement}
                      </span>
                    )}
                  </div>

                  <span className="shrink-0 rounded-full bg-[#EBF3F0] px-3 py-1 text-xs font-bold text-[#2A6B59]">
                    {e.prix > 0 ? `${e.prix} DT` : "Gratuit"}
                  </span>
                </div>

                <h2 className="text-lg font-semibold text-[#0F3D3E]">{e.titre}</h2>

                {(e.specialite || e.publicCible) && (
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    {e.specialite && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 py-0.5 font-medium text-[#0F3D3E]">
                        <Stethoscope size={12} className="text-[#2A6B59]" />
                        {e.specialite}
                      </span>
                    )}
                    {e.publicCible && (
                      <span className="rounded-full bg-[#EBF3F0] px-2.5 py-0.5 font-medium text-[#2A6B59]">
                        Public : {PUBLICS_LABELS[e.publicCible] ?? e.publicCible}
                      </span>
                    )}
                  </div>
                )}

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#737873]">
                  {e.description}
                </p>

                <ul className="mt-4 space-y-2 text-sm text-[#4A4D4A]">
                  <li className="flex items-center gap-2">
                    <CalendarDays size={15} className="text-[#2A6B59]" />
                    {fmt(e.dateDebut)} → {fmt(e.dateFin)}
                  </li>
                  <li className="flex items-center gap-2">
                    <Clock size={15} className="text-[#2A6B59]" /> {e.duree} h
                  </li>
                  <li className="flex items-center gap-2">
                    <MapPin size={15} className="text-[#2A6B59]" /> {e.localisation}
                  </li>
                  <li className="flex items-center gap-2">
                    <Users size={15} className="text-[#2A6B59]" /> {nombreInscrits} /{" "}
                    {e.nombreDeParticipant} inscrits
                    <span
                      className={`ml-1 text-xs font-semibold ${
                        isComplet ? "text-red-600" : "text-[#2A6B59]"
                      }`}
                    >
                      ({isComplet ? "Complet" : `${placesRestantes} place${placesRestantes > 1 ? "s" : ""} restante${placesRestantes > 1 ? "s" : ""}`})
                    </span>
                  </li>
                  {e.auteurNom && (
                    <li className="flex items-center gap-2">
                      <UserIcon size={15} className="text-[#2A6B59]" /> Organisé par{" "}
                      {e.auteurNom}
                    </li>
                  )}
                </ul>
              </div>

              <div className="mt-5 flex items-center justify-end border-t border-[#E6E1D5] pt-4">
                {e.isInscrit ? (
                  <button
                    type="button"
                    disabled={Boolean(inscribingIds[e.id])}
                    onClick={() => handleToggleInscription(e)}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    <CheckCircle2 size={16} />
                    {inscribingIds[e.id] ? "Traitement..." : "Inscrit · Se désinscrire"}
                  </button>
                ) : reserveMedecins ? (
                  <span className="inline-flex items-center rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#737873]">
                    Réservé aux médecins
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(inscribingIds[e.id]) || isComplet}
                    onClick={() => handleToggleInscription(e)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <UserPlus size={16} />
                    {inscribingIds[e.id]
                      ? "Inscription..."
                      : isComplet
                      ? "Complet"
                      : "S'inscrire"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!loading && !error && totalPages > 1 && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E1D5] pt-6">
          <p className="text-sm text-[#737873]">
            Page <span className="font-semibold text-[#0F3D3E]">{safeCurrentPage}</span>{" "}
            sur <span className="font-semibold text-[#0F3D3E]">{totalPages}</span> (
            {filtered.length} évènement{filtered.length > 1 ? "s" : ""})
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setCurrentPage((p) => Math.max(1, Math.min(p, totalPages) - 1))
              }
              disabled={safeCurrentPage === 1}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#2A6B59] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} /> Précédent
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`h-9 w-9 rounded-xl text-sm font-semibold transition ${
                    safeCurrentPage === page
                      ? "bg-[#2A6B59] text-white shadow-sm"
                      : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#2A6B59]"
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safeCurrentPage === totalPages}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#2A6B59] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Suivant <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}