import { useEffect, useState, useMemo } from "react";
import AvisActivite from "./AvisActivite";
import {
  BookOpen,
  Clock,
  BarChart3,
  AlertCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
  X,
  User,
  Users,
  ArrowUpDown,
  Send,
  CheckCircle2,
  FileText,
  Heart,
  UserPlus,
  UserMinus,
  Award,
  Download,
} from "lucide-react";

const ITEMS_PER_PAGE = 4;

function Pagination({ currentPage, totalPages, totalItems, onPageChange }) {
  if (totalItems <= ITEMS_PER_PAGE) return null;

  const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const end = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E4DFD3] bg-white p-4 shadow-sm sm:flex-row">
      <p className="text-sm text-[#5C5A54]">
        Affichage de{" "}
        <span className="font-medium text-[#0F3D3E]">{start}</span>
        {" "}à{" "}
        <span className="font-medium text-[#0F3D3E]">{end}</span>
        {" "}sur{" "}
        <span className="font-medium text-[#0F3D3E]">{totalItems}</span>{" "}
        activités
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="inline-flex items-center gap-1 rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={16} />
          Précédent
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`h-9 min-w-9 rounded-xl px-3 text-sm font-medium transition ${
              p === currentPage
                ? "bg-[#0F3D3E] text-white"
                : "border border-[#E4DFD3] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="inline-flex items-center gap-1 rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Suivant
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export default function ActivitesEtudiant() {
  const [activites, setActivites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [viewingActivite, setViewingActivite] = useState(null);

  const [sortDifficulte, setSortDifficulte] = useState("");
  const [filterFavoris, setFilterFavoris] = useState(false);

  const [contenuTravail, setContenuTravail] = useState("");
  const [commentaireEtudiant, setCommentaireEtudiant] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(null);

  const [togglingFavori, setTogglingFavori] = useState(null);
  const [togglingParticiper, setTogglingParticiper] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadActivites = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/etudiant/activites", {
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        });

        if (!res.ok) {
          throw new Error("Impossible de charger les activités");
        }

        const data = await res.json();

        if (!cancelled) {
          setActivites(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setError(err.message || "Une erreur est survenue");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadActivites();

    return () => {
      cancelled = true;
    };
  }, []);

  const activitesFiltrees = useMemo(() => {
    let result = [...activites];

    if (sortDifficulte) {
      result = result.filter((a) => a.difficulte === sortDifficulte);
    }

    if (filterFavoris) {
      result = result.filter((a) => a.isFavori);
    }

    const ordreDifficulte = {
      facile: 1,
      moyen: 2,
      difficile: 3,
    };

    result.sort((a, b) => {
      if (a.isFavori && !b.isFavori) return -1;
      if (!a.isFavori && b.isFavori) return 1;

      const dA = ordreDifficulte[a.difficulte] || 99;
      const dB = ordreDifficulte[b.difficulte] || 99;

      return dA - dB;
    });

    return result;
  }, [activites, sortDifficulte, filterFavoris]);

  const totalPages = Math.max(
    1,
    Math.ceil(activitesFiltrees.length / ITEMS_PER_PAGE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginated = activitesFiltrees.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handlePageChange = (p) => {
    setPage(p);
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDifficulteChange = (e) => {
    setSortDifficulte(e.target.value);
    setPage(1);
  };

  const handleToggleFilterFavoris = () => {
    setFilterFavoris((prev) => !prev);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSortDifficulte("");
    setFilterFavoris(false);
    setPage(1);
  };

  const openViewModal = (act) => {
    setViewingActivite(act);
    setContenuTravail("");
    setCommentaireEtudiant("");
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const closeViewModal = () => {
    setViewingActivite(null);
    setContenuTravail("");
    setCommentaireEtudiant("");
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const handleToggleFavori = async (act, e) => {
    e?.stopPropagation();

    if (togglingFavori) return;

    setTogglingFavori(act.id);

    try {
      const method = act.isFavori ? "DELETE" : "POST";

      const res = await fetch(`/api/etudiant/activites/${act.id}/favori`, {
        method,
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Erreur lors de la mise à jour des favoris"
        );
      }

      setActivites((prev) =>
        prev.map((a) =>
          a.id === act.id
            ? {
                ...a,
                isFavori: data.isFavori,
              }
            : a
        )
      );

      setViewingActivite((prev) =>
        prev && prev.id === act.id
          ? {
              ...prev,
              isFavori: data.isFavori,
            }
          : prev
      );
    } catch (err) {
      console.error(err);
      alert(err.message || "Une erreur est survenue");
    } finally {
      setTogglingFavori(null);
    }
  };

  const handleToggleParticiper = async (act, e) => {
    e?.stopPropagation();

    if (togglingParticiper) return;

    setTogglingParticiper(act.id);

    try {
      const method = act.isParticipant ? "DELETE" : "POST";

      const res = await fetch(
        `/api/etudiant/activites/${act.id}/participer`,
        {
          method,
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Erreur lors de la participation"
        );
      }

      setActivites((prev) =>
        prev.map((a) =>
          a.id === act.id
            ? {
                ...a,
                isParticipant: data.isParticipant,
                nbParticipants: data.nbParticipants ?? a.nbParticipants,
              }
            : a
        )
      );

      setViewingActivite((prev) =>
        prev && prev.id === act.id
          ? {
              ...prev,
              isParticipant: data.isParticipant,
              nbParticipants: data.nbParticipants ?? prev.nbParticipants,
            }
          : prev
      );
    } catch (err) {
      console.error(err);
      alert(err.message || "Une erreur est survenue");
    } finally {
      setTogglingParticiper(null);
    }
  };

  const handleSubmitTravail = async (e) => {
    e.preventDefault();

    if (!viewingActivite) return;

    if (!viewingActivite.isParticipant) {
      setSubmitError(
        "Vous devez d'abord rejoindre cette activité avant de pouvoir soumettre votre travail."
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch(
        `/api/etudiant/activites/${viewingActivite.id}/soumettre`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            contenu: contenuTravail,
            commentaireEtudiant: commentaireEtudiant || null,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Erreur lors de la soumission");
      }

      setSubmitSuccess(
        data.message ||
          "Travail soumis avec succès ! L'activité est maintenant réalisée."
      );

      const nouvelleSoumission = {
        id: data.id,
        contenu: contenuTravail,
        commentaireEtudiant: commentaireEtudiant || null,
        statut: data.statut || "realise",
        note: null,
        commentaireMedecin: null,
        certificat: null,
        createdAt: new Date().toISOString(),
      };

      setActivites((prev) =>
        prev.map((a) =>
          a.id === viewingActivite.id
            ? {
                ...a,
                aDejaSoumis: true,
                soumission: nouvelleSoumission,
              }
            : a
        )
      );

      setViewingActivite((prev) =>
        prev
          ? {
              ...prev,
              aDejaSoumis: true,
              soumission: nouvelleSoumission,
            }
          : null
      );
    } catch (err) {
      console.error(err);

      setSubmitError(err.message || "Une erreur est survenue");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10">
          <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
            Activités disponibles
          </h1>

          <p className="mt-1 text-[#5C5A54]">
            Découvrez les activités proposées par les médecins et validées par
            l’administration. Rejoignez une activité pour pouvoir y soumettre
            votre travail.
          </p>
        </div>

        {!loading && !error && activites.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-[#E4DFD3] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F3D3E]">
              <ArrowUpDown size={16} />
              Trier / Filtrer :
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-[#5C5A54]">Difficulté</label>

              <select
                value={sortDifficulte}
                onChange={handleDifficulteChange}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-3 py-2 text-sm text-[#0F3D3E] outline-none focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              >
                <option value="">Toutes</option>
                <option value="facile">Facile</option>
                <option value="moyen">Moyen</option>
                <option value="difficile">Difficile</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleToggleFilterFavoris}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                filterFavoris
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-[#E4DFD3] bg-[#FAF8F5] text-[#0F3D3E] hover:bg-white"
              }`}
            >
              <Heart
                size={14}
                className={filterFavoris ? "fill-rose-500 text-rose-500" : ""}
              />
              Favoris uniquement
            </button>

            {(sortDifficulte || filterFavoris) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="ml-auto text-xs font-medium text-[#0F3D3E] underline hover:no-underline"
              >
                Réinitialiser
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0F3D3E] border-t-transparent" />
          </div>
        ) : error ? (
          <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-800">
            <AlertCircle size={20} />
            <p>{error}</p>
          </div>
        ) : activites.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white py-16 text-center">
            <BookOpen size={40} className="mx-auto mb-4 text-[#0F3D3E]/40" />

            <h3 className="text-lg font-semibold text-[#0F3D3E]">
              Aucune activité disponible
            </h3>

            <p className="mt-2 text-sm text-[#5C5A54]">
              Les activités validées par l’administration apparaîtront ici.
            </p>
          </div>
        ) : activitesFiltrees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white py-16 text-center">
            <BookOpen size={40} className="mx-auto mb-4 text-[#0F3D3E]/40" />

            <h3 className="text-lg font-semibold text-[#0F3D3E]">
              Aucune activité ne correspond au filtre
            </h3>

            <p className="mt-2 text-sm text-[#5C5A54]">
              Essayez une autre difficulté ou réinitialisez le filtre.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              {paginated.map((act) => {
                const isComplet =
                  act.maxParticipants !== null &&
                  act.maxParticipants !== undefined &&
                  (act.nbParticipants ?? 0) >= act.maxParticipants;

                return (
                  <div
                    key={act.id}
                    className="rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-sm transition hover:border-[#0F3D3E]/25 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="line-clamp-2 text-lg font-semibold text-[#0F3D3E]">
                        {act.titre}
                      </h2>

                      <div className="flex shrink-0 items-center gap-2">
                        {act.aDejaSoumis && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 size={12} />
                            Réalisé
                          </span>
                        )}

                        {act.isParticipant && !act.aDejaSoumis && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700">
                            <UserPlus size={12} />
                            Inscrit
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => handleToggleFavori(act, e)}
                          disabled={togglingFavori === act.id}
                          className={`rounded-full p-1.5 transition ${
                            act.isFavori
                              ? "text-rose-500 hover:bg-rose-50"
                              : "text-[#A8A59D] hover:bg-gray-100 hover:text-rose-400"
                          }`}
                          title={
                            act.isFavori
                              ? "Retirer des favoris"
                              : "Ajouter aux favoris"
                          }
                        >
                          <Heart
                            size={18}
                            className={act.isFavori ? "fill-current" : ""}
                          />
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-3 text-sm text-[#5C5A54]">
                      {act.description}
                    </p>

                    <div className="mt-4 flex items-center gap-2 text-xs text-[#737873]">
                      <User size={14} />
                      <span>{act.medecinNom || "Médecin"}</span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#737873]">
                      <span className="flex items-center gap-1.5">
                        <Clock size={14} />
                        {act.duree} min
                      </span>

                      <span className="flex items-center gap-1.5">
                        <BarChart3 size={14} />
                        {act.difficulte}
                      </span>

                      <span className="flex items-center gap-1.5 font-medium text-[#0F3D3E]">
                        <Users size={14} />
                        {act.nbParticipants ?? 0}
                        {act.maxParticipants ? ` / ${act.maxParticipants}` : ""}
                      </span>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#E4DFD3] pt-4">
                      {!act.aDejaSoumis && (
                        <button
                          type="button"
                          onClick={(e) => handleToggleParticiper(act, e)}
                          disabled={
                            togglingParticiper === act.id ||
                            (!act.isParticipant && isComplet)
                          }
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                            act.isParticipant
                              ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "bg-[#0F3D3E] text-white hover:bg-[#082829]"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          {togglingParticiper === act.id ? (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : act.isParticipant ? (
                            <>
                              <UserMinus size={15} />
                              Quitter
                            </>
                          ) : isComplet ? (
                            "Complet"
                          ) : (
                            <>
                              <UserPlus size={15} />
                              S'inscrire
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openViewModal(act)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2.5 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                      >
                        <Eye size={16} />

                        {act.aDejaSoumis
                          ? "Voir ma réalisation"
                          : "Voir & Soumettre"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={activitesFiltrees.length}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>

      {viewingActivite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E4DFD3] bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-[#E4DFD3] bg-white px-6 py-4">
              <h2 className="text-xl font-semibold text-[#0F3D3E]">
                Détails de l’activité
              </h2>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => handleToggleFavori(viewingActivite, e)}
                  disabled={togglingFavori === viewingActivite.id}
                  className={`rounded-lg p-1.5 transition ${
                    viewingActivite.isFavori
                      ? "text-rose-500 hover:bg-rose-50"
                      : "text-[#A8A59D] hover:bg-gray-100 hover:text-rose-400"
                  }`}
                  title={
                    viewingActivite.isFavori
                      ? "Retirer des favoris"
                      : "Ajouter aux favoris"
                  }
                >
                  <Heart
                    size={20}
                    className={viewingActivite.isFavori ? "fill-current" : ""}
                  />
                </button>

                <button
                  type="button"
                  onClick={closeViewModal}
                  className="rounded-lg p-1.5 text-[#5C5A54] transition hover:bg-gray-100"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="space-y-6 p-6">
              <div>
                <h3 className="text-lg font-semibold text-[#0F3D3E]">
                  {viewingActivite.titre}
                </h3>

                <div className="mt-2 flex items-center gap-2 text-sm text-[#737873]">
                  <User size={15} />
                  <span>{viewingActivite.medecinNom || "Médecin"}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm text-[#737873]">
                <span className="flex items-center gap-1.5">
                  <Clock size={16} />
                  {viewingActivite.duree} min
                </span>

                <span className="flex items-center gap-1.5">
                  <BarChart3 size={16} />
                  {viewingActivite.difficulte}
                </span>

                <span className="flex items-center gap-1.5 font-medium text-[#0F3D3E]">
                  <Users size={16} />
                  {viewingActivite.nbParticipants ?? 0}
                  {viewingActivite.maxParticipants
                    ? ` / ${viewingActivite.maxParticipants}`
                    : ""}{" "}
                  participant{(viewingActivite.nbParticipants ?? 0) > 1 ? "s" : ""}
                </span>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-medium text-[#0F3D3E]">
                  Description
                </h4>

                <p className="whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
                  {viewingActivite.description || "—"}
                </p>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-medium text-[#0F3D3E]">
                  Instructions
                </h4>

                <p className="whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
                  {viewingActivite.instructions || "—"}
                </p>
              </div>

              {!viewingActivite.aDejaSoumis && (
                <div className="border-t border-[#E4DFD3] pt-6">
                  <button
                    type="button"
                    onClick={(e) => handleToggleParticiper(viewingActivite, e)}
                    disabled={
                      togglingParticiper === viewingActivite.id ||
                      (!viewingActivite.isParticipant &&
                        viewingActivite.maxParticipants !== null &&
                        viewingActivite.maxParticipants !== undefined &&
                        (viewingActivite.nbParticipants ?? 0) >=
                          viewingActivite.maxParticipants)
                    }
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition ${
                      viewingActivite.isParticipant
                        ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : "bg-[#0F3D3E] text-white hover:bg-[#082829]"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {togglingParticiper === viewingActivite.id ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Traitement...
                      </>
                    ) : viewingActivite.isParticipant ? (
                      <>
                        <UserMinus size={16} />
                        Quitter l’activité
                      </>
                    ) : (
                      <>
                        <UserPlus size={16} />
                        S'inscrire à l’activité
                      </>
                    )}
                  </button>

                  {!viewingActivite.isParticipant && (
                    <p className="mt-2 text-center text-xs text-[#5C5A54]">
                      Vous devez vous inscrire à l’activité pour pouvoir soumettre
                      votre travail.
                    </p>
                  )}
                </div>
              )}

              <div className="border-t border-[#E4DFD3] pt-6">
                <h4 className="mb-4 flex items-center gap-2 text-sm font-medium text-[#0F3D3E]">
                  <FileText size={16} />
                  Mon travail
                </h4>

                {viewingActivite.aDejaSoumis && viewingActivite.soumission ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                      <CheckCircle2 size={18} />

                      <span>
                        Activité réalisée le{" "}
                        {new Date(
                          viewingActivite.soumission.createdAt
                        ).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "long",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div>
                      <p className="mb-1 text-xs font-medium text-[#5C5A54]">
                        Contenu soumis
                      </p>

                      <p className="whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
                        {viewingActivite.soumission.contenu}
                      </p>
                    </div>

                    {viewingActivite.soumission.commentaireEtudiant && (
                      <div>
                        <p className="mb-1 text-xs font-medium text-[#5C5A54]">
                          Votre commentaire
                        </p>

                        <p className="whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
                          {viewingActivite.soumission.commentaireEtudiant}
                        </p>
                      </div>
                    )}

                    {viewingActivite.soumission.note !== null && (
                      <div className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-3">
                        <p className="text-sm font-medium text-[#0F3D3E]">
                          Note : {viewingActivite.soumission.note}/20
                        </p>

                        {viewingActivite.soumission.commentaireMedecin && (
                          <p className="mt-1 text-sm text-[#5C5A54]">
                            {viewingActivite.soumission.commentaireMedecin}
                          </p>
                        )}
                      </div>
                    )}

                    {viewingActivite.soumission.certificat && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
                        <p className="flex items-center gap-2 text-sm font-medium text-[#0F3D3E]">
                          <Award size={18} className="text-amber-600" />
                          Félicitations ! Votre certificat est disponible
                        </p>

                        <p className="mt-1 text-xs text-[#5C5A54]">
                          N° {viewingActivite.soumission.certificat.numero}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={`/api/etudiant/activites/certificats/${viewingActivite.soumission.certificat.id}/telecharger`}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-medium text-[#0F3D3E] shadow-sm transition hover:bg-[#FAF8F5]"
                          >
                            <Download size={14} />
                            Télécharger votre certificat
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                ) : viewingActivite.isParticipant ? (
                  <form onSubmit={handleSubmitTravail} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#5C5A54]">
                        Votre travail{" "}
                        <span className="text-rose-500">*</span>
                      </label>

                      <textarea
                        value={contenuTravail}
                        onChange={(e) => setContenuTravail(e.target.value)}
                        required
                        rows={6}
                        placeholder="Rédigez ici votre réponse / rapport / analyse selon les instructions..."
                        className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#0F3D3E] outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#5C5A54]">
                        Commentaire (optionnel)
                      </label>

                      <textarea
                        value={commentaireEtudiant}
                        onChange={(e) => setCommentaireEtudiant(e.target.value)}
                        rows={2}
                        placeholder="Ajoutez un commentaire si nécessaire..."
                        className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#0F3D3E] outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                      />
                    </div>

                    {submitError && (
                      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                        <AlertCircle size={16} />
                        {submitError}
                      </div>
                    )}

                    {submitSuccess && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                        <CheckCircle2 size={16} />
                        {submitSuccess}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !contenuTravail.trim()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Envoi en cours...
                        </>
                      ) : (
                        <>
                          <Send size={16} />
                          Soumettre mon travail
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800">
                    <p className="font-medium">
                      Vous n’êtes pas encore inscrit à cette activité.
                    </p>
                    <p className="mt-1">
                      Cliquez sur « S'inscrire à l’activité » ci-dessus pour
                      pouvoir soumettre votre travail.
                    </p>
                  </div>
                )}
              </div>

              {/* Notes et commentaires (étudiants & médecins inscrits) */}
              {(!viewingActivite.statut || viewingActivite.statut === "accepte") && (
                <AvisActivite
                  key={viewingActivite.id}
                  activiteId={viewingActivite.id}
                  isParticipant={viewingActivite.isParticipant}
                />
              )}
            </div>

            <div className="sticky bottom-0 flex justify-end border-t border-[#E4DFD3] bg-white px-6 py-4">
              <button
                type="button"
                onClick={closeViewModal}
                className="rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}