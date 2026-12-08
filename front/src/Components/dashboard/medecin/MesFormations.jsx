import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  BookOpen,
  Clock,
  Eye,
  Pencil,
  Trash2,
  Loader2,
  AlertTriangle,
  Calendar,
  Search,
  X,
  ArrowUpDown,
  Filter,
  Heart,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Users,
  Globe,
  AlertCircle,
  Save,
} from "lucide-react";

const API = "http://localhost:8000/api/formations";

const STATUT_UI = {
  en_attente: { label: "En attente de validation", cls: "bg-amber-100 text-amber-700" },
  acceptee: { label: "Acceptée", cls: "bg-green-100 text-green-700" },
  refusee: { label: "Refusée", cls: "bg-red-100 text-red-700" },
};

const SPECIALITES = [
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

const NIVEAUX_ORDRE = {
  "Débutant": 1,
  "Intermédiaire": 2,
  "Avancé": 3,
};

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/10";

const labelClass = "block text-sm font-medium text-[#0F3D3E] mb-1.5";

const toDateInput = (value) => (value ? String(value).slice(0, 10) : "");
const toTimeInput = (value) => (value ? String(value).slice(0, 5) : "");

const INITIAL_EDIT_FORM = {
  titre: "",
  description: "",
  specialite: "",
  niveau: "",
  langue: "Français",
  publicCible: "",
  programme: "",
  duree: "",
  capaciteMax: "",
  dateDebut: "",
  dateFin: "",
  heureDebut: "",
  heureFin: "",
  prix: "",
  gratuit: false,
  objectifs: "",
};

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("fr-FR") : null;

const toYMD = (d) => {
  if (!d) return null;
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const ITEMS_PER_PAGE = 4;

const getPageNumbers = (current, total) => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
};

function Pagination({ currentPage, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;

  const from = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const to = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
      <p className="text-sm text-[#737873]">
        Affichage de <span className="font-semibold text-[#0F3D3E]">{from}</span>{" "}
        à <span className="font-semibold text-[#0F3D3E]">{to}</span> sur{" "}
        <span className="font-semibold text-[#0F3D3E]">{totalItems}</span>{" "}
        formations
      </p>

      <nav className="flex items-center gap-1.5" aria-label="Pagination">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Page précédente"
          className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Précédent</span>
        </button>

        {getPageNumbers(currentPage, totalPages).map((p, idx) =>
          p === "..." ? (
            <span key={`dots-${idx}`} className="px-1.5 text-[#737873]">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === currentPage ? "page" : undefined}
              className={`h-9 min-w-[2.25rem] rounded-xl px-3 text-sm font-medium transition ${
                p === currentPage
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label="Page suivante"
          className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          <span className="hidden sm:inline">Suivant</span>
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

export default function MesFormations() {
  const [formations, setFormations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("toutes");
  const [togglingFavoriId, setTogglingFavoriId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statutFilter, setStatutFilter] = useState("");
  const [specialiteFilter, setSpecialiteFilter] = useState("");
  const [niveauFilter, setNiveauFilter] = useState("");
  const [langueFilter, setLangueFilter] = useState("");
  const [publicCibleFilter, setPublicCibleFilter] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [dateDebutFilter, setDateDebutFilter] = useState("");
  const [dateFinFilter, setDateFinFilter] = useState("");

  const [currentPage, setCurrentPage] = useState(1);

  const dateDebutInputRef = useRef(null);
  const dateFinInputRef = useRef(null);

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [editingFormation, setEditingFormation] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_EDIT_FORM);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editLoadFailed, setEditLoadFailed] = useState(false);

  const fetchFormations = async () => {
    const res = await fetch(`${API}/catalogue-medecin`, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });

    if (res.status === 401) {
      throw new Error("Non connecté. Veuillez vous reconnecter.");
    }
    if (res.status === 403) {
      throw new Error("Accès réservé aux médecins.");
    }
    if (!res.ok) {
      throw new Error("Erreur lors du chargement des formations.");
    }

    const data = await res.json();
    return Array.isArray(data) ? data : [];
  };

  useEffect(() => {
    let cancelled = false;

    fetchFormations()
      .then((data) => {
        if (!cancelled) setFormations(data);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openEditModal = async (formation) => {
    setEditingFormation(formation);
    setEditError(null);
    setEditLoadFailed(false);
    setLoadingEdit(true);
    setEditForm({
      titre: formation.titre ?? "",
      description: formation.description ?? "",
      specialite: formation.specialite ?? "",
      niveau: formation.niveau ?? "",
      langue: formation.langue ?? "Français",
      publicCible: formation.publicCible ?? "",
      programme: formation.programme ?? "",
      duree: formation.duree ?? "",
      capaciteMax: formation.capaciteMax ?? "",
      dateDebut: toDateInput(formation.dateDebut),
      dateFin: toDateInput(formation.dateFin),
      heureDebut: toTimeInput(formation.heureDebut),
      heureFin: toTimeInput(formation.heureFin),
      prix: formation.gratuit ? "" : formation.prix ?? "",
      gratuit: Boolean(formation.gratuit),
      objectifs: formation.objectifs ?? "",
    });

    try {
      const res = await fetch(`${API}/${formation.id}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });

      if (res.status === 404) throw new Error("Formation introuvable.");
      if (!res.ok) throw new Error("Erreur lors du chargement de la formation.");

      const f = await res.json();
      setEditForm({
        titre: f.titre ?? "",
        description: f.description ?? "",
        specialite: f.specialite ?? "",
        niveau: f.niveau ?? "",
        langue: f.langue ?? "Français",
        publicCible: f.publicCible ?? "",
        programme: f.programme ?? "",
        duree: f.duree ?? "",
        capaciteMax: f.capaciteMax ?? "",
        dateDebut: toDateInput(f.dateDebut),
        dateFin: toDateInput(f.dateFin),
        heureDebut: toTimeInput(f.heureDebut),
        heureFin: toTimeInput(f.heureFin),
        prix: f.gratuit ? "" : f.prix ?? "",
        gratuit: Boolean(f.gratuit),
        objectifs: f.objectifs ?? "",
      });
    } catch (err) {
      setEditError(err.message);
      setEditLoadFailed(true);
    } finally {
      setLoadingEdit(false);
    }
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingFormation(null);
    setEditError(null);
    setEditLoadFailed(false);
  };

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "gratuit" && checked ? { prix: "" } : {}),
    }));
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingFormation) return;
    setEditError(null);

    if (editForm.dateDebut && editForm.dateFin && editForm.dateFin < editForm.dateDebut) {
      setEditError("La date de fin ne peut pas être antérieure à la date de début.");
      return;
    }

    if (
      editForm.dateDebut &&
      editForm.dateFin &&
      editForm.dateDebut === editForm.dateFin &&
      editForm.heureDebut &&
      editForm.heureFin &&
      editForm.heureFin <= editForm.heureDebut
    ) {
      setEditError("L'heure de fin doit être postérieure à l'heure de début.");
      return;
    }

    setSavingEdit(true);

    try {
      const response = await fetch(`${API}/${editingFormation.id}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          titre: editForm.titre.trim(),
          description: editForm.description.trim(),
          specialite: editForm.specialite || null,
          niveau: editForm.niveau || null,
          langue: editForm.langue || "Français",
          publicCible: editForm.publicCible.trim() || null,
          programme: editForm.programme.trim() || null,
          duree: Number(editForm.duree),
          capaciteMax: editForm.capaciteMax !== "" ? Number(editForm.capaciteMax) : null,
          dateDebut: editForm.dateDebut || null,
          dateFin: editForm.dateFin || null,
          heureDebut: editForm.heureDebut || null,
          heureFin: editForm.heureFin || null,
          prix: editForm.gratuit ? 0 : Number(editForm.prix || 0),
          gratuit: editForm.gratuit,
          objectifs: editForm.objectifs.trim() || null,
        }),
      });

      if (!response.ok) {
        let message = "Erreur lors de la modification.";

        if (response.status === 401) {
          message = "Non connecté. Veuillez vous reconnecter.";
        } else if (response.status === 403) {
          message = "Vous ne pouvez pas modifier cette formation.";
        } else if (response.status === 404) {
          message = "Formation introuvable.";
        } else {
          try {
            const err = await response.json();
            message = err.error || err.message || message;
          } catch (parseError) {
            console.error(parseError);
          }
        }

        throw new Error(message);
      }

      const refreshed = await fetchFormations();
      setFormations(refreshed);
      setEditingFormation(null);
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleFavori = async (formation) => {
    if (togglingFavoriId || formation.statut !== "acceptee") return;
    setTogglingFavoriId(formation.id);

    try {
      const res = await fetch(`${API}/${formation.id}/favori`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        throw new Error("Impossible de mettre à jour les favoris.");
      }

      const updated = await res.json();
      setFormations((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      console.error(err);
    } finally {
      setTogglingFavoriId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`${API}/${toDelete.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        let message = "Erreur lors de la suppression.";
        if (res.status === 401) message = "Non connecté. Veuillez vous reconnecter.";
        else if (res.status === 403) message = "Vous ne pouvez pas supprimer cette formation.";
        else if (res.status === 404) message = "Formation introuvable.";
        throw new Error(message);
      }

      setFormations((prev) => prev.filter((f) => f.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const openCalendar = (ref) => {
    if (!ref.current) return;
    if (typeof ref.current.showPicker === "function") {
      ref.current.showPicker();
    } else {
      ref.current.focus();
      ref.current.click();
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const clearDateDebut = () => {
    setDateDebutFilter("");
    setCurrentPage(1);
  };

  const clearDateFin = () => {
    setDateFinFilter("");
    setCurrentPage(1);
  };

  const handleStatutChange = (value) => {
    setCurrentPage(1);
    setStatutFilter(value);
  };

  const handleSortByChange = (value) => {
    setCurrentPage(1);
    setSortBy(value);
  };

  const handleDateDebutChange = (value) => {
    setCurrentPage(1);
    setDateDebutFilter(value);
  };

  const handleDateFinChange = (value) => {
    setCurrentPage(1);
    setDateFinFilter(value);
  };

  const countMine = formations.filter((f) => f.isMine).length;
  const countAutres = formations.filter((f) => !f.isMine).length;
  const countFavoris = formations.filter((f) => f.isFavori).length;

  const niveaux = [...new Set(formations.map((f) => f.niveau).filter(Boolean))];
  const langues = [...new Set(formations.map((f) => f.langue).filter(Boolean))];
  const publicsCibles = [...new Set(formations.map((f) => f.publicCible?.trim()).filter(Boolean))];

  const filteredFormations = formations.filter((f) => {
    if (activeTab === "mine" && !f.isMine) return false;
    if (activeTab === "autres" && f.isMine) return false;
    if (activeTab === "favoris" && !f.isFavori) return false;

    const q = searchQuery.trim().toLowerCase();
    const matchTitre =
      !q ||
      f.titre?.toLowerCase().includes(q) ||
      f.specialite?.toLowerCase().includes(q) ||
      f.publicCible?.toLowerCase().includes(q);
    if (!matchTitre) return false;

    if (statutFilter && (f.statut || "en_attente") !== statutFilter) {
      return false;
    }

    if (specialiteFilter && f.specialite !== specialiteFilter) return false;
    if (niveauFilter && f.niveau !== niveauFilter) return false;
    if (langueFilter && f.langue !== langueFilter) return false;
    if (publicCibleFilter && f.publicCible?.trim() !== publicCibleFilter) return false;

    if (sortBy === "gratuit" && !f.gratuit) {
      return false;
    }

    if ((sortBy === "payant_asc" || sortBy === "payant_desc") && f.gratuit) {
      return false;
    }

    if (dateDebutFilter) {
      const fDebut = toYMD(f.dateDebut);
      if (!fDebut || fDebut < dateDebutFilter) return false;
    }

    if (dateFinFilter) {
      const fFin = toYMD(f.dateFin);
      if (!fFin || fFin > dateFinFilter) return false;
    }

    return true;
  });

  const sortedFormations = [...filteredFormations].sort((a, b) => {
    const getPrix = (f) => Number(f.prix) || 0;
    const getTime = (d) => (d ? new Date(d).getTime() : 0);
    const compareText = (valA, valB) =>
      (valA || "").localeCompare(valB || "", "fr", { sensitivity: "base" });

    if (sortBy === "payant_asc") return getPrix(a) - getPrix(b);
    if (sortBy === "payant_desc") return getPrix(b) - getPrix(a);

    if (sortBy === "niveau_asc") {
      return (NIVEAUX_ORDRE[a.niveau] || 99) - (NIVEAUX_ORDRE[b.niveau] || 99);
    }
    if (sortBy === "niveau_desc") {
      return (NIVEAUX_ORDRE[b.niveau] || 0) - (NIVEAUX_ORDRE[a.niveau] || 0);
    }

    if (sortBy === "specialite_asc") return compareText(a.specialite, b.specialite);
    if (sortBy === "specialite_desc") return compareText(b.specialite, a.specialite);

    if (sortBy === "langue_asc") return compareText(a.langue, b.langue);
    if (sortBy === "langue_desc") return compareText(b.langue, a.langue);

    if (sortBy === "publicCible_asc") return compareText(a.publicCible, b.publicCible);
    if (sortBy === "publicCible_desc") return compareText(b.publicCible, a.publicCible);

    if (dateDebutFilter) {
      return getTime(a.dateDebut) - getTime(b.dateDebut);
    }

    if (dateFinFilter) {
      return getTime(a.dateFin) - getTime(b.dateFin);
    }

    return 0;
  });

  const totalPages = Math.max(1, Math.ceil(sortedFormations.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedFormations = sortedFormations.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasActiveFilter = Boolean(
    activeTab !== "toutes" ||
      searchQuery ||
      statutFilter ||
      specialiteFilter ||
      niveauFilter ||
      langueFilter ||
      publicCibleFilter ||
      sortBy ||
      dateDebutFilter ||
      dateFinFilter
  );

  const resetAllFilters = () => {
    setCurrentPage(1);
    setActiveTab("toutes");
    setSearchQuery("");
    setStatutFilter("");
    setSpecialiteFilter("");
    setNiveauFilter("");
    setLangueFilter("");
    setPublicCibleFilter("");
    setSortBy("");
    setDateDebutFilter("");
    setDateFinFilter("");
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-[#737873]">
        Chargement des formations...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
              Formations médicales
            </h1>
            <p className="text-sm text-[#737873]">
              Gérez vos propres formations et explorez celles validées de vos confrères
            </p>
          </div>

          <Link
            to="/dashboard/medecin/formations/ajouter"
            className="inline-flex items-center gap-2 rounded-xl border border-[#0F3D3E] bg-white px-5 py-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6]"
          >
            <Plus size={18} />
            Nouvelle formation
          </Link>
        </div>

        {!error && formations.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-2 border-b border-[#E6E1D5] pb-4">
            <button
              type="button"
              onClick={() => handleTabChange("toutes")}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === "toutes"
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}
            >
              Toutes ({formations.length})
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("mine")}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === "mine"
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}
            >
              Mes formations ({countMine})
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("autres")}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === "autres"
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}
            >
              Formations confrères ({countAutres})
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("favoris")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === "favoris"
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}
            >
              <Heart
                size={15}
                className={
                  activeTab === "favoris"
                    ? "fill-red-400 text-red-400"
                    : "text-red-500"
                }
              />
              Mes favoris ({countFavoris})
            </button>
          </div>
        )}

        {!error && formations.length > 0 && (
          <div className="mb-6 flex flex-col gap-3">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="relative w-full xl:max-w-xs">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Rechercher par titre, spécialité, public..."
                  className="w-full rounded-xl border border-[#E6E1D5] bg-white py-2.5 pl-10 pr-10 text-sm text-[#0F3D3E] placeholder-[#737873] shadow-sm transition focus:border-[#0F3D3E] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange("")}
                    aria-label="Effacer la recherche"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737873] hover:text-[#0F3D3E]"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-auto">
                  <Filter
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
                  />
                  <select
                    value={statutFilter}
                    onChange={(e) => handleStatutChange(e.target.value)}
                    aria-label="Filtrer par statut"
                    className={`w-full appearance-none rounded-xl border py-2.5 pl-9 pr-8 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-44 ${
                      statutFilter
                        ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                        : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                    }`}
                  >
                    <option value="">Statut : Tous</option>
                    <option value="acceptee">Acceptée</option>
                    <option value="en_attente">En attente</option>
                    <option value="refusee">Refusée</option>
                  </select>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#737873]">
                    ▼
                  </span>
                </div>

                <select
                  value={specialiteFilter}
                  onChange={(e) => {
                    setSpecialiteFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filtrer par spécialité"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-48 ${
                    specialiteFilter
                      ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                      : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                  }`}
                >
                  <option value="">Spécialité : Toutes</option>
                  {SPECIALITES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  value={niveauFilter}
                  onChange={(e) => {
                    setNiveauFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filtrer par niveau"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-44 ${
                    niveauFilter
                      ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                      : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                  }`}
                >
                  <option value="">Niveau : Tous</option>
                  {(niveaux.length > 0
                    ? niveaux
                    : ["Débutant", "Intermédiaire", "Avancé"]
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>

                <select
                  value={langueFilter}
                  onChange={(e) => {
                    setLangueFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filtrer par langue"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-44 ${
                    langueFilter
                      ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                      : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                  }`}
                >
                  <option value="">Langue : Toutes</option>
                  {(langues.length > 0
                    ? langues
                    : ["Français", "Anglais", "Arabe"]
                  ).map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>

                {publicsCibles.length > 0 && (
                  <select
                    value={publicCibleFilter}
                    onChange={(e) => {
                      setPublicCibleFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    aria-label="Filtrer par public cible"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-52 ${
                      publicCibleFilter
                        ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                        : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                    }`}
                  >
                    <option value="">Public cible : Tous</option>
                    {publicsCibles.map((pc) => (
                      <option key={pc} value={pc}>
                        {pc}
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative w-full sm:w-auto">
                  <ArrowUpDown
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => handleSortByChange(e.target.value)}
                    aria-label="Trier les formations"
                    className={`w-full appearance-none rounded-xl border py-2.5 pl-9 pr-8 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-56 ${
                      sortBy
                        ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                        : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                    }`}
                  >
                    <option value="">Trier par : Défaut</option>
                    <option value="niveau_asc">Niveau : Débutant → Avancé</option>
                    <option value="niveau_desc">Niveau : Avancé → Débutant</option>
                    <option value="specialite_asc">Spécialité : A → Z</option>
                    <option value="specialite_desc">Spécialité : Z → A</option>
                    <option value="langue_asc">Langue : A → Z</option>
                    <option value="langue_desc">Langue : Z → A</option>
                    <option value="publicCible_asc">Public cible : A → Z</option>
                    <option value="publicCible_desc">Public cible : Z → A</option>
                    <option value="gratuit">Tarif : Gratuit uniquement</option>
                    <option value="payant_asc">Prix : Croissant</option>
                    <option value="payant_desc">Prix : Décroissant</option>
                  </select>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#737873]">
                    ▼
                  </span>
                </div>

                <div className="relative w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => openCalendar(dateDebutInputRef)}
                    className={`inline-flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition sm:w-44 ${
                      dateDebutFilter
                        ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                        : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Calendar size={15} className="shrink-0 text-[#737873]" />
                      <span className="truncate">
                        {dateDebutFilter
                          ? `Début : ${formatDate(dateDebutFilter)}`
                          : "Date début"}
                      </span>
                    </span>
                    {dateDebutFilter && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label="Effacer la date de début"
                        onClick={(e) => {
                          e.stopPropagation();
                          clearDateDebut();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            clearDateDebut();
                          }
                        }}
                        className="rounded-full p-0.5 text-[#737873] hover:bg-white hover:text-[#0F3D3E]"
                      >
                        <X size={14} />
                      </span>
                    )}
                  </button>
                  <input
                    ref={dateDebutInputRef}
                    type="date"
                    value={dateDebutFilter}
                    onChange={(e) => handleDateDebutChange(e.target.value)}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
                  />
                </div>

                <div className="relative w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => openCalendar(dateFinInputRef)}
                    className={`inline-flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition sm:w-44 ${
                      dateFinFilter
                        ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                        : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Calendar size={15} className="shrink-0 text-[#737873]" />
                      <span className="truncate">
                        {dateFinFilter
                          ? `Fin : ${formatDate(dateFinFilter)}`
                          : "Date fin"}
                      </span>
                    </span>
                    {dateFinFilter && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label="Effacer la date de fin"
                        onClick={(e) => {
                          e.stopPropagation();
                          clearDateFin();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            clearDateFin();
                          }
                        }}
                        className="rounded-full p-0.5 text-[#737873] hover:bg-white hover:text-[#0F3D3E]"
                      >
                        <X size={14} />
                      </span>
                    )}
                  </button>
                  <input
                    ref={dateFinInputRef}
                    type="date"
                    value={dateFinFilter}
                    onChange={(e) => handleDateFinChange(e.target.value)}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
                  />
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-medium text-[#737873] transition hover:bg-[#F3EFE6] hover:text-[#0F3D3E]"
                  >
                    <X size={15} />
                    Réinitialiser
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {!error && formations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white py-16 text-center">
            <BookOpen className="mx-auto h-12 w-12 text-[#D4AF37]" />
            <p className="mt-4 text-[#737873]">Aucune formation pour le moment</p>
            <Link
              to="/dashboard/medecin/formations/ajouter"
              className="mt-4 inline-block text-sm font-semibold text-[#0F3D3E] hover:underline"
            >
              Créer votre première formation →
            </Link>
          </div>
        ) : !error && sortedFormations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white py-16 text-center">
            <Filter className="mx-auto h-10 w-10 text-[#737873]" />
            <p className="mt-4 text-[#737873]">
              Aucune formation trouvée avec les critères sélectionnés.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-3 text-sm font-semibold text-[#0F3D3E] hover:underline"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2">
              {paginatedFormations.map((f) => {
                const statut = STATUT_UI[f.statut] || STATUT_UI.en_attente;
                const isAcceptee = f.statut === "acceptee";

                return (
                  <div
                    key={f.id}
                    className="flex flex-col rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:shadow-md"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {f.isMine ? (
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statut.cls}`}>
                            {statut.label}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">
                            <UserCheck size={12} />
                            Confrère
                          </span>
                        )}
                        {f.specialite && (
                          <span className="rounded-full bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">
                            {f.specialite}
                          </span>
                        )}
                        {f.niveau && (
                          <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-medium text-[#737873]">
                            {f.niveau}
                          </span>
                        )}
                      </div>

                      {isAcceptee && (
                        <button
                          type="button"
                          disabled={togglingFavoriId === f.id}
                          onClick={() => handleToggleFavori(f)}
                          title={
                            f.isFavori
                              ? "Retirer des favoris"
                              : "Ajouter aux favoris"
                          }
                          aria-label={
                            f.isFavori
                              ? "Retirer des favoris"
                              : "Ajouter aux favoris"
                          }
                          className={`rounded-full p-2 transition ${
                            f.isFavori
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-[#FAF8F5] text-[#737873] hover:bg-[#F3EFE6] hover:text-red-500"
                          } disabled:opacity-50`}
                        >
                          <Heart
                            size={16}
                            className={f.isFavori ? "fill-red-500 text-red-500" : ""}
                          />
                        </button>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 font-semibold text-[#0F3D3E]">
                        {f.titre}
                      </h3>
                      {f.gratuit ? (
                        <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                          Gratuit
                        </span>
                      ) : (
                        <span className="whitespace-nowrap rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">
                          {f.prix} DT
                        </span>
                      )}
                    </div>

                    {!f.isMine && f.createdBy && (
                      <p className="mt-1 truncate text-xs text-[#737873]">
                        Proposée par : <span className="font-medium text-[#0F3D3E]">{f.createdBy}</span>
                      </p>
                    )}

                    <p className="mt-2 line-clamp-2 text-sm text-[#737873]">
                      {f.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#737873]">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={14} /> {f.duree}h
                      </span>
                      {f.langue && (
                        <span className="inline-flex items-center gap-1">
                          <Globe size={14} /> {f.langue}
                        </span>
                      )}
                      {f.publicCible && (
                        <span className="inline-flex items-center gap-1">
                          <UserCheck size={14} /> {f.publicCible}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users size={14} />
                        {f.capaciteMax != null
                          ? `${f.nombreInscrits ?? 0}/${f.capaciteMax} inscrits`
                          : `${f.nombreInscrits ?? 0} inscrits`}
                      </span>
                      {f.dateDebut && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={14} /> {formatDate(f.dateDebut)}
                          {f.dateFin && ` → ${formatDate(f.dateFin)}`}
                          {(f.heureDebut || f.heureFin) &&
                            ` (${f.heureDebut || "?"}-${f.heureFin || "?"})`}
                        </span>
                      )}
                    </div>

                    {f.isMine && f.statut === "refusee" && f.motifRefus && (
                      <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                        <p className="flex items-center gap-1 font-semibold">
                          <AlertCircle size={13} /> Motif du refus :
                        </p>
                        <p className="mt-1">{f.motifRefus}</p>
                      </div>
                    )}

                    <div className="mt-auto pt-5">
                      <div className="flex gap-2 border-t border-[#E6E1D5] pt-4">
                        <Link
                          to={`/dashboard/medecin/formations/${f.id}`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E6E1D5] px-3 py-2 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                        >
                          <Eye size={14} /> Voir
                        </Link>

                        {f.isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(f)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E6E1D5] px-3 py-2 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                            >
                              <Pencil size={14} /> Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setToDelete(f);
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                            >
                              <Trash2 size={14} /> Supprimer
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={sortedFormations.length}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>

      {editingFormation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6E1D5] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">
                  Modifier la formation
                </h2>
                <p className="text-xs text-[#737873]">
                  Après modification, la formation sera de nouveau soumise à validation
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={closeEditModal}
                aria-label="Fermer"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#F3EFE6] disabled:opacity-60"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8">
              {loadingEdit ? (
                <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#737873]">
                  <Loader2 size={18} className="animate-spin" />
                  Chargement des détails de la formation...
                </div>
              ) : editLoadFailed ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {editError}
                </div>
              ) : (
                <form id="edit-formation-form" onSubmit={handleEditSubmit} className="space-y-6">
                  {editError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {editError}
                    </div>
                  )}

                  <div>
                    <label className={labelClass}>Titre de la formation *</label>
                    <input
                      type="text"
                      name="titre"
                      required
                      value={editForm.titre}
                      onChange={handleEditChange}
                      className={inputClass}
                      placeholder="Ex: Gestes d'urgence et réanimation cardio-pulmonaire"
                    />
                  </div>

                  <div className="grid gap-6 sm:grid-cols-3">
                    <div>
                      <label className={labelClass}>Spécialité</label>
                      <select
                        name="specialite"
                        value={editForm.specialite}
                        onChange={handleEditChange}
                        className={inputClass}
                      >
                        <option value="">Sélectionner...</option>
                        {SPECIALITES.map((sp) => (
                          <option key={sp} value={sp}>
                            {sp}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelClass}>Niveau</label>
                      <select
                        name="niveau"
                        value={editForm.niveau}
                        onChange={handleEditChange}
                        className={inputClass}
                      >
                        <option value="">Sélectionner...</option>
                        <option value="Débutant">Débutant</option>
                        <option value="Intermédiaire">Intermédiaire</option>
                        <option value="Avancé">Avancé</option>
                      </select>
                    </div>

                    <div>
                      <label className={labelClass}>Langue</label>
                      <select
                        name="langue"
                        value={editForm.langue}
                        onChange={handleEditChange}
                        className={inputClass}
                      >
                        <option value="Français">Français</option>
                        <option value="Anglais">Anglais</option>
                        <option value="Arabe">Arabe</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Public cible</label>
                    <input
                      type="text"
                      name="publicCible"
                      value={editForm.publicCible}
                      onChange={handleEditChange}
                      className={inputClass}
                      placeholder="Ex: Étudiants en médecine (DCEM2 - Internes), médecins généralistes"
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Description *</label>
                    <textarea
                      name="description"
                      required
                      rows={4}
                      value={editForm.description}
                      onChange={handleEditChange}
                      className={inputClass}
                      placeholder="Décrivez le contenu de la formation..."
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Programme détaillé</label>
                    <textarea
                      name="programme"
                      rows={5}
                      value={editForm.programme}
                      onChange={handleEditChange}
                      className={inputClass}
                      placeholder={"Module 1 : ...\nModule 2 : ..."}
                    />
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>Durée (heures) *</label>
                      <input
                        type="number"
                        name="duree"
                        required
                        min="1"
                        value={editForm.duree}
                        onChange={handleEditChange}
                        className={inputClass}
                        placeholder="Ex: 40"
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Capacité maximale (places)</label>
                      <input
                        type="number"
                        name="capaciteMax"
                        min="1"
                        value={editForm.capaciteMax}
                        onChange={handleEditChange}
                        className={inputClass}
                        placeholder="Ex: 30"
                      />
                    </div>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>Date de début</label>
                      <input
                        type="date"
                        name="dateDebut"
                        value={editForm.dateDebut}
                        onChange={handleEditChange}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Date de fin</label>
                      <input
                        type="date"
                        name="dateFin"
                        value={editForm.dateFin}
                        min={editForm.dateDebut || undefined}
                        onChange={handleEditChange}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>Heure de début</label>
                      <input
                        type="time"
                        name="heureDebut"
                        value={editForm.heureDebut}
                        onChange={handleEditChange}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Heure de fin</label>
                      <input
                        type="time"
                        name="heureFin"
                        value={editForm.heureFin}
                        onChange={handleEditChange}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>Prix (DT)</label>
                      <input
                        type="number"
                        name="prix"
                        min="0"
                        step="0.01"
                        value={editForm.prix}
                        onChange={handleEditChange}
                        disabled={editForm.gratuit}
                        className={`${inputClass} disabled:opacity-50`}
                        placeholder="0.00"
                      />
                    </div>

                    <div className="flex items-end">
                      <label className="flex cursor-pointer select-none items-center gap-3">
                        <input
                          type="checkbox"
                          name="gratuit"
                          checked={editForm.gratuit}
                          onChange={handleEditChange}
                          className="h-5 w-5 rounded border-[#E6E1D5] text-[#0F3D3E] focus:ring-[#0F3D3E]"
                        />
                        <span className="text-sm font-medium text-[#0F3D3E]">
                          Formation gratuite
                        </span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Objectifs pédagogiques</label>
                    <textarea
                      name="objectifs"
                      rows={3}
                      value={editForm.objectifs}
                      onChange={handleEditChange}
                      className={inputClass}
                      placeholder="Ce que l'étudiant saura faire à la fin de la formation..."
                    />
                  </div>
                </form>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={savingEdit}
                onClick={closeEditModal}
                className="rounded-xl border border-[#E6E1D5] bg-white px-6 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:opacity-60"
              >
                Annuler
              </button>

              {!loadingEdit && !editLoadFailed && (
                <button
                  type="submit"
                  form="edit-formation-form"
                  disabled={savingEdit}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829] disabled:opacity-60"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      Enregistrer les modifications
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {toDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="font-semibold text-[#0F3D3E]">Supprimer la formation ?</h2>
                <p className="mt-1 text-sm text-[#737873]">
                  « {toDelete.titre} » sera définitivement supprimée. Cette action est irréversible.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setToDelete(null)}
                className="rounded-xl border border-[#E6E1D5] px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Suppression...
                  </>
                ) : (
                  "Supprimer"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}