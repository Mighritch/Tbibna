import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus, BookOpen, Clock, Eye, Pencil, Trash2, Loader2, AlertTriangle, Calendar, Search, X,
  ArrowUpDown, Filter, Heart, UserCheck, ChevronLeft, ChevronRight, Users, Globe, AlertCircle, Save,
  UserPlus, CheckCircle2, Check, Mail
} from "lucide-react";

const API = "http://localhost:8000/api/formations";
const ITEMS_PER_PAGE = 4;

const STATUT_UI = {
  en_attente: { label: "En attente de validation", cls: "bg-amber-100 text-amber-700" },
  acceptee: { label: "Acceptée", cls: "bg-green-100 text-green-700" },
  refusee: { label: "Refusée", cls: "bg-red-100 text-red-700" },
};

const SPECIALITES = [
  "Premiers secours", "Simulation médicale", "Anatomie", "Cardiologie", "Chirurgie", "Pédiatrie",
  "Dermatologie", "Neurologie", "Médecine générale", "Santé publique", "Hygiène hospitalière",
  "Nutrition", "Secourisme", "Radiologie", "Pharmacie", "Santé mentale", "Gynécologie",
  "Ophtalmologie", "Médecine d'urgence", "Biologie médicale",
];

const NIVEAUX_ORDRE = { "Débutant": 1, "Intermédiaire": 2, "Avancé": 3 };

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/10";
const labelClass = "block text-sm font-medium text-[#0F3D3E] mb-1.5";
const errBox = "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700";
const emptyBox = "rounded-2xl border border-dashed border-[#E6E1D5] bg-white py-16 text-center";
const pageBtn =
  "inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white";
const cardBtn =
  "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition";
const modalBtn = "rounded-xl border border-[#E6E1D5] bg-white px-6 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:opacity-60";
const activeCls = "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]";
const idleCls = "border-[#E6E1D5] bg-white text-[#0F3D3E]";
const tagCls = "rounded-full px-2.5 py-0.5 text-xs font-medium";
const iconCls = "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]";
const arrowCls = "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#737873]";
const metaCls = "inline-flex items-center gap-1";

const INITIAL_EDIT_FORM = {
  titre: "", description: "", specialite: "", niveau: "", langue: "Français", publicCible: "",
  programme: "", duree: "", capaciteMax: "", dateDebut: "", dateFin: "", heureDebut: "",
  heureFin: "", prix: "", gratuit: false, objectifs: "",
};

const toDateInput = (v) => (v ? String(v).slice(0, 10) : "");
const toTimeInput = (v) => (v ? String(v).slice(0, 5) : "");
const formatDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : null);

const toYMD = (d) => {
  if (!d) return null;
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};

