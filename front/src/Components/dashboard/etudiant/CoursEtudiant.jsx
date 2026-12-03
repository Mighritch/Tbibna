import { useEffect, useState, useMemo } from "react";
import { BookOpen, Clock, Globe, FileText, Video, Download, Search, Filter, Loader2, Eye, ChevronLeft, ChevronRight, Heart, Stethoscope, Users, Target, BookCheck, Star, ArrowUpDown, MessageSquare, UserPlus, UserMinus, UserCheck, Lock, MessageCircle, NotebookPen, Info, CheckCircle2 } from "lucide-react";
import DetailsCoursModal from "../shared/DetailsCoursModal";
import AvisCoursModal from "../shared/AvisCoursModal";
import ChatCours from "../shared/ChatCours";
import SecurePreviewModal from "../shared/SecurePreviewModal";
import NotesCoursModal from "../shared/NotesCoursModal";

const NIVEAUX = ["Débutant", "Intermédiaire", "Avancé"];
const LANGUES = ["Français", "Arabe", "Anglais"];
const SPECIALITES_COURS = [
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

const ITEMS_PER_PAGE = 4;

export default function CoursEtudiant() {
  const [cours, setCours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [langue, setLangue] = useState("");
  const [niveau, setNiveau] = useState("");
  const [specialiteFilter, setSpecialiteFilter] = useState("");
  const [statutTermine, setStatutTermine] = useState(""); // "" | "termine" | "non_termine"
  const [tri, setTri] = useState("defaut");
  const [onlyFavoris, setOnlyFavoris] = useState(false);
  const [onlyInscrits, setOnlyInscrits] = useState(false);

  const [favoriLoading, setFavoriLoading] = useState({});
  const [noteLoading, setNoteLoading] = useState({});
  const [inscriptionLoading, setInscriptionLoading] = useState({});
  const [termineLoading, setTermineLoading] = useState({});
  const [successMessage, setSuccessMessage] = useState(null);
  const [avisCoursId, setAvisCoursId] = useState(null);
  const [chatCoursId, setChatCoursId] = useState(null);
  const [notesCoursId, setNotesCoursId] = useState(null);
  const [previewCours, setPreviewCours] = useState(null);
  const [detailsCoursId, setDetailsCoursId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchCours = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/cours/public", {
          credentials: "include",
        });

        if (!res.ok) {
          throw new Error("Impossible de charger les cours.");
        }

        const data = await res.json();
        setCours(Array.isArray(data) ? data : []);
        setCurrentPage(1);
      } catch (err) {
        console.error(err);
        setError(err.message || "Une erreur est survenue.");
      } finally {
        setLoading(false);
      }
    };

    fetchCours();
  }, []);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const inscritsCount = useMemo(
    () => cours.filter((c) => c.estInscrit).length,
    [cours]
  );

  const favorisCount = useMemo(
    () => cours.filter((c) => c.isFavori).length,
    [cours]
  );

  const coursFiltres = useMemo(() => {
    const term = search.trim().toLowerCase();

    const filtered = cours.filter((c) => {
      const matchSearch =
        !term ||
        (c.titre && c.titre.toLowerCase().includes(term)) ||
        (c.description && c.description.toLowerCase().includes(term)) ||
        (Array.isArray(c.specialites) &&
          c.specialites.some((s) => s.toLowerCase().includes(term)));

      const matchLangue =
        !langue ||
        (c.langueCours &&
          c.langueCours.toLowerCase() === langue.toLowerCase());

      const matchNiveau =
        !niveau ||
        (c.niveauCours &&
          c.niveauCours.toLowerCase() === niveau.toLowerCase());

      const matchSpecialite =
        !specialiteFilter ||
        (Array.isArray(c.specialites) &&
          c.specialites.includes(specialiteFilter));

      const matchStatutTermine =
        !statutTermine ||
        (statutTermine === "termine" && Boolean(c.estTermine)) ||
        (statutTermine === "non_termine" && !c.estTermine);

      const matchFavori = !onlyFavoris || Boolean(c.isFavori);
      const matchInscrit = !onlyInscrits || Boolean(c.estInscrit);

      return (
        matchSearch &&
        matchLangue &&
        matchNiveau &&
        matchSpecialite &&
        matchStatutTermine &&
        matchFavori &&
        matchInscrit
      );
    });

    const sorted = [...filtered];
    if (tri === "specialite_asc" || tri === "specialite_desc") {
      sorted.sort((a, b) => {
        const specA =
          Array.isArray(a.specialites) && a.specialites.length > 0
            ? [...a.specialites].sort((x, y) => x.localeCompare(y, "fr"))[0]
            : "zzzz";
        const specB =
          Array.isArray(b.specialites) && b.specialites.length > 0
            ? [...b.specialites].sort((x, y) => x.localeCompare(y, "fr"))[0]
            : "zzzz";

        const comparison = specA.localeCompare(specB, "fr", {
          sensitivity: "base",
        });
        if (comparison !== 0) {
          return tri === "specialite_asc" ? comparison : -comparison;
        }
        return (a.titre || "").localeCompare(b.titre || "", "fr");
      });
    } else if (tri === "termine_desc") {
      sorted.sort((a, b) => Number(Boolean(b.estTermine)) - Number(Boolean(a.estTermine)));
    } else if (tri === "termine_asc") {
      sorted.sort((a, b) => Number(Boolean(a.estTermine)) - Number(Boolean(b.estTermine)));
    } else if (tri === "note_desc") {
      sorted.sort((a, b) => (b.moyenneNotes || 0) - (a.moyenneNotes || 0));
    } else if (tri === "duree_asc") {
      sorted.sort((a, b) => (a.duree || 0) - (b.duree || 0));
    }

    return sorted;
  }, [cours, search, langue, niveau, specialiteFilter, statutTermine, tri, onlyFavoris, onlyInscrits]);

  const totalPages = Math.ceil(coursFiltres.length / ITEMS_PER_PAGE);
  const safePage =
    totalPages > 0 ? Math.min(currentPage, totalPages) : 1;

  const coursPagines = coursFiltres.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const resetFiltres = () => {
    setSearch("");
    setLangue("");
    setNiveau("");
    setSpecialiteFilter("");
    setStatutTermine("");
    setTri("defaut");
    setOnlyFavoris(false);
    setOnlyInscrits(false);
    setCurrentPage(1);
  };

  const toggleFavori = async (coursId) => {
    if (favoriLoading[coursId]) return;

    const currentItem = cours.find((c) => c.id === coursId);
    const previousState = Boolean(currentItem?.isFavori);

    setCours((prev) =>
      prev.map((c) =>
        c.id === coursId ? { ...c, isFavori: !previousState } : c
      )
    );
    setFavoriLoading((prev) => ({ ...prev, [coursId]: true }));

    try {
      const res = await fetch(`/api/cours/${coursId}/favori`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Impossible de mettre à jour le favori.");
      }

      setCours((prev) =>
        prev.map((c) =>
          c.id === coursId ? { ...c, isFavori: Boolean(data.isFavori) } : c
        )
      );
    } catch (err) {
      console.error(err);
      setCours((prev) =>
        prev.map((c) =>
          c.id === coursId ? { ...c, isFavori: previousState } : c
        )
      );
      alert(err.message || "Erreur lors de la mise à jour des favoris.");
    } finally {
      setFavoriLoading((prev) => ({ ...prev, [coursId]: false }));
    }
  };

  const handleInscription = async (coursId, sInscrire) => {
    if (inscriptionLoading[coursId]) return;

    if (
      !sInscrire &&
      !window.confirm(
        "Voulez-vous vraiment vous désinscrire de ce cours ? Vous n'aurez plus accès au contenu."
      )
    ) {
      return;
    }

    setInscriptionLoading((prev) => ({ ...prev, [coursId]: true }));

    try {
      const res = await fetch(`/api/cours/${coursId}/inscription`, {
        method: sInscrire ? "POST" : "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error ||
            (sInscrire
              ? "Impossible de vous inscrire à ce cours."
              : "Impossible de vous désinscrire de ce cours.")
        );
      }

      setCours((prev) =>
        prev.map((c) =>
          c.id === coursId
            ? {
                ...c,
                estInscrit: Boolean(data.estInscrit),
                estTermine: Boolean(data.estTermine),
                peutAcceder: Boolean(data.peutAcceder),
                nombreInscrits: data.nombreInscrits ?? c.nombreInscrits,
              }
            : c
        )
      );
      setSuccessMessage(data.message);
    } catch (err) {
      console.error(err);
      alert(err.message || "Erreur lors de la mise à jour de l'inscription.");
    } finally {
      setInscriptionLoading((prev) => ({ ...prev, [coursId]: false }));
    }
  };

  const handleTermine = async (coursId) => {
    if (termineLoading[coursId]) return;

    setTermineLoading((prev) => ({ ...prev, [coursId]: true }));

    try {
      const res = await fetch(`/api/cours/${coursId}/terminer`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Impossible de mettre à jour l'état du cours.");
      }

      setCours((prev) =>
        prev.map((c) =>
          c.id === coursId
            ? {
                ...c,
                estTermine: Boolean(data.estTermine),
                nombreTermines: data.nombreTermines ?? c.nombreTermines,
              }
            : c
        )
      );
      setSuccessMessage(data.message);
    } catch (err) {
      console.error(err);
      alert(err.message || "Erreur lors de la mise à jour du cours.");
    } finally {
      setTermineLoading((prev) => ({ ...prev, [coursId]: false }));
    }
  };

  const handleNoter = async (coursId, note) => {
    if (noteLoading[coursId]) return;

    setNoteLoading((prev) => ({ ...prev, [coursId]: true }));

    try {
      const res = await fetch(`/api/cours/${coursId}/noter`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Impossible d'enregistrer votre note.");
      }

      setCours((prev) =>
        prev.map((c) =>
          c.id === coursId
            ? {
                ...c,
                maNote: data.maNote,
                moyenneNotes: data.moyenneNotes,
                nombreNotes: data.nombreNotes,
                monAvis: c.monAvis
                  ? { ...c.monAvis, note: data.maNote }
                  : c.monAvis,
              }
            : c
        )
      );
    } catch (err) {
      console.error(err);
      alert(err.message || "Erreur lors de la notation du cours.");
    } finally {
      setNoteLoading((prev) => ({ ...prev, [coursId]: false }));
    }
  };

  const handleAvisChange = (coursId, patch) => {
    setCours((prev) =>
      prev.map((c) => (c.id === coursId ? { ...c, ...patch } : c))
    );
  };

  const coursAvisSelectionne = cours.find((c) => c.id === avisCoursId) || null;
  const coursChatSelectionne = cours.find((c) => c.id === chatCoursId) || null;
  const coursNotesSelectionne = cours.find((c) => c.id === notesCoursId) || null;

  const getTypeIcon = (type) => {
    switch (type) {
      case "video":
        return <Video size={18} className="text-[#0F3D3E]" />;
      case "pdf":
      case "word":
        return <FileText size={18} className="text-[#0F3D3E]" />;
      default:
        return <BookOpen size={18} className="text-[#0F3D3E]" />;
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case "video":
        return "Vidéo";
      case "pdf":
        return "PDF";
      case "word":
        return "Word";
      default:
        return type || "Document";
    }
  };

  const hasActiveFilters = Boolean(
    search ||
      langue ||
      niveau ||
      specialiteFilter ||
      statutTermine ||
      tri !== "defaut" ||
      onlyFavoris ||
      onlyInscrits
  );

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
              Catalogue des cours
            </h1>
            <p className="mt-2 text-[#737873]">
              Accédez aux cours validés par l’équipe pédagogique.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setOnlyInscrits((prev) => !prev);
                setCurrentPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                onlyInscrits
                  ? "border-teal-800 bg-teal-800 text-white shadow-md ring-2 ring-teal-300"
                  : "border-teal-600 bg-teal-600 text-white shadow-sm hover:bg-teal-700"
              }`}
            >
              <UserCheck size={16} className="text-white" />
              Mes inscriptions
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  onlyInscrits ? "bg-white/25 text-white" : "bg-white/20 text-white"
                }`}
              >
                {inscritsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlyFavoris((prev) => !prev);
                setCurrentPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                onlyFavoris
                  ? "border-rose-700 bg-rose-700 text-white shadow-md ring-2 ring-rose-300"
                  : "border-rose-500 bg-rose-500 text-white shadow-sm hover:bg-rose-600"
              }`}
            >
              <Heart
                size={16}
                className={onlyFavoris ? "fill-white text-white" : "text-white"}
              />
              Mes favoris
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  onlyFavoris ? "bg-white/25 text-white" : "bg-white/20 text-white"
                }`}
              >
                {favorisCount}
              </span>
            </button>
          </div>
        </div>

        {successMessage && (
          <div className="mb-6 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800 shadow-sm">
            {successMessage}
          </div>
        )}

        <div className="mb-8 rounded-2xl border border-[#E6E1D5] bg-white p-5 shadow-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Rechercher
              </label>
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Titre, spécialité..."
                  className="w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-11 pr-4 text-sm text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Spécialité
              </label>
              <div className="relative">
                <Stethoscope
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <select
                  value={specialiteFilter}
                  onChange={(e) => {
                    setSpecialiteFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-10 pr-8 text-sm text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                >
                  <option value="">Toutes les spécialités</option>
                  {SPECIALITES_COURS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Langue
              </label>
              <div className="relative">
                <Globe
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <select
                  value={langue}
                  onChange={(e) => {
                    setLangue(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-10 pr-8 text-sm text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                >
                  <option value="">Toutes les langues</option>
                  {LANGUES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Niveau
              </label>
              <div className="relative">
                <Filter
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <select
                  value={niveau}
                  onChange={(e) => {
                    setNiveau(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-10 pr-8 text-sm text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                >
                  <option value="">Tous les niveaux</option>
                  {NIVEAUX.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Progression
              </label>
              <div className="relative">
                <CheckCircle2
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <select
                  value={statutTermine}
                  onChange={(e) => {
                    setStatutTermine(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-10 pr-8 text-sm text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                >
                  <option value="">Tous les statuts</option>
                  <option value="termine">Terminés uniquement</option>
                  <option value="non_termine">Non terminés uniquement</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Trier par
              </label>
              <div className="relative">
                <ArrowUpDown
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <select
                  value={tri}
                  onChange={(e) => {
                    setTri(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-10 pr-8 text-sm text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                >
                  <option value="defaut">Plus récents</option>
                  <option value="termine_desc">Terminés en premier</option>
                  <option value="termine_asc">Non terminés en premier</option>
                  <option value="specialite_asc">Spécialité (A → Z)</option>
                  <option value="specialite_desc">Spécialité (Z → A)</option>
                  <option value="note_desc">Mieux notés</option>
                  <option value="duree_asc">Durée (croissante)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {!loading && !error && (
              <p className="text-sm text-[#737873]">
                {coursFiltres.length} cours trouvé
                {coursFiltres.length !== 1 ? "s" : ""}
                {hasActiveFilters && " (filtrés/triés)"}
              </p>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFiltres}
                className="rounded-xl border border-[#E6E1D5] bg-white px-4 py-1.5 text-xs font-medium text-[#737873] transition hover:border-[#0F3D3E]/30 hover:text-[#0F3D3E]"
              >
                Réinitialiser
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0F3D3E] border-t-transparent" />
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && coursFiltres.length === 0 && (
          <div className="rounded-2xl border border-[#E6E1D5] bg-white px-6 py-16 text-center">
            <BookOpen size={40} className="mx-auto text-[#0F3D3E]/40" />
            <p className="mt-4 text-lg font-medium text-[#0F3D3E]">
              {onlyInscrits
                ? "Vous n'êtes inscrit à aucun cours"
                : onlyFavoris
                ? "Aucun cours favori trouvé"
                : "Aucun cours trouvé"}
            </p>
            <p className="mt-1 text-sm text-[#737873]">
              {onlyInscrits
                ? "Cliquez sur « S'inscrire » dans un cours pour y accéder."
                : onlyFavoris
                ? "Cliquez sur le cœur d'un cours pour l'ajouter à vos favoris."
                : "Essayez de modifier votre recherche ou vos filtres."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFiltres}
                className="mt-4 rounded-xl bg-[#2A6B59] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e5244]"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        )}

        {!loading && !error && coursFiltres.length > 0 && (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {coursPagines.map((c) => {
                const isFav = Boolean(c.isFavori);
                const isTogglingFav = Boolean(favoriLoading[c.id]);
                const isRating = Boolean(noteLoading[c.id]);
                const isInscriptionLoading = Boolean(inscriptionLoading[c.id]);
                const isTermineLoading = Boolean(termineLoading[c.id]);
                const peutAcceder = Boolean(c.peutAcceder);
                const peutNoter = Boolean(c.estInscrit) && !c.estProprietaire;

                return (
                  <article
                    key={c.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6E1D5] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#0F3D3E]/25 hover:shadow-lg"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-[#E6E1D5]/70 bg-[#FAF8F5] px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm">
                          {getTypeIcon(c.typeContenu)}
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-wide text-[#737873]">
                          {getTypeLabel(c.typeContenu)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {c.estInscrit && c.estTermine && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                            <CheckCircle2 size={11} />
                            Terminé
                          </span>
                        )}
                        {c.estInscrit && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#2A6B59] px-2.5 py-1 text-[11px] font-medium text-white">
                            <UserCheck size={11} />
                            Inscrit
                          </span>
                        )}
                        <span className="rounded-full bg-[#EBF3F0] px-2.5 py-1 text-[11px] font-medium text-[#2A6B59]">
                          {c.niveauCours || "—"}
                        </span>

                        {!c.estProprietaire && (
                          <button
                            type="button"
                            onClick={() => toggleFavori(c.id)}
                            disabled={isTogglingFav}
                            title={
                              isFav
                                ? "Retirer des favoris"
                                : "Ajouter aux favoris"
                            }
                            className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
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
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      {Array.isArray(c.specialites) &&
                        c.specialites.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {c.specialites.map((spec) => {
                              const isSelected = specialiteFilter === spec;
                              return (
                                <button
                                  key={spec}
                                  type="button"
                                  onClick={() => {
                                    setSpecialiteFilter(isSelected ? "" : spec);
                                    setCurrentPage(1);
                                  }}
                                  title={
                                    isSelected
                                      ? "Retirer le filtre de spécialité"
                                      : `Filtrer par ${spec}`
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                                    isSelected
                                      ? "bg-[#2A6B59] text-white"
                                      : "bg-[#0F3D3E]/5 text-[#0F3D3E] hover:bg-[#0F3D3E]/15"
                                  }`}
                                >
                                  <Stethoscope size={11} />
                                  {spec}
                                </button>
                              );
                            })}
                          </div>
                        )}

                      <h2 className="font-serif text-lg font-semibold leading-snug text-[#0F3D3E] line-clamp-2">
                        {c.titre}
                      </h2>

                      <p className="mt-2 text-sm leading-relaxed text-[#737873] line-clamp-3">
                        {c.description}
                      </p>

                      {Array.isArray(c.objectifs) && c.objectifs.length > 0 && (
                        <div className="mt-3 rounded-xl border border-[#E6E1D5]/60 bg-[#FAF8F5] p-3 text-xs">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold text-[#0F3D3E]">
                            <Target size={13} className="text-[#2A6B59]" />
                            Objectifs du cours :
                          </p>
                          <ul className="list-inside list-disc space-y-0.5 text-[#5C5A54]">
                            {c.objectifs.slice(0, 3).map((obj, idx) => (
                              <li key={idx} className="line-clamp-1">
                                {obj}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {c.prerequis && (
                        <div className="mt-2.5 flex items-start gap-1.5 text-xs text-[#5C5A54]">
                          <BookCheck
                            size={14}
                            className="mt-0.5 shrink-0 text-[#2A6B59]"
                          />
                          <span className="line-clamp-2">
                            <strong className="text-[#0F3D3E]">
                              Prérequis :
                            </strong>{" "}
                            {c.prerequis}
                          </span>
                        </div>
                      )}

                      <div className="mt-4 space-y-1.5 text-xs text-[#737873]">
                        {c.publicCible && (
                          <div className="flex items-center gap-1.5 font-medium text-[#3C3A34]">
                            <Users size={14} className="text-[#2A6B59]" />
                            <span>{c.publicCible}</span>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock size={14} />
                            {c.duree ? `${c.duree} min` : "—"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Globe size={14} />
                            {c.langueCours || "—"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Users size={14} />
                            {c.nombreInscrits || 0} inscrit
                            {(c.nombreInscrits || 0) > 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#E6E1D5]/70 pt-3">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const active =
                              (c.maNote || Math.round(c.moyenneNotes || 0)) >=
                              star;
                            return (
                              <button
                                key={star}
                                type="button"
                                disabled={isRating || !peutNoter}
                                onClick={() => handleNoter(c.id, star)}
                                title={
                                  peutNoter
                                    ? `Noter ${star}/5`
                                    : c.estProprietaire
                                    ? "Vous ne pouvez pas noter votre propre cours"
                                    : "Inscrivez-vous pour noter ce cours"
                                }
                                className="transition hover:scale-110 disabled:cursor-default disabled:hover:scale-100"
                              >
                                <Star
                                  size={16}
                                  className={
                                    active
                                      ? "fill-amber-400 text-amber-400"
                                      : "text-gray-300 hover:text-amber-300"
                                  }
                                />
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-xs font-medium text-[#737873]">
                          {c.moyenneNotes
                            ? `${c.moyenneNotes}/5 (${c.nombreNotes})`
                            : "Aucune note"}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setAvisCoursId(c.id)}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-purple-700"
                      >
                        <MessageSquare size={14} />
                        {!peutNoter
                          ? "Voir les avis"
                          : c.monAvis
                          ? "Modifier mon avis"
                          : "Donner mon avis"}
                        <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[11px] text-white">
                          {c.nombreAvis || 0}
                        </span>
                      </button>
                    </div>

                    <div className="space-y-2.5 border-t border-[#E6E1D5]/70 px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => setDetailsCoursId(c.id)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
                      >
                        <Info size={16} />
                        Voir les détails
                      </button>

                      {peutAcceder ? (
                        <>
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setPreviewCours(c)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-700 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800"
                            >
                              <Eye size={16} />
                              Voir
                            </button>

                            <a
                              href={`/api/cours/${c.id}/telecharger`}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                            >
                              <Download size={16} />
                              Télécharger
                            </a>
                          </div>

                          {c.estInscrit && (
                            <button
                              type="button"
                              onClick={() => setNotesCoursId(c.id)}
                              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors ${
                                c.aNotePersonnelle
                                  ? "bg-amber-600 hover:bg-amber-700"
                                  : "bg-amber-500 hover:bg-amber-600"
                              }`}
                            >
                              <NotebookPen size={16} />
                              {c.aNotePersonnelle
                                ? "Mes notes personnelles"
                                : "Prendre des notes"}
                              {c.aNotePersonnelle && (
                                <span
                                  className="h-2 w-2 rounded-full bg-white"
                                  title="Note enregistrée"
                                />
                              )}
                            </button>
                          )}

                          {c.estInscrit && !c.estProprietaire && (
                            <button
                              type="button"
                              onClick={() => handleTermine(c.id)}
                              disabled={isTermineLoading}
                              title={
                                c.estTermine
                                  ? "Cliquez pour remettre ce cours en cours"
                                  : "Marquer ce cours comme terminé"
                              }
                              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                c.estTermine
                                  ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                                  : "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              {isTermineLoading ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={16} />
                              )}
                              {c.estTermine ? "Cours terminé" : "Marquer comme terminé"}
                            </button>
                          )}

                          {c.estInscrit && (
                            <button
                              type="button"
                              onClick={() => setChatCoursId(c.id)}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-700"
                            >
                              <MessageCircle size={16} />
                              Discuter avec le médecin
                            </button>
                          )}

                          {c.estInscrit && (
                            <button
                              type="button"
                              onClick={() => handleInscription(c.id, false)}
                              disabled={isInscriptionLoading}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isInscriptionLoading ? (
                                <>
                                  <Loader2 size={16} className="animate-spin" />
                                  Désinscription...
                                </>
                              ) : (
                                <>
                                  <UserMinus size={16} />
                                  Se désinscrire de ce cours
                                </>
                              )}
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#737873]">
                            <Lock size={13} />
                            Inscrivez-vous pour voir, télécharger, prendre des notes et noter ce cours.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleInscription(c.id, true)}
                            disabled={isInscriptionLoading}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-[#F4C95D] shadow-sm transition-colors hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isInscriptionLoading ? (
                              <>
                                <Loader2 size={16} className="animate-spin" />
                                Inscription en cours...
                              </>
                            ) : (
                              <>
                                <UserPlus size={16} />
                                S'inscrire au cours
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#EBF3F0] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={18} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`flex h-9 min-w-9 items-center justify-center rounded-xl px-3 text-sm font-semibold transition ${
                        safePage === page
                          ? "bg-[#2A6B59] text-white"
                          : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#EBF3F0]"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={safePage === totalPages}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#EBF3F0] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {coursAvisSelectionne && (
        <AvisCoursModal
          cours={coursAvisSelectionne}
          onClose={() => setAvisCoursId(null)}
          onChange={handleAvisChange}
        />
      )}

      {coursChatSelectionne && (
        <ChatCours
          cours={coursChatSelectionne}
          onClose={() => setChatCoursId(null)}
        />
      )}

      {coursNotesSelectionne && (
        <NotesCoursModal
          cours={coursNotesSelectionne}
          onClose={() => setNotesCoursId(null)}
          onSaved={handleAvisChange}
        />
      )}

      {detailsCoursId && (
        <DetailsCoursModal
          coursId={detailsCoursId}
          coursInitial={cours.find((c) => c.id === detailsCoursId) || null}
          onClose={() => setDetailsCoursId(null)}
        />
      )}

      {previewCours && (
        <SecurePreviewModal
          cours={previewCours}
          onClose={() => setPreviewCours(null)}
        />
      )}
    </div>
  );
}