import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Clock, Award, FileQuestion, Loader2, AlertCircle, Search, CheckCircle2, UserPlus, CheckCheck, Heart, ChevronLeft, ChevronRight, Stethoscope, Layers, ListChecks, RotateCcw, TrendingUp, MessageSquare, ArrowUpDown } from "lucide-react";

const SPECIALITES_EXAMEN = [
  "Premiers secours",
  "Simulation médicale",
  "Anatomie",
  "Cardiologie",
  "Chirurgie",
  "Pédiatrie",
  "Dermatologie",
  "Neurologie",
  "Médecine générale",
  "Santé publique",
  "Hygiène hospitalière",
  "Nutrition",
  "Secourisme",
  "Radiologie",
  "Pharmacie",
  "Santé mentale",
  "Gynécologie",
  "Ophtalmologie",
  "Médecine d'urgence",
  "Biologie médicale",
];

const NIVEAUX_EXAMEN = ["Débutant", "Intermédiaire", "Avancé", "Expert"];

const TYPES_EXAMEN = ["QCM", "Vrai/Faux", "Questions ouvertes", "Mixte"];

const ITEMS_PER_PAGE = 4;

const TRI_OPTIONS = [
  ["", "Tri par défaut"],
  ["desc", "Ma note : décroissante"],
  ["asc", "Ma note : croissante"],
];

const compareMaNote = (a, b, ordre) => {
  const va = a.maNote ?? null;
  const vb = b.maNote ?? null;
  if (va === null && vb === null) return 0;
  if (va === null) return 1;
  if (vb === null) return -1;
  return ordre === "asc" ? va - vb : vb - va;
};

export default function ExamensEtudiant() {
  const navigate = useNavigate();
  const [examens, setExamens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [specialiteFilter, setSpecialiteFilter] = useState("");
  const [niveauFilter, setNiveauFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [termineFilter, setTermineFilter] = useState("");
  const [onlyFavoris, setOnlyFavoris] = useState(false);
  const [tri, setTri] = useState("");
  const [inscrivantId, setInscrivantId] = useState(null);
  const [favoriLoading, setFavoriLoading] = useState({});
  const [termineLoading, setTermineLoading] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    let isMounted = true;

    const fetchExamens = async () => {
      try {
        setLoading(true);
        setError(null);

        const token = localStorage.getItem("token");
        const response = await fetch("/api/examens/publies", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          throw new Error("Impossible de charger les examens");
        }

        const data = await response.json();
        if (isMounted) {
          setExamens(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || "Une erreur est survenue");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchExamens();

    return () => {
      isMounted = false;
    };
  }, []);

  const favorisCount = useMemo(
    () => examens.filter((ex) => ex.isFavori).length,
    [examens]
  );

  const toggleFavori = async (examenId) => {
    if (favoriLoading[examenId]) return;

    const currentItem = examens.find((ex) => ex.id === examenId);
    const previousState = Boolean(currentItem?.isFavori);

    setExamens((prev) =>
      prev.map((ex) =>
        ex.id === examenId ? { ...ex, isFavori: !previousState } : ex
      )
    );
    setFavoriLoading((prev) => ({ ...prev, [examenId]: true }));

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/examens/${examenId}/favori`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Impossible de mettre à jour le favori");
      }

      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, isFavori: Boolean(data.isFavori) } : ex
        )
      );
    } catch (err) {
      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, isFavori: previousState } : ex
        )
      );
      alert(err.message || "Erreur lors de la mise à jour des favoris");
    } finally {
      setFavoriLoading((prev) => ({ ...prev, [examenId]: false }));
    }
  };

  const toggleTermine = async (examenId) => {
    if (termineLoading[examenId]) return;

    const currentItem = examens.find((ex) => ex.id === examenId);
    const previousState = Boolean(currentItem?.isTermine);

    setExamens((prev) =>
      prev.map((ex) =>
        ex.id === examenId ? { ...ex, isTermine: !previousState } : ex
      )
    );
    setTermineLoading((prev) => ({ ...prev, [examenId]: true }));

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/examens/${examenId}/termine`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Impossible de mettre à jour le statut");
      }

      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, isTermine: Boolean(data.isTermine) } : ex
        )
      );
    } catch (err) {
      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, isTermine: previousState } : ex
        )
      );
      alert(err.message || "Erreur lors de la mise à jour du statut");
    } finally {
      setTermineLoading((prev) => ({ ...prev, [examenId]: false }));
    }
  };

  const handleInscription = async (examenId) => {
    try {
      setInscrivantId(examenId);
      const token = localStorage.getItem("token");

      const response = await fetch(`/api/examens/${examenId}/inscrire`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erreur lors de l'inscription");
      }

      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, inscrit: true } : ex
        )
      );
    } catch (err) {
      alert(err.message);
    } finally {
      setInscrivantId(null);
    }
  };

  const filtered = useMemo(() => {
    const result = examens.filter((ex) => {
      const matchSearch = ex.titre
        ?.toLowerCase()
        .includes(search.toLowerCase());
      const matchFavori = !onlyFavoris || Boolean(ex.isFavori);
      const matchSpecialite =
        !specialiteFilter || ex.specialite === specialiteFilter;
      const matchNiveau = !niveauFilter || ex.niveau === niveauFilter;
      const matchType = !typeFilter || ex.typeExamen === typeFilter;
      const matchTermine =
        !termineFilter ||
        (termineFilter === "termine"
          ? Boolean(ex.isTermine)
          : !ex.isTermine);
      return (
        matchSearch &&
        matchFavori &&
        matchSpecialite &&
        matchNiveau &&
        matchType &&
        matchTermine
      );
    });
    if (!tri) return result;
    return [...result].sort((a, b) => compareMaNote(a, b, tri));
  }, [
    examens,
    search,
    onlyFavoris,
    specialiteFilter,
    niveauFilter,
    typeFilter,
    termineFilter,
    tri,
  ]);

  const hasActiveFilters = Boolean(
    search || specialiteFilter || niveauFilter || typeFilter || termineFilter || tri
  );

  const resetFilters = () => {
    setSearch("");
    setSpecialiteFilter("");
    setNiveauFilter("");
    setTypeFilter("");
    setTermineFilter("");
    setTri("");
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedExamens = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filtered, safeCurrentPage]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#D4AF37]">
              <BookOpen size={24} />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">
                Examens disponibles
              </h1>
              <p className="text-sm text-[#737873]">
                Tous les examens validés et publiés par l’administration
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyFavoris((prev) => !prev);
              setCurrentPage(1);
            }}
            className={`inline-flex items-center gap-2 self-start rounded-xl border px-4 py-2.5 text-sm font-semibold transition sm:self-auto ${
              onlyFavoris
                ? "border-rose-200 bg-rose-50 text-rose-700 shadow-sm"
                : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-rose-200 hover:bg-rose-50/50"
            }`}
          >
            <Heart
              size={16}
              className={
                onlyFavoris ? "fill-rose-500 text-rose-500" : "text-rose-500"
              }
            />
            Mes favoris
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                onlyFavoris
                  ? "bg-rose-200/70 text-rose-800"
                  : "bg-[#FAF8F5] text-[#737873]"
              }`}
            >
              {favorisCount}
            </span>
          </button>
        </div>

        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
            />
            <input
              type="text"
              placeholder="Rechercher un examen par titre..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-[#E6E1D5] bg-white py-3 pl-10 pr-4 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
            />
          </div>

          <select
            value={specialiteFilter}
            onChange={(e) => {
              setSpecialiteFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Toutes les spécialités</option>
            {SPECIALITES_EXAMEN.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>

          <select
            value={niveauFilter}
            onChange={(e) => {
              setNiveauFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Tous les niveaux</option>
            {NIVEAUX_EXAMEN.map((niv) => (
              <option key={niv} value={niv}>
                {niv}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Tous les types</option>
            {TYPES_EXAMEN.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            value={termineFilter}
            onChange={(e) => {
              setTermineFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Tous les statuts</option>
            <option value="non_termine">Non terminés</option>
            <option value="termine">Terminés</option>
          </select>

          <div className="relative">
            <ArrowUpDown
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
            />
            <select
              value={tri}
              onChange={(e) => {
                setTri(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-[#E6E1D5] bg-white py-3 pl-10 pr-4 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
            >
              {TRI_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && !loading && !error && filtered.length > 0 && (
          <div className="-mt-4 mb-6 flex items-center justify-between gap-3 text-sm text-[#737873]">
            <span>
              {filtered.length} résultat{filtered.length > 1 ? "s" : ""}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-[#2A6B59] hover:underline"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 size={40} className="animate-spin text-[#0F3D3E]" />
            <p className="mt-4 text-sm text-[#737873]">
              Chargement des examens...
            </p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <AlertCircle size={40} className="text-red-500" />
            <p className="mt-4 text-sm font-medium text-red-600">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <FileQuestion size={48} className="text-[#D4AF37]" />
            <p className="mt-4 text-lg font-medium text-[#0F3D3E]">
              {onlyFavoris
                ? "Aucun examen favori trouvé"
                : search || specialiteFilter || niveauFilter || typeFilter || termineFilter
                ? "Aucun examen ne correspond à vos critères"
                : "Aucun examen disponible pour le moment"}
            </p>
            <p className="mt-1 text-sm text-[#737873]">
              {onlyFavoris
                ? "Cliquez sur le cœur d'un examen pour l'ajouter à vos favoris."
                : search || specialiteFilter || niveauFilter || typeFilter || termineFilter
                ? "Essayez avec d'autres filtres."
                : "Les examens publiés par l’admin apparaîtront ici."}
            </p>
            {(search || onlyFavoris || specialiteFilter || niveauFilter || typeFilter || termineFilter) && (
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setOnlyFavoris(false);
                }}
                className="mt-4 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Afficher tous les examens
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2">
              {paginatedExamens.map((examen) => {
                const isFav = Boolean(examen.isFavori);
                const isTogglingFav = Boolean(favoriLoading[examen.id]);
                const aUneTentative = examen.maTentativeNumero !== null && examen.maTentativeNumero !== undefined;
                const estEnAttenteCorrection = aUneTentative && !examen.monCorrigee && examen.monEnAttenteCorrection;
                const tentativeMax = examen.tentativeMax ?? 1;
                const tentativesRestantes = examen.mesTentativesRestantes ?? tentativeMax;
                const maxTentativesAtteint = Boolean(examen.monMaxTentativesAtteint);

                return (
                  <div
                    key={examen.id}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#0F3D3E]/30 hover:shadow-xl"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              examen.inscrit
                                ? "bg-green-100 text-green-700"
                                : "bg-[#EBF3F0] text-[#2A6B59]"
                            }`}
                          >
                            {examen.isTermine ? "Terminé" : examen.inscrit ? "Inscrit" : "Publié"}
                          </span>

                          {examen.specialite && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] border border-[#E6E1D5] px-2.5 py-0.5 text-[11px] font-medium text-[#0F3D3E]">
                              <Stethoscope size={11} className="text-[#D4AF37]" />
                              {examen.specialite}
                            </span>
                          )}

                          {examen.niveau && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-medium text-purple-700">
                              <Layers size={11} />
                              {examen.niveau}
                            </span>
                          )}

                          {examen.typeExamen && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-700">
                              <ListChecks size={11} />
                              {examen.typeExamen}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavori(examen.id)}
                          disabled={isTogglingFav}
                          title={
                            isFav
                              ? "Retirer des favoris"
                              : "Ajouter aux favoris"
                          }
                          aria-label={
                            isFav
                              ? "Retirer des favoris"
                              : "Ajouter aux favoris"
                          }
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                            isFav
                              ? "border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100"
                              : "border-[#E6E1D5] bg-white text-[#737873] hover:border-rose-200 hover:text-rose-500"
                          } disabled:opacity-60`}
                        >
                          <Heart
                            size={15}
                            className={isFav ? "fill-rose-500" : ""}
                          />
                        </button>
                      </div>

                      <h3 className="mt-4 text-lg font-semibold text-[#0F3D3E] line-clamp-2">
                        {examen.titre}
                      </h3>

                      {examen.instructions && (
                        <p className="mt-2 text-sm text-[#737873] line-clamp-2 leading-relaxed">
                          {examen.instructions}
                        </p>
                      )}

                      <div className="mt-5 flex flex-wrap gap-3 text-xs text-[#5c5a54]">
                        <div className="flex items-center gap-1.5">
                          <Clock size={14} />
                          <span>{examen.duree} min</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Award size={14} />
                          <span>
                            {examen.pointsTotaux} pts (seuil :{" "}
                            {examen.pointsDePassage})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <RotateCcw size={14} />
                          <span>
                            {aUneTentative
                              ? maxTentativesAtteint
                                ? `Tentatives max atteintes (${tentativeMax}/${tentativeMax})`
                                : `${tentativesRestantes}/${tentativeMax} tentative(s) restante(s)`
                              : `${tentativeMax} tentative(s) max`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <FileQuestion size={14} />
                          <span>{examen.questionsCount} question(s)</span>
                        </div>
                      </div>

                      {aUneTentative && (
                        <div
                          className={`mt-3 rounded-xl border p-3 text-xs ${
                            estEnAttenteCorrection
                              ? "border-amber-200 bg-amber-50/70 text-amber-900"
                              : examen.monReussi
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                              : "border-red-200 bg-red-50/70 text-red-900"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Award size={14} />
                              {estEnAttenteCorrection
                                ? "En attente de correction par le médecin"
                                : `Ma note (tentative ${examen.maTentativeNumero}) : ${examen.maNote}/${examen.pointsTotaux}`}
                            </span>
                            {!estEnAttenteCorrection && examen.maNote !== null && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  examen.monReussi
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-red-100 text-red-800"
                                }`}
                              >
                                {examen.monReussi ? "Réussi" : "Échoué"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-[11px] font-medium opacity-90">
                            {maxTentativesAtteint
                              ? `Nombre maximal de tentatives atteint (${examen.mesTentativesUtilisees ?? examen.maTentativeNumero}/${tentativeMax}).`
                              : `Il vous reste ${tentativesRestantes} tentative${tentativesRestantes > 1 ? "s" : ""} sur ${tentativeMax}.`}
                          </p>
                          {maxTentativesAtteint && (
                            <p className="mt-1 text-[11px] font-semibold">
                              {examen.maCorrectionEnvoyee
                                ? "Correction envoyée par le médecin."
                                : "Correction en attente d'envoi par le médecin."}
                            </p>
                          )}
                          {examen.monCommentaire && (
                            <p className="mt-1.5 flex items-start gap-1.5 text-xs opacity-90">
                              <MessageSquare size={13} className="mt-0.5 shrink-0" />
                              <span>{examen.monCommentaire}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {(examen.noteMinimaleObtenue !== null ||
                        examen.meilleureNote !== null) && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-[#0F3D3E] bg-[#FAF8F5] rounded-lg px-3 py-1.5 border border-[#E6E1D5]/70">
                          <TrendingUp size={14} className="text-[#D4AF37]" />
                          <span>
                            Stats promo — Note min :{" "}
                            <strong>
                              {examen.noteMinimaleObtenue ?? "-"}/{examen.pointsTotaux}
                            </strong>{" "}
                            | Meilleure note :{" "}
                            <strong>
                              {examen.meilleureNote ?? "-"}/{examen.pointsTotaux}
                            </strong>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#E6E1D5]">
                      {examen.inscrit ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/dashboard/etudiant/examens/${examen.id}`)
                          }
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-600/25 transition-all duration-200 hover:scale-[1.01] hover:from-emerald-500 hover:to-teal-500 hover:shadow-lg"
                        >
                          <CheckCircle2 size={18} />
                          {aUneTentative
                            ? maxTentativesAtteint
                              ? examen.maCorrectionEnvoyee
                                ? "Voir mes résultats & la correction"
                                : "Voir mes résultats"
                              : `Voir mes résultats / Repasser (${tentativesRestantes} restante${tentativesRestantes > 1 ? "s" : ""})`
                            : "Commencer l’examen"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleInscription(examen.id)}
                          disabled={inscrivantId === examen.id}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-4 py-3 text-sm font-bold text-[#0F3D3E] shadow-md shadow-amber-500/30 transition-all duration-200 hover:scale-[1.01] hover:from-amber-300 hover:to-yellow-400 hover:shadow-lg hover:shadow-amber-500/40 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {inscrivantId === examen.id ? (
                            <>
                              <Loader2 size={18} className="animate-spin" />
                              Inscription...
                            </>
                          ) : (
                            <>
                              <UserPlus size={18} />
                              S’inscrire à l’examen
                            </>
                          )}
                        </button>
                      )}

                      {examen.inscrit && (
                        <button
                          type="button"
                          onClick={() => toggleTermine(examen.id)}
                          disabled={Boolean(termineLoading[examen.id])}
                          className={`mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                            examen.isTermine
                              ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                              : "border-[#E6E1D5] bg-[#FAF8F5] text-[#0F3D3E] hover:bg-[#F0ECE1]"
                          }`}
                        >
                          {termineLoading[examen.id] ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <CheckCheck size={16} />
                          )}
                          {examen.isTermine
                            ? "Terminé (annuler)"
                            : "Marquer comme terminé"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E1D5] pt-6">
                <p className="text-sm text-[#737873]">
                  Page{" "}
                  <span className="font-semibold text-[#0F3D3E]">
                    {safeCurrentPage}
                  </span>{" "}
                  sur{" "}
                  <span className="font-semibold text-[#0F3D3E]">
                    {totalPages}
                  </span>{" "}
                  ({filtered.length} examen{filtered.length > 1 ? "s" : ""})
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((p) =>
                        Math.max(1, Math.min(p, totalPages) - 1)
                      )
                    }
                    disabled={safeCurrentPage === 1}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#2A6B59] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={16} /> Précédent
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                      (page) => (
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
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={safeCurrentPage === totalPages}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#2A6B59] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Suivant <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}