const toEditForm = (f) => ({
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

const apiFetch = (url, method = "GET", body) =>
  fetch(url, {
    method,
    credentials: "include",
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

const httpMessage = (status, messages, fallback) => messages[status] || fallback;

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
  const bold = (v) => <span className="font-semibold text-[#0F3D3E]">{v}</span>;

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
      <p className="text-sm text-[#737873]">
        Affichage de {bold(from)} à {bold(to)} sur {bold(totalItems)} formations
      </p>
      <nav className="flex items-center gap-1.5" aria-label="Pagination">
        <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} aria-label="Page précédente" className={pageBtn}>
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Précédent</span>
        </button>
        {getPageNumbers(currentPage, totalPages).map((p, idx) =>
          p === "..." ? (
            <span key={`dots-${idx}`} className="px-1.5 text-[#737873]">…</span>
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
        <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} aria-label="Page suivante" className={pageBtn}>
          <span className="hidden sm:inline">Suivant</span>
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

function FilterSelect({ value, onChange, label, width, icon: Icon, children }) {
  const select = (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`w-full rounded-xl border text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none ${width} ${
        Icon ? "appearance-none py-2.5 pl-9 pr-8" : "px-3.5 py-2.5"
      } ${value ? activeCls : idleCls}`}
    >
      {children}
    </select>
  );
  if (!Icon) return select;
  return (
    <div className="relative w-full sm:w-auto">
      <Icon size={15} className={iconCls} />
      {select}
      <span className={arrowCls}>▼</span>
    </div>
  );
}

function DateFilter({ inputRef, value, onChange, onOpen, onClear, prefix, placeholder, clearLabel }) {
  return (
    <div className="relative w-full sm:w-auto">
      <button
        type="button"
        onClick={onOpen}
        className={`inline-flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition sm:w-44 ${
          value ? activeCls : `${idleCls} hover:bg-[#FAF8F5]`
        }`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Calendar size={15} className="shrink-0 text-[#737873]" />
          <span className="truncate">{value ? `${prefix} : ${formatDate(value)}` : placeholder}</span>
        </span>
        {value && (
          <span
            role="button"
            tabIndex={0}
            aria-label={clearLabel}
            onClick={(e) => { e.stopPropagation(); onClear(); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); onClear(); }
            }}
            className="rounded-full p-0.5 text-[#737873] hover:bg-white hover:text-[#0F3D3E]"
          >
            <X size={14} />
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}

function Field({ label, className = "", children }) {
  return (
    <div className={className}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function Modal({ children, className }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className={className}>{children}</div>
    </div>
  );
}

export default function MesFormations() {
  const [formations, setFormations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("toutes");
  const [togglingFavoriId, setTogglingFavoriId] = useState(null);
  const [inscribingId, setInscribingId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [statutFilter, setStatutFilter] = useState("");
  const [specialiteFilter, setSpecialiteFilter] = useState("");
  const [niveauFilter, setNiveauFilter] = useState("");
  const [langueFilter, setLangueFilter] = useState("");
  const [publicCibleFilter, setPublicCibleFilter] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [dateDebutFilter, setDateDebutFilter] = useState("");
  const [dateFinFilter, setDateFinFilter] = useState("");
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

  const [inscritsModalFormation, setInscritsModalFormation] = useState(null);
  const [inscritsList, setInscritsList] = useState([]);
  const [loadingInscrits, setLoadingInscrits] = useState(false);
  const [inscritsError, setInscritsError] = useState(null);
  const [inscritsSearch, setInscritsSearch] = useState("");

  const fetchFormations = async () => {
    const res = await apiFetch(`${API}/catalogue-medecin`);
    if (res.status === 401) throw new Error("Non connecté. Veuillez vous reconnecter.");
    if (res.status === 403) throw new Error("Accès réservé aux médecins.");
    if (!res.ok) throw new Error("Erreur lors du chargement des formations.");
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  };

  useEffect(() => {
    let cancelled = false;
    fetchFormations()
      .then((data) => !cancelled && setFormations(data))
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError(err.message);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const withReset = (setter) => (value) => {
    setCurrentPage(1);
    setter(value);
  };

  const openInscritsModal = async (formation) => {
    setInscritsModalFormation(formation);
    setInscritsSearch("");
    setInscritsError(null);
    setInscritsList(Array.isArray(formation.inscritsDetails) ? formation.inscritsDetails : []);
    setLoadingInscrits(true);

    try {
      const res = await apiFetch(`${API}/${formation.id}/inscrits`);
      if (res.status === 403) throw new Error("Accès réservé au créateur de la formation.");
      if (res.status === 404) throw new Error("Formation introuvable.");
      if (!res.ok) throw new Error("Erreur lors du chargement de la liste des inscrits.");
      const data = await res.json();
      setInscritsList(Array.isArray(data.inscrits) ? data.inscrits : []);
    } catch (err) {
      setInscritsError(err.message);
    } finally {
      setLoadingInscrits(false);
    }
  };

  const closeInscritsModal = () => {
    setInscritsModalFormation(null);
    setInscritsList([]);
    setInscritsError(null);
    setInscritsSearch("");
  };

  const openEditModal = async (formation) => {
    setEditingFormation(formation);
    setEditError(null);
    setEditLoadFailed(false);
    setLoadingEdit(true);
    setEditForm(toEditForm(formation));

    try {
      const res = await apiFetch(`${API}/${formation.id}`);
      if (res.status === 404) throw new Error("Formation introuvable.");
      if (!res.ok) throw new Error("Erreur lors du chargement de la formation.");
      setEditForm(toEditForm(await res.json()));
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

    const { dateDebut, dateFin, heureDebut, heureFin } = editForm;

    if (dateDebut && dateFin && dateFin < dateDebut) {
      setEditError("La date de fin ne peut pas être antérieure à la date de début.");
      return;
    }
    if (dateDebut && dateFin && dateDebut === dateFin && heureDebut && heureFin && heureFin <= heureDebut) {
      setEditError("L'heure de fin doit être postérieure à l'heure de début.");
      return;
    }

    setSavingEdit(true);

    try {
      const response = await apiFetch(`${API}/${editingFormation.id}`, "PUT", {
        titre: editForm.titre.trim(),
        description: editForm.description.trim(),
        specialite: editForm.specialite || null,
        niveau: editForm.niveau || null,
        langue: editForm.langue || "Français",
        publicCible: editForm.publicCible.trim() || null,
        programme: editForm.programme.trim() || null,
        duree: Number(editForm.duree),
        capaciteMax: editForm.capaciteMax !== "" ? Number(editForm.capaciteMax) : null,
        dateDebut: dateDebut || null,
        dateFin: dateFin || null,
        heureDebut: heureDebut || null,
        heureFin: heureFin || null,
        prix: editForm.gratuit ? 0 : Number(editForm.prix || 0),
        gratuit: editForm.gratuit,
        objectifs: editForm.objectifs.trim() || null,
      });

      if (!response.ok) {
        let message = httpMessage(
          response.status,
          {
            401: "Non connecté. Veuillez vous reconnecter.",
            403: "Vous ne pouvez pas modifier cette formation.",
            404: "Formation introuvable.",
          },
          null
        );
        if (!message) {
          message = "Erreur lors de la modification.";
          try {
            const err = await response.json();
            message = err.error || err.message || message;
          } catch (parseError) {
            console.error(parseError);
          }
        }
        throw new Error(message);
      }

      setFormations(await fetchFormations());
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
      const res = await apiFetch(`${API}/${formation.id}/favori`, "POST");
      if (!res.ok) throw new Error("Impossible de mettre à jour les favoris.");
      const updated = await res.json();
      setFormations((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      console.error(err);
    } finally {
      setTogglingFavoriId(null);
    }
  };

  const handleToggleInscription = async (formation) => {
    if (inscribingId || formation.isMine || formation.statut !== "acceptee") return;

    const isAlreadyInscrit = Boolean(formation.isInscrit);
    const isComplet =
      formation.capaciteMax != null && formation.nombreInscrits >= formation.capaciteMax;

    if (!isAlreadyInscrit && isComplet) {
      alert("Cette formation est complète.");
      return;
    }

    setInscribingId(formation.id);

    try {
      const res = await apiFetch(
        `${API}/${formation.id}/inscription`,
        isAlreadyInscrit ? "DELETE" : "POST"
      );

      if (!res.ok) {
        let msg = isAlreadyInscrit
          ? "Impossible d'annuler votre inscription."
          : "Impossible de finaliser l'inscription.";
        try {
          const errData = await res.json();
          msg = errData.error || errData.message || msg;
        } catch (parseErr) {
          console.error(parseErr);
        }
        throw new Error(msg);
      }

      const updated = await res.json();
      setFormations((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      console.error(err);
      alert(err.message);
    } finally {
      setInscribingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await apiFetch(`${API}/${toDelete.id}`, "DELETE");
      if (!res.ok) {
        throw new Error(
          httpMessage(
            res.status,
            {
              401: "Non connecté. Veuillez vous reconnecter.",
              403: "Vous ne pouvez pas supprimer cette formation.",
              404: "Formation introuvable.",
            },
            "Erreur lors de la suppression."
          )
        );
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
    if (typeof ref.current.showPicker === "function") ref.current.showPicker();
    else {
      ref.current.focus();
      ref.current.click();
    }
  };

  const handleTabChange = withReset(setActiveTab);
  const handleSearchChange = withReset(setSearchQuery);

  const countMine = formations.filter((f) => f.isMine).length;
  const countAutres = formations.length - countMine;
  const countInscrits = formations.filter((f) => f.isInscrit).length;
  const countFavoris = formations.filter((f) => f.isFavori).length;

  const unique = (fn) => [...new Set(formations.map(fn).filter(Boolean))];
  const niveaux = unique((f) => f.niveau);
  const langues = unique((f) => f.langue);
  const publicsCibles = unique((f) => f.publicCible?.trim());

  const filteredFormations = formations.filter((f) => {
    if (activeTab === "mine" && !f.isMine) return false;
    if (activeTab === "autres" && f.isMine) return false;
    if (activeTab === "inscrits" && !f.isInscrit) return false;
    if (activeTab === "favoris" && !f.isFavori) return false;

    const q = searchQuery.trim().toLowerCase();
    if (
      q &&
      !(f.titre?.toLowerCase().includes(q) || f.specialite?.toLowerCase().includes(q) || f.publicCible?.toLowerCase().includes(q))
    )
      return false;

    if (statutFilter && (f.statut || "en_attente") !== statutFilter) return false;
    if (specialiteFilter && f.specialite !== specialiteFilter) return false;
    if (niveauFilter && f.niveau !== niveauFilter) return false;
    if (langueFilter && f.langue !== langueFilter) return false;
    if (publicCibleFilter && f.publicCible?.trim() !== publicCibleFilter) return false;

    if (sortBy === "gratuit" && !f.gratuit) return false;
    if ((sortBy === "payant_asc" || sortBy === "payant_desc") && f.gratuit) return false;

    if (dateDebutFilter) {
      const d = toYMD(f.dateDebut);
      if (!d || d < dateDebutFilter) return false;
    }
    if (dateFinFilter) {
      const d = toYMD(f.dateFin);
      if (!d || d > dateFinFilter) return false;
    }
    return true;
  });

  const getPrix = (f) => Number(f.prix) || 0;
  const getTime = (d) => (d ? new Date(d).getTime() : 0);
  const cmp = (a, b) => (a || "").localeCompare(b || "", "fr", { sensitivity: "base" });
  const textSorts = { specialite: "specialite", langue: "langue", publicCible: "publicCible" };

  const sortedFormations = [...filteredFormations].sort((a, b) => {
    if (sortBy === "payant_asc") return getPrix(a) - getPrix(b);
    if (sortBy === "payant_desc") return getPrix(b) - getPrix(a);
    if (sortBy === "niveau_asc") return (NIVEAUX_ORDRE[a.niveau] || 99) - (NIVEAUX_ORDRE[b.niveau] || 99);
    if (sortBy === "niveau_desc") return (NIVEAUX_ORDRE[b.niveau] || 0) - (NIVEAUX_ORDRE[a.niveau] || 0);

    const [key, dir] = sortBy.split("_");
    if (textSorts[key] && (dir === "asc" || dir === "desc")) {
      return dir === "asc" ? cmp(a[key], b[key]) : cmp(b[key], a[key]);
    }

    if (dateDebutFilter) return getTime(a.dateDebut) - getTime(b.dateDebut);
    if (dateFinFilter) return getTime(a.dateFin) - getTime(b.dateFin);
    return 0;
  });

  const totalPages = Math.max(1, Math.ceil(sortedFormations.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedFormations = sortedFormations.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasActiveFilter = Boolean(
    activeTab !== "toutes" || searchQuery || statutFilter || specialiteFilter || niveauFilter ||
      langueFilter || publicCibleFilter || sortBy || dateDebutFilter || dateFinFilter
  );

  const resetAllFilters = () => {
    setCurrentPage(1);
    setActiveTab("toutes");
    [setSearchQuery, setStatutFilter, setSpecialiteFilter, setNiveauFilter, setLangueFilter,
      setPublicCibleFilter, setSortBy, setDateDebutFilter, setDateFinFilter].forEach((s) => s(""));
  };

  const filteredInscrits = inscritsList.filter((item) => {
    const q = inscritsSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.email?.toLowerCase().includes(q) ||
      item.nom?.toLowerCase().includes(q) ||
      item.prenom?.toLowerCase().includes(q) ||
      item.profil?.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-[#737873]">Chargement des formations...</div>;
  }

  const tabs = [
    { key: "toutes", label: `Toutes (${formations.length})` },
    { key: "mine", label: `Mes formations (${countMine})` },
    { key: "autres", label: `Formations confrères (${countAutres})` },
    { key: "inscrits", label: `Mes inscriptions (${countInscrits})`, check: true },
    { key: "favoris", label: `Mes favoris (${countFavoris})`, heart: true },
  ];

  const sortOptions = [
    ["", "Trier par : Défaut"],
    ["niveau_asc", "Niveau : Débutant → Avancé"],
    ["niveau_desc", "Niveau : Avancé → Débutant"],
    ["specialite_asc", "Spécialité : A → Z"],
    ["specialite_desc", "Spécialité : Z → A"],
    ["langue_asc", "Langue : A → Z"],
    ["langue_desc", "Langue : Z → A"],
    ["publicCible_asc", "Public cible : A → Z"],
    ["publicCible_desc", "Public cible : Z → A"],
    ["gratuit", "Tarif : Gratuit uniquement"],
    ["payant_asc", "Prix : Croissant"],
    ["payant_desc", "Prix : Décroissant"],
  ];

  const options = (list) => list.map((v) => <option key={v} value={v}>{v}</option>);

  const editInput = (name, props = {}) => (
    <input name={name} value={editForm[name]} onChange={handleEditChange} className={inputClass} {...props} />
  );
  const editSelect = (name, children) => (
    <select name={name} value={editForm[name]} onChange={handleEditChange} className={inputClass}>
      {children}
    </select>
  );
  const editTextarea = (name, rows, props = {}) => (
    <textarea name={name} rows={rows} value={editForm[name]} onChange={handleEditChange} className={inputClass} {...props} />
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Formations médicales</h1>
            <p className="text-sm text-[#737873]">
              Gérez vos propres formations et inscrivez-vous à celles validées de vos confrères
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
          <>
            <div className="mb-6 flex flex-wrap gap-2 border-b border-[#E6E1D5] pb-4">
              {tabs.map(({ key, label, heart, check }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleTabChange(key)}
                  className={`rounded-xl px-4 py-2 text-sm font-medium transition ${heart || check ? "inline-flex items-center gap-1.5" : ""} ${
                    activeTab === key
                      ? "bg-[#0F3D3E] text-white shadow-sm"
                      : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
                  }`}
                >
                  {check && (
                    <CheckCircle2 size={15} className={activeTab === key ? "text-emerald-300" : "text-[#2A6B59]"} />
                  )}
                  {heart && (
                    <Heart size={15} className={activeTab === key ? "fill-red-400 text-red-400" : "text-red-500"} />
                  )}
                  {label}
                </button>
              ))}
            </div>

            <div className="mb-6 flex flex-col gap-3">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="relative w-full xl:max-w-xs">
                  <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]" />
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
                  <FilterSelect value={statutFilter} onChange={withReset(setStatutFilter)} label="Filtrer par statut" width="sm:w-44" icon={Filter}>
                    <option value="">Statut : Tous</option>
                    <option value="acceptee">Acceptée</option>
                    <option value="en_attente">En attente</option>
                    <option value="refusee">Refusée</option>
                  </FilterSelect>

                  <FilterSelect value={specialiteFilter} onChange={withReset(setSpecialiteFilter)} label="Filtrer par spécialité" width="sm:w-48">
                    <option value="">Spécialité : Toutes</option>
                    {options(SPECIALITES)}
                  </FilterSelect>

                  <FilterSelect value={niveauFilter} onChange={withReset(setNiveauFilter)} label="Filtrer par niveau" width="sm:w-44">
                    <option value="">Niveau : Tous</option>
                    {options(niveaux.length > 0 ? niveaux : ["Débutant", "Intermédiaire", "Avancé"])}
                  </FilterSelect>

                  <FilterSelect value={langueFilter} onChange={withReset(setLangueFilter)} label="Filtrer par langue" width="sm:w-44">
                    <option value="">Langue : Toutes</option>
                    {options(langues.length > 0 ? langues : ["Français", "Anglais", "Arabe"])}
                  </FilterSelect>

                  {publicsCibles.length > 0 && (
                    <FilterSelect value={publicCibleFilter} onChange={withReset(setPublicCibleFilter)} label="Filtrer par public cible" width="sm:w-52">
                      <option value="">Public cible : Tous</option>
                      {options(publicsCibles)}
                    </FilterSelect>
                  )}

                  <FilterSelect value={sortBy} onChange={withReset(setSortBy)} label="Trier les formations" width="sm:w-56" icon={ArrowUpDown}>
                    {sortOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </FilterSelect>

                  <DateFilter
                    inputRef={dateDebutInputRef}
                    value={dateDebutFilter}
                    onChange={withReset(setDateDebutFilter)}
                    onOpen={() => openCalendar(dateDebutInputRef)}
                    onClear={() => withReset(setDateDebutFilter)("")}
                    prefix="Début"
                    placeholder="Date début"
                    clearLabel="Effacer la date de début"
                  />

                  <DateFilter
                    inputRef={dateFinInputRef}
                    value={dateFinFilter}
                    onChange={withReset(setDateFinFilter)}
                    onOpen={() => openCalendar(dateFinInputRef)}
                    onClear={() => withReset(setDateFinFilter)("")}
                    prefix="Fin"
                    placeholder="Date fin"
                    clearLabel="Effacer la date de fin"
                  />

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
          </>
        )}

        {error && <div className={`mb-6 ${errBox}`}>{error}</div>}

        {!error && formations.length === 0 ? (
          <div className={emptyBox}>
            <BookOpen className="mx-auto h-12 w-12 text-[#D4AF37]" />
            <p className="mt-4 text-[#737873]">Aucune formation pour le moment</p>
            <Link to="/dashboard/medecin/formations/ajouter" className="mt-4 inline-block text-sm font-semibold text-[#0F3D3E] hover:underline">
              Créer votre première formation →
            </Link>
          </div>
        ) : !error && sortedFormations.length === 0 ? (
          <div className={emptyBox}>
            <Filter className="mx-auto h-10 w-10 text-[#737873]" />
            <p className="mt-4 text-[#737873]">Aucune formation trouvée avec les critères sélectionnés.</p>
            {hasActiveFilter && (
              <button type="button" onClick={resetAllFilters} className="mt-3 text-sm font-semibold text-[#0F3D3E] hover:underline">
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2">
              {paginatedFormations.map((f) => {
                const statut = STATUT_UI[f.statut] || STATUT_UI.en_attente;
                const favLabel = f.isFavori ? "Retirer des favoris" : "Ajouter aux favoris";
                const isComplet = f.capaciteMax != null && f.nombreInscrits >= f.capaciteMax;
                const isInscribing = inscribingId === f.id;
                const inscritsCountText = f.capaciteMax != null
                  ? `${f.nombreInscrits ?? 0}/${f.capaciteMax} inscrits`
                  : `${f.nombreInscrits ?? 0} inscrits`;

                return (
                  <div key={f.id} className="flex flex-col rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:shadow-md">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {f.isMine ? (
                          <span className={`${tagCls} ${statut.cls}`}>{statut.label}</span>
                        ) : (
                          <span className={`inline-flex items-center gap-1 bg-[#F3EFE6] text-[#0F3D3E] ${tagCls}`}>
                            <UserCheck size={12} />
                            Confrère
                          </span>
                        )}
                        {f.isInscrit && (
                          <span className={`inline-flex items-center gap-1 bg-[#0F3D3E] text-white ${tagCls}`}>
                            <Check size={12} /> Inscrit
                          </span>
                        )}
                        {f.specialite && <span className={`bg-[#F3EFE6] text-[#0F3D3E] ${tagCls}`}>{f.specialite}</span>}
                        {f.niveau && <span className={`bg-[#FAF8F5] text-[#737873] ${tagCls}`}>{f.niveau}</span>}
                      </div>

                      {f.statut === "acceptee" && (
                        <button
                          type="button"
                          disabled={togglingFavoriId === f.id}
                          onClick={() => handleToggleFavori(f)}
                          title={favLabel}
                          aria-label={favLabel}
                          className={`rounded-full p-2 transition ${
                            f.isFavori
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-[#FAF8F5] text-[#737873] hover:bg-[#F3EFE6] hover:text-red-500"
                          } disabled:opacity-50`}
                        >
                          <Heart size={16} className={f.isFavori ? "fill-red-500 text-red-500" : ""} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 font-semibold text-[#0F3D3E]">{f.titre}</h3>
                      {f.gratuit ? (
                        <span className={`bg-green-100 text-green-700 ${tagCls}`}>Gratuit</span>
                      ) : (
                        <span className={`whitespace-nowrap bg-[#FAF8F5] text-[#0F3D3E] ${tagCls}`}>{f.prix} DT</span>
                      )}
                    </div>

                    {!f.isMine && f.createdBy && (
                      <p className="mt-1 truncate text-xs text-[#737873]">
                        Proposée par : <span className="font-medium text-[#0F3D3E]">{f.createdBy}</span>
                      </p>
                    )}

                    <p className="mt-2 line-clamp-2 text-sm text-[#737873]">{f.description}</p>

                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#737873]">
                      <span className={metaCls}><Clock size={14} /> {f.duree}h</span>
                      {f.langue && <span className={metaCls}><Globe size={14} /> {f.langue}</span>}
                      {f.publicCible && <span className={metaCls}><UserCheck size={14} /> {f.publicCible}</span>}
                      {f.isMine ? (
                        <button
                          type="button"
                          onClick={() => openInscritsModal(f)}
                          className={`${metaCls} underline decoration-dotted underline-offset-2 transition hover:text-[#0F3D3E] ${
                            isComplet ? "font-semibold text-red-600" : "font-medium text-[#0F3D3E]"
                          }`}
                        >
                          <Users size={14} />
                          {inscritsCountText}
                        </button>
                      ) : (
                        <span className={`${metaCls} ${isComplet ? "font-semibold text-red-600" : ""}`}>
                          <Users size={14} />
                          {inscritsCountText}
                        </span>
                      )}
                      {f.dateDebut && (
                        <span className={metaCls}>
                          <Calendar size={14} /> {formatDate(f.dateDebut)}
                          {f.dateFin && ` → ${formatDate(f.dateFin)}`}
                          {(f.heureDebut || f.heureFin) && ` (${f.heureDebut || "?"}-${f.heureFin || "?"})`}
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
                      <div className="flex flex-wrap gap-2 border-t border-[#E6E1D5] pt-4">
                        <Link
                          to={`/dashboard/medecin/formations/${f.id}`}
                          className={`${cardBtn} border-[#E6E1D5] text-[#0F3D3E] hover:bg-[#FAF8F5]`}
                        >
                          <Eye size={14} /> Voir
                        </Link>
                        {!f.isMine && f.statut === "acceptee" && (
                          <button
                            type="button"
                            onClick={() => handleToggleInscription(f)}
                            disabled={isInscribing || (!f.isInscrit && isComplet)}
                            className={`${cardBtn} disabled:cursor-not-allowed disabled:opacity-50 ${
                              f.isInscrit
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                : isComplet
                                  ? "border-gray-200 bg-gray-100 text-gray-500"
                                  : "border-[#0F3D3E] bg-[#0F3D3E] text-white hover:bg-[#082829]"
                            }`}
                          >
                            {isInscribing ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : f.isInscrit ? (
                              <>
                                <CheckCircle2 size={14} /> Inscrit (Annuler)
                              </>
                            ) : isComplet ? (
                              "Complet"
                            ) : (
                              <>
                                <UserPlus size={14} /> S'inscrire
                              </>
                            )}
                          </button>
                        )}
                        {f.isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() => openInscritsModal(f)}
                              className={`${cardBtn} border-[#0F3D3E]/20 bg-[#F3EFE6]/60 text-[#0F3D3E] hover:bg-[#F3EFE6]`}
                            >
                              <Users size={14} /> Inscrits ({f.nombreInscrits ?? 0})
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(f)}
                              className={`${cardBtn} border-[#E6E1D5] text-[#0F3D3E] hover:bg-[#FAF8F5]`}
                            >
                              <Pencil size={14} /> Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => { setDeleteError(null); setToDelete(f); }}
                              className={`${cardBtn} border-red-200 text-red-600 hover:bg-red-50`}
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

      {inscritsModalFormation && (
        <Modal className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E6E1D5] bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">Liste des inscrits</h2>
              <p className="mt-0.5 line-clamp-1 text-xs text-[#737873]">
                {inscritsModalFormation.titre} •{" "}
                <span className="font-semibold text-[#0F3D3E]">
                  {inscritsModalFormation.capaciteMax != null
                    ? `${inscritsList.length} / ${inscritsModalFormation.capaciteMax} places`
                    : `${inscritsList.length} inscrit(s)`}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={closeInscritsModal}
              aria-label="Fermer"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#F3EFE6]"
            >
              <X size={18} />
            </button>
          </div>

          {!loadingInscrits && !inscritsError && inscritsList.length > 0 && (
            <div className="border-b border-[#E6E1D5] bg-white px-6 py-3">
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]" />
                <input
                  type="text"
                  value={inscritsSearch}
                  onChange={(e) => setInscritsSearch(e.target.value)}
                  placeholder="Rechercher un participant par nom, email ou profil..."
                  className="w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2 pl-9 pr-9 text-sm text-[#0F3D3E] placeholder-[#737873] focus:border-[#0F3D3E] focus:bg-white focus:outline-none"
                />
                {inscritsSearch && (
                  <button
                    type="button"
                    onClick={() => setInscritsSearch("")}
                    aria-label="Effacer la recherche"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737873] hover:text-[#0F3D3E]"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-6">
            {loadingInscrits ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#737873]">
                <Loader2 size={18} className="animate-spin" />
                Chargement de la liste des inscrits...
              </div>
            ) : inscritsError ? (
              <div className={errBox}>{inscritsError}</div>
            ) : inscritsList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-[#FAF8F5] py-12 text-center">
                <Users className="mx-auto h-10 w-10 text-[#737873]" />
                <p className="mt-3 text-sm font-medium text-[#0F3D3E]">Aucun inscrit pour le moment</p>
                <p className="mt-1 text-xs text-[#737873]">
                  Les participants apparaîtront ici dès leur inscription à votre formation.
                </p>
              </div>
            ) : filteredInscrits.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#737873]">
                Aucun inscrit ne correspond à votre recherche.
              </p>
            ) : (
              <ul className="divide-y divide-[#E6E1D5] rounded-xl border border-[#E6E1D5] bg-white">
                {filteredInscrits.map((participant, index) => {
                  const fullName = `${participant.prenom || ""} ${participant.nom || ""}`.trim();
                  const initial = (fullName || participant.email || "?").charAt(0).toUpperCase();

                  return (
                    <li
                      key={participant.email || index}
                      className="flex flex-col justify-between gap-3 px-4 py-3.5 transition hover:bg-[#FAF8F5] sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-sm font-semibold text-white">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0F3D3E]">
                            {fullName || participant.email}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#737873]">
                            <Mail size={12} className="shrink-0" />
                            <span className="truncate">{participant.email}</span>
                          </p>
                        </div>
                      </div>

                      <span
                        className={`self-start rounded-full px-3 py-1 text-xs font-medium sm:self-center ${
                          participant.profil === "Médecin"
                            ? "bg-[#F3EFE6] text-[#0F3D3E]"
                            : participant.profil === "Étudiant"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {participant.profil}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex justify-end border-t border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4">
            <button type="button" onClick={closeInscritsModal} className={modalBtn}>
              Fermer
            </button>
          </div>
        </Modal>
      )}

      {editingFormation && (
        <Modal className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6E1D5] bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">Modifier la formation</h2>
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
              <div className={errBox}>{editError}</div>
            ) : (
              <form id="edit-formation-form" onSubmit={handleEditSubmit} className="space-y-6">
                {editError && <div className={errBox}>{editError}</div>}

                <Field label="Titre de la formation *">
                  {editInput("titre", { type: "text", required: true, placeholder: "Ex: Gestes d'urgence et réanimation cardio-pulmonaire" })}
                </Field>

                <div className="grid gap-6 sm:grid-cols-3">
                  <Field label="Spécialité">
                    {editSelect("specialite", <><option value="">Sélectionner...</option>{options(SPECIALITES)}</>)}
                  </Field>
                  <Field label="Niveau">
                    {editSelect("niveau", <><option value="">Sélectionner...</option>{options(["Débutant", "Intermédiaire", "Avancé"])}</>)}
                  </Field>
                  <Field label="Langue">{editSelect("langue", options(["Français", "Anglais", "Arabe"]))}</Field>
                </div>

                <Field label="Public cible">
                  {editInput("publicCible", { type: "text", placeholder: "Ex: Étudiants en médecine (DCEM2 - Internes), médecins généralistes" })}
                </Field>

                <Field label="Description *">
                  {editTextarea("description", 4, { required: true, placeholder: "Décrivez le contenu de la formation..." })}
                </Field>

                <Field label="Programme détaillé">
                  {editTextarea("programme", 5, { placeholder: "Module 1 : ...\nModule 2 : ..." })}
                </Field>

                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Durée (heures) *">
                    {editInput("duree", { type: "number", required: true, min: "1", placeholder: "Ex: 40" })}
                  </Field>
                  <Field label="Capacité maximale (places)">
                    {editInput("capaciteMax", { type: "number", min: "1", placeholder: "Ex: 30" })}
                  </Field>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Date de début">{editInput("dateDebut", { type: "date" })}</Field>
                  <Field label="Date de fin">
                    {editInput("dateFin", { type: "date", min: editForm.dateDebut || undefined })}
                  </Field>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Heure de début">{editInput("heureDebut", { type: "time" })}</Field>
                  <Field label="Heure de fin">{editInput("heureFin", { type: "time" })}</Field>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Prix (DT)">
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
                  </Field>
                  <div className="flex items-end">
                    <label className="flex cursor-pointer select-none items-center gap-3">
                      <input
                        type="checkbox"
                        name="gratuit"
                        checked={editForm.gratuit}
                        onChange={handleEditChange}
                        className="h-5 w-5 rounded border-[#E6E1D5] text-[#0F3D3E] focus:ring-[#0F3D3E]"
                      />
                      <span className="text-sm font-medium text-[#0F3D3E]">Formation gratuite</span>
                    </label>
                  </div>
                </div>

                <Field label="Objectifs pédagogiques">
                  {editTextarea("objectifs", 3, { placeholder: "Ce que l'étudiant saura faire à la fin de la formation..." })}
                </Field>
              </form>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4 sm:flex-row sm:justify-end">
            <button type="button" disabled={savingEdit} onClick={closeEditModal} className={modalBtn}>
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
        </Modal>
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

            {deleteError && <div className={`mt-4 ${errBox}`}>{deleteError}</div>}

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