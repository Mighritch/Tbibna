import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Search,
  ArrowUpDown,
  MapPin,
  Users,
  Clock,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Hourglass,
  Pencil,
  Trash2,
  Eye,
  Heart,
  UserCheck,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Tag,
  Stethoscope,
  CalendarCog,
  X,
  AlertCircle,
  Star,
  Award,
  Printer,
  Download,
} from "lucide-react";

const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : "—";

const ITEMS_PER_PAGE = 4;

const INITIAL_FORM = {
  titre: "",
  typeEvenement: "congres",
  specialite: "",
  publicCible: "les_deux",
  description: "",
  programme: "",
  objectifs: "",
  dateDebut: "",
  dateFin: "",
  dateLimiteInscription: "",
  localisation: "",
  nombreDeParticipant: "",
  prix: "0",
};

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

const STATUTS = {
  en_attente: {
    label: "En attente",
    cls: "bg-amber-100 text-amber-800",
    icon: Hourglass,
    info: "En attente de validation par l'administrateur. Non visible sur la plateforme.",
    infoCls: "bg-amber-50 text-amber-800",
  },
  accepte: {
    label: "Accepté",
    cls: "bg-emerald-100 text-emerald-800",
    icon: CheckCircle2,
    info: "Validé par l'administrateur : cet évènement est publié sur la plateforme.",
    infoCls: "bg-emerald-50 text-emerald-800",
  },
  refuse: {
    label: "Refusé",
    cls: "bg-red-100 text-red-800",
    icon: XCircle,
    info: "Refusé par l'administrateur : cet évènement n'est pas publié.",
    infoCls: "bg-red-50 text-red-700",
  },
};

const TRIS = {
  date: { label: "Date (par défaut)", fn: null },
  type_asc: {
    label: "Type : A → Z",
    fn: (a, b) =>
      (TYPES_LABELS[a.typeEvenement] ?? a.typeEvenement ?? "").localeCompare(
        TYPES_LABELS[b.typeEvenement] ?? b.typeEvenement ?? "",
        "fr"
      ),
  },
  type_desc: {
    label: "Type : Z → A",
    fn: (a, b) =>
      (TYPES_LABELS[b.typeEvenement] ?? b.typeEvenement ?? "").localeCompare(
        TYPES_LABELS[a.typeEvenement] ?? a.typeEvenement ?? "",
        "fr"
      ),
  },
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
  note_desc: {
    label: "Note : meilleure → moins bonne",
    fn: (a, b) => (b.noteMoyenne ?? -1) - (a.noteMoyenne ?? -1),
  },
  note_asc: {
    label: "Note : croissante",
    fn: (a, b) => (a.noteMoyenne ?? 6) - (b.noteMoyenne ?? 6),
  },
};

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#181919] outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10";

function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-[#0F3D3E]">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function toDatetimeLocal(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function validateForm(f) {
  const e = {};
  if (!f.titre.trim()) e.titre = "Le titre est obligatoire.";
  if (!["congres", "conference", "seminaire"].includes(f.typeEvenement)) {
    e.typeEvenement = "Le type d'évènement est obligatoire.";
  }
  if (!f.specialite.trim()) e.specialite = "La spécialité est obligatoire.";
  if (!["etudiants", "medecins", "les_deux"].includes(f.publicCible)) {
    e.publicCible = "Le public cible est obligatoire.";
  }
  if (!f.description.trim()) e.description = "La description est obligatoire.";
  if (!f.programme.trim()) e.programme = "Le programme est obligatoire.";
  if (!f.objectifs.trim()) e.objectifs = "Les objectifs sont obligatoires.";
  if (!f.localisation.trim()) e.localisation = "La localisation est obligatoire.";
  if (!f.dateDebut) e.dateDebut = "La date de début est obligatoire.";
  if (!f.dateFin) e.dateFin = "La date de fin est obligatoire.";
  if (f.dateDebut && f.dateFin && new Date(f.dateFin) <= new Date(f.dateDebut)) {
    e.dateFin = "La date de fin doit être postérieure à la date de début.";
  }
  if (
    f.dateLimiteInscription &&
    f.dateDebut &&
    new Date(f.dateLimiteInscription) > new Date(f.dateDebut)
  ) {
    e.dateLimiteInscription =
      "La date limite d'inscription ne peut pas être postérieure à la date de début.";
  }
  if (!Number.isInteger(Number(f.nombreDeParticipant)) || Number(f.nombreDeParticipant) < 1) {
    e.nombreDeParticipant = "Le nombre de participants doit être supérieur à 0.";
  }
  if (f.prix === "" || Number(f.prix) < 0 || Number.isNaN(Number(f.prix))) {
    e.prix = "Le prix ne peut pas être négatif.";
  }
  return e;
}

function getInscriptionStatus(e) {
  const isTermine = Boolean(e.isEvenementTermine);
  const isCommence = Boolean(e.isEvenementCommence);
  const isDateLimiteDepassee = Boolean(e.isDateLimiteDepassee);
  const isComplet = Boolean(e.isComplet);

  if (isTermine) {
    return { blocked: true, label: "Terminé" };
  }
  if (isCommence) {
    return { blocked: true, label: "Évènement commencé" };
  }
  if (isDateLimiteDepassee) {
    return { blocked: true, label: "Inscriptions closes" };
  }
  if (isComplet) {
    return { blocked: true, label: "Complet" };
  }
  return { blocked: false, label: "S'inscrire" };
}

function StarRating({
  evenement,
  disabled,
  hoverValue,
  onHover,
  onRate,
  onDelete,
}) {
  const activeValue = hoverValue ?? evenement.maNote ?? 0;

  return (
    <div className="mt-4 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-[#0F3D3E]">
          <Star size={14} className="fill-amber-400 text-amber-400" />
          {evenement.noteMoyenne !== null && evenement.noteMoyenne !== undefined ? (
            <>
              <span className="font-bold">{evenement.noteMoyenne} / 5</span>
              <span className="text-[#737873]">
                ({evenement.nombreNotes} avis)
              </span>
            </>
          ) : (
            <span className="text-[#737873]">Aucune note</span>
          )}
        </div>

        {evenement.peutNoter && (
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-0.5"
              onMouseLeave={() => onHover(evenement.id, null)}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={disabled}
                  onMouseEnter={() => onHover(evenement.id, value)}
                  onClick={() => onRate(evenement, value)}
                  aria-label={`Noter ${value} sur 5`}
                  title={`Noter ${value} / 5`}
                  className="p-0.5 transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Star
                    size={16}
                    className={
                      value <= activeValue
                        ? "fill-amber-400 text-amber-400"
                        : "text-[#C8C3B8]"
                    }
                  />
                </button>
              ))}
            </div>

            {evenement.maNote && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onDelete(evenement)}
                className="text-[11px] font-medium text-red-600 hover:underline disabled:opacity-50"
              >
                Retirer
              </button>
            )}
          </div>
        )}
      </div>

      {evenement.peutNoter && (
        <p className="mt-1 text-[11px] text-[#737873]">
          {evenement.maNote
            ? `Votre note : ${evenement.maNote} / 5`
            : "Cliquez sur une étoile pour noter cet évènement"}
        </p>
      )}
    </div>
  );
}

export default function MesEvenements() {
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [togglingFavoriId, setTogglingFavoriId] = useState(null);
  const [inscribingId, setInscribingId] = useState(null);
  const [ratingId, setRatingId] = useState(null);
  const [hoverRatings, setHoverRatings] = useState({});

  const [activeTab, setActiveTab] = useState("tous");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("tous");
  const [sortBy, setSortBy] = useState("date");
  const [currentPage, setCurrentPage] = useState(1);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_FORM);
  const [editErrors, setEditErrors] = useState({});
  const [editGlobalError, setEditGlobalError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [inscritsModal, setInscritsModal] = useState(null);
  const [attestationModal, setAttestationModal] = useState(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/evenements", { credentials: "include" });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) setEvenements(Array.isArray(data) ? data : []);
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

  const countMine = useMemo(
    () => evenements.filter((e) => e.isMine).length,
    [evenements]
  );
  const countAutres = useMemo(
    () => evenements.filter((e) => !e.isMine).length,
    [evenements]
  );
  const countFavoris = useMemo(
    () => evenements.filter((e) => e.isFavori).length,
    [evenements]
  );
  const countInscriptions = useMemo(
    () => evenements.filter((e) => e.isInscrit).length,
    [evenements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    let list = evenements.filter((e) => {
      if (activeTab === "mine" && !e.isMine) return false;
      if (activeTab === "autres" && e.isMine) return false;
      if (activeTab === "favoris" && !e.isFavori) return false;
      if (activeTab === "inscriptions" && !e.isInscrit) return false;
      if (typeFilter !== "tous" && e.typeEvenement !== typeFilter) return false;
      if (q && !(e.titre ?? "").toLowerCase().includes(q)) return false;
      return true;
    });

    const sorter = TRIS[sortBy]?.fn;
    if (sorter) list = [...list].sort(sorter);

    return list;
  }, [evenements, activeTab, search, typeFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedEvenements = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filtered, safeCurrentPage]);

  const openAttestation = async (ev) => {
    setAttestationModal({ eventId: ev.id, loading: true, error: "", data: null });

    try {
      const res = await fetch(`/api/evenements/${ev.id}/attestation`, {
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Impossible de charger l'attestation.");
      }

      setAttestationModal({ eventId: ev.id, loading: false, error: "", data });
    } catch (err) {
      setAttestationModal({
        eventId: ev.id,
        loading: false,
        error: err.message || "Impossible de charger l'attestation.",
        data: null,
      });
    }
  };

  const handleDownloadPdf = async (eventId, numero) => {
    if (downloadingPdfId) return;
    setDownloadingPdfId(eventId);
    setError("");

    try {
      const res = await fetch(`/api/evenements/${eventId}/attestation/pdf`, {
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Impossible de télécharger l'attestation en PDF.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attestation-${numero || eventId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Impossible de télécharger l'attestation en PDF.");
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleToggleFavori = async (ev) => {
    if (togglingFavoriId || ev.statut !== "accepte") return;
    setTogglingFavoriId(ev.id);

    try {
      const res = await fetch(`/api/evenements/${ev.id}/favori`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Impossible de mettre à jour les favoris.");
      }

      const updated = await res.json();
      setEvenements((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setError(err.message || "Erreur lors de la mise à jour du favori.");
    } finally {
      setTogglingFavoriId(null);
    }
  };

  const handleToggleInscription = async (ev) => {
    if (inscribingId || ev.isMine || ev.statut !== "accepte") return;
    setInscribingId(ev.id);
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
        throw new Error(data.message || "Erreur lors de l'inscription.");
      }

      setEvenements((prev) =>
        prev.map((item) => (item.id === data.id ? data : item))
      );
      setSuccessMessage(
        data.isInscrit
          ? `Vous êtes inscrit à « ${data.titre} ». Votre attestation d'inscription (${data.attestationNumero ?? ""}) a été générée.`
          : `Votre inscription à « ${data.titre} » a été annulée.`
      );
    } catch (err) {
      setError(err.message || "Impossible de mettre à jour votre inscription.");
    } finally {
      setInscribingId(null);
    }
  };

  const handleHoverRating = (id, value) => {
    setHoverRatings((prev) => ({ ...prev, [id]: value }));
  };

  const handleNoter = async (ev, note) => {
    if (ratingId || ev.isMine || ev.statut !== "accepte") return;
    setRatingId(ev.id);
    setError("");
    setSuccessMessage("");

    try {
      const res = await fetch(`/api/evenements/${ev.id}/note`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Impossible d'enregistrer votre note.");
      }

      setEvenements((prev) =>
        prev.map((item) => (item.id === data.id ? data : item))
      );
      setSuccessMessage(`Votre note (${note}/5) pour « ${data.titre} » a été enregistrée.`);
    } catch (err) {
      setError(err.message || "Impossible d'enregistrer votre note.");
    } finally {
      setRatingId(null);
    }
  };

  const handleSupprimerNote = async (ev) => {
    if (ratingId || ev.isMine || ev.statut !== "accepte") return;
    setRatingId(ev.id);
    setError("");
    setSuccessMessage("");

    try {
      const res = await fetch(`/api/evenements/${ev.id}/note`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Impossible de supprimer votre note.");
      }

      setEvenements((prev) =>
        prev.map((item) => (item.id === data.id ? data : item))
      );
      setSuccessMessage(`Votre note pour « ${data.titre} » a été supprimée.`);
    } catch (err) {
      setError(err.message || "Impossible de supprimer votre note.");
    } finally {
      setRatingId(null);
    }
  };

  const handleDelete = async (id, titre) => {
    if (!window.confirm(`Voulez-vous vraiment supprimer l'évènement « ${titre} » ?`)) {
      return;
    }

    setDeletingId(id);
    setError("");

    try {
      const res = await fetch(`/api/evenements/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la suppression.");
      }

      setEvenements((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || "Impossible de supprimer l'évènement.");
    } finally {
      setDeletingId(null);
    }
  };

  const openInscritsModal = async (ev) => {
    setInscritsModal({ id: ev.id, titre: ev.titre, loading: true, error: "", list: [] });

    const update = (changes) =>
      setInscritsModal((prev) =>
        prev && prev.id === ev.id ? { ...prev, ...changes } : prev
      );

    try {
      const res = await fetch(`/api/evenements/${ev.id}/inscrits`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Impossible de charger la liste des inscrits.");
      }

      update({ loading: false, list: Array.isArray(data) ? data : [] });
    } catch (err) {
      update({
        loading: false,
        error: err.message || "Impossible de charger la liste des inscrits.",
      });
    }
  };

  const openEditModal = (ev) => {
    setEditingId(ev.id);
    setEditForm({
      titre: ev.titre ?? "",
      typeEvenement: ev.typeEvenement ?? "congres",
      specialite: ev.specialite ?? "",
      publicCible: ev.publicCible ?? "les_deux",
      description: ev.description ?? "",
      programme: ev.programme ?? "",
      objectifs: ev.objectifs ?? "",
      dateDebut: toDatetimeLocal(ev.dateDebut),
      dateFin: toDatetimeLocal(ev.dateFin),
      dateLimiteInscription: toDatetimeLocal(ev.dateLimiteInscription),
      localisation: ev.localisation ?? "",
      nombreDeParticipant: String(ev.nombreDeParticipant ?? ""),
      prix: String(ev.prix ?? "0"),
    });
    setEditErrors({});
    setEditGlobalError("");
  };

  const closeEditModal = () => {
    if (editSubmitting) return;
    setEditingId(null);
    setEditErrors({});
    setEditGlobalError("");
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
    setEditErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditGlobalError("");

    const clientErrors = validateForm(editForm);
    if (Object.keys(clientErrors).length) {
      setEditErrors(clientErrors);
      return;
    }

    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/evenements/${editingId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: editForm.titre.trim(),
          typeEvenement: editForm.typeEvenement,
          specialite: editForm.specialite.trim(),
          publicCible: editForm.publicCible,
          description: editForm.description.trim(),
          programme: editForm.programme.trim(),
          objectifs: editForm.objectifs.trim(),
          localisation: editForm.localisation.trim(),
          dateDebut: editForm.dateDebut,
          dateFin: editForm.dateFin,
          dateLimiteInscription: editForm.dateLimiteInscription || null,
          nombreDeParticipant: Number(editForm.nombreDeParticipant),
          prix: Number(editForm.prix),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 422) {
        setEditErrors(data.errors || {});
        setEditGlobalError(data.message || "Formulaire invalide.");
        return;
      }

      if (!res.ok) {
        setEditGlobalError(
          data.message || "Une erreur est survenue lors de la modification."
        );
        return;
      }

      setEvenements((prev) =>
        prev.map((item) => (item.id === data.id ? data : item))
      );
      setEditingId(null);
    } catch {
      setEditGlobalError("Impossible de contacter le serveur.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setCurrentPage(1);
  };

  const handleTypeFilterChange = (e) => {
    setTypeFilter(e.target.value);
    setCurrentPage(1);
  };

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
    setCurrentPage(1);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">
            Évènements médicaux
          </h1>
          <p className="mt-1 text-sm text-[#737873]">
            Gérez vos évènements et explorez ceux publiés par vos confrères
          </p>
        </div>

        <Link
          to="/dashboard/medecin/evenements/ajouter"
          className="inline-flex items-center gap-2 rounded-xl border border-[#E6E1D5] bg-white px-5 py-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E]/30 hover:bg-[#FAF8F5] hover:shadow-md"
        >
          <Plus size={16} /> Ajouter un évènement
        </Link>
      </div>

      {!loading && evenements.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2 border-b border-[#E6E1D5] pb-4">
          <button
            type="button"
            onClick={() => handleTabChange("tous")}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "tous"
                ? "bg-[#0F3D3E] text-white shadow-sm"
                : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            Tous ({evenements.length})
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("mine")}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "mine"
                ? "bg-[#0F3D3E] text-white shadow-sm"
                : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            Mes évènements ({countMine})
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("autres")}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "autres"
                ? "bg-[#0F3D3E] text-white shadow-sm"
                : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            Evènements confrères ({countAutres})
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("inscriptions")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "inscriptions"
                ? "bg-[#0F3D3E] text-white shadow-sm"
                : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            <CheckCircle2
              size={15}
              className={
                activeTab === "inscriptions" ? "text-emerald-300" : "text-[#2A6B59]"
              }
            />
            Mes inscriptions ({countInscriptions})
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("favoris")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "favoris"
                ? "bg-[#0F3D3E] text-white shadow-sm"
                : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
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

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative w-full sm:w-80">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
          />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Rechercher par titre..."
            className="w-full rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]"
          />
        </div>

        <div className="relative w-full sm:w-52">
          <Tag
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
          />
          <select
            value={typeFilter}
            onChange={handleTypeFilterChange}
            className="w-full appearance-none rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]"
          >
            <option value="tous">Tous les types</option>
            {Object.entries(TYPES_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-60">
          <ArrowUpDown
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
          />
          <select
            value={sortBy}
            onChange={handleSortChange}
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
          {search.trim() || activeTab !== "tous" || typeFilter !== "tous"
            ? "Aucun évènement ne correspond à vos filtres."
            : "Aucun évènement pour le moment."}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        {paginatedEvenements.map((e) => {
          const st = STATUTS[e.statut] ?? STATUTS.en_attente;
          const StatutIcon = st.icon;
          const isAccepte = e.statut === "accepte";
          const nombreInscrits = e.nombreInscrits ?? 0;
          const placesRestantes =
            e.placesRestantes ?? Math.max(0, (e.nombreDeParticipant ?? 0) - nombreInscrits);
          const isComplet = Boolean(e.isComplet);
          const reserveEtudiants = e.publicCible === "etudiants";
          const inscriptionStatus = getInscriptionStatus(e);

          return (
            <article
              key={e.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  {e.isMine ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}
                    >
                      <StatutIcon size={13} /> {st.label}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-3 py-1 text-xs font-semibold text-[#0F3D3E]">
                      <UserCheck size={13} className="text-[#2A6B59]" /> Confrère
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <span className="shrink-0 rounded-full bg-[#EBF3F0] px-3 py-1 text-xs font-bold text-[#2A6B59]">
                      {e.prix > 0 ? `${e.prix} DT` : "Gratuit"}
                    </span>

                    {isAccepte && (
                      <button
                        type="button"
                        disabled={togglingFavoriId === e.id}
                        onClick={() => handleToggleFavori(e)}
                        title={
                          e.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"
                        }
                        aria-label={
                          e.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"
                        }
                        className={`rounded-full p-2 transition ${
                          e.isFavori
                            ? "bg-red-50 text-red-600 hover:bg-red-100"
                            : "bg-[#FAF8F5] text-[#737873] hover:bg-[#EBF3F0] hover:text-red-500"
                        } disabled:opacity-50`}
                      >
                        <Heart
                          size={15}
                          className={e.isFavori ? "fill-red-500 text-red-500" : ""}
                        />
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="text-lg font-semibold text-[#0F3D3E]">{e.titre}</h2>

                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {e.typeEvenement && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-0.5 font-semibold text-white">
                      <Tag size={12} />
                      {TYPES_LABELS[e.typeEvenement] ?? e.typeEvenement}
                    </span>
                  )}
                  {e.specialite && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 py-0.5 font-medium text-[#0F3D3E]">
                      <Stethoscope size={12} className="text-[#2A6B59]" />
                      {e.specialite}
                    </span>
                  )}
                  {e.publicCible && (
                    <span className="rounded-full bg-[#EBF3F0] px-2.5 py-0.5 font-medium text-[#2A6B59]">
                      {PUBLICS_LABELS[e.publicCible] ?? e.publicCible}
                    </span>
                  )}
                </div>

                {!e.isMine && e.auteurNom && (
                  <p className="mt-2 text-xs text-[#737873]">
                    Organisé par :{" "}
                    <span className="font-semibold text-[#0F3D3E]">
                      Dr. {e.auteurNom}
                    </span>
                  </p>
                )}

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#737873]">
                  {e.description}
                </p>

                <ul className="mt-4 space-y-2 text-sm text-[#4A4D4A]">
                  <li className="flex items-center gap-2">
                    <CalendarDays size={15} className="text-[#2A6B59]" />
                    {fmt(e.dateDebut)} → {fmt(e.dateFin)}
                  </li>
                  {e.dateLimiteInscription && (
                    <li
                      className={`flex items-center gap-2 ${
                        e.isDateLimiteDepassee ? "font-medium text-red-600" : ""
                      }`}
                    >
                      <AlertCircle
                        size={15}
                        className={e.isDateLimiteDepassee ? "text-red-600" : "text-amber-600"}
                      />
                      Date limite d&apos;inscription : {fmt(e.dateLimiteInscription)}
                      {e.isDateLimiteDepassee && " (Dépassée)"}
                    </li>
                  )}
                  <li className="flex items-center gap-2">
                    <Clock size={15} className="text-[#2A6B59]" /> {e.duree} h
                  </li>
                  <li className="flex items-center gap-2">
                    <MapPin size={15} className="text-[#2A6B59]" /> {e.localisation}
                  </li>
                  <li className="flex items-center gap-2">
                    <Users size={15} className="text-[#2A6B59]" />{" "}
                    {nombreInscrits} / {e.nombreDeParticipant} inscrits
                    {isAccepte && (
                      <span
                        className={`ml-1 text-xs font-semibold ${
                          isComplet ? "text-red-600" : "text-[#2A6B59]"
                        }`}
                      >
                        ({isComplet ? "Complet" : `${placesRestantes} place${placesRestantes > 1 ? "s" : ""} restante${placesRestantes > 1 ? "s" : ""}`})
                      </span>
                    )}
                  </li>
                </ul>

                {isAccepte && (
                  <StarRating
                    evenement={e}
                    disabled={ratingId === e.id}
                    hoverValue={hoverRatings[e.id] ?? null}
                    onHover={handleHoverRating}
                    onRate={handleNoter}
                    onDelete={handleSupprimerNote}
                  />
                )}

                {e.isMine && (
                  <div className={`mt-4 rounded-lg px-3 py-2 text-xs ${st.infoCls}`}>
                    <p>{st.info}</p>
                    {e.statut === "refuse" && e.motifRefus && (
                      <p className="mt-1 font-semibold">Motif : {e.motifRefus}</p>
                    )}
                    {e.statut !== "en_attente" && e.dateDecision && (
                      <p className="mt-1 opacity-80">
                        Décision du {fmt(e.dateDecision)}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E1D5] pt-4">
                {!e.isMine && isAccepte && e.isInscrit && e.attestationNumero && (
                  <button
                    type="button"
                    onClick={() => openAttestation(e)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#FAF6E8] px-3 py-2 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#D4AF37] hover:text-white"
                  >
                    <Award size={14} /> Attestation
                  </button>
                )}

                {!e.isMine && isAccepte && (
                  e.isInscrit ? (
                    <button
                      type="button"
                      disabled={inscribingId === e.id || Boolean(e.isEvenementCommence)}
                      onClick={() => handleToggleInscription(e)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CheckCircle2 size={14} />
                      {inscribingId === e.id
                        ? "Traitement..."
                        : e.isEvenementCommence
                        ? "Inscrit"
                        : "Inscrit · Se désinscrire"}
                    </button>
                  ) : reserveEtudiants ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E1D5] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#737873]">
                      Réservé aux étudiants
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={inscribingId === e.id || inscriptionStatus.blocked}
                      onClick={() => handleToggleInscription(e)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <UserPlus size={14} />
                      {inscribingId === e.id ? "Inscription..." : inscriptionStatus.label}
                    </button>
                  )
                )}

                <Link
                  to={`/dashboard/medecin/evenements/${e.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A6B59]/25 bg-[#EBF3F0]/60 px-3 py-2 text-xs font-semibold text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white"
                >
                  <Eye size={14} /> Détails
                </Link>

                {e.isMine && (
                  <>
                    <button
                      type="button"
                      onClick={() => openInscritsModal(e)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A6B59]/25 bg-white px-3 py-2 text-xs font-semibold text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white"
                    >
                      <Users size={14} /> Inscrits ({nombreInscrits})
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(e)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F3D3E]/20 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#0F3D3E] hover:text-white"
                    >
                      <Pencil size={14} /> Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(e.id, e.titre)}
                      disabled={deletingId === e.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                      {deletingId === e.id ? "Suppression..." : "Supprimer"}
                    </button>
                  </>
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
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safeCurrentPage === 1}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40"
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
                      ? "bg-[#0F3D3E] text-white shadow-sm"
                      : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"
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
              className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Suivant <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {attestationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D3E]/60 p-4 backdrop-blur-sm"
          onClick={() => setAttestationModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-[#D4AF37] bg-white p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4 print:hidden">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                <Award size={18} className="text-[#D4AF37]" /> Attestation d&apos;inscription
              </span>
              <button
                type="button"
                onClick={() => setAttestationModal(null)}
                aria-label="Fermer"
                className="rounded-lg p-2 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E]"
              >
                <X size={20} />
              </button>
            </div>

            {attestationModal.loading ? (
              <p className="text-sm text-[#737873]">Chargement de l&apos;attestation...</p>
            ) : attestationModal.error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {attestationModal.error}
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-6 text-center">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#2A6B59]">
                    N° {attestationModal.data.numero}
                  </p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-[#0F3D3E]">
                    Attestation d&apos;inscription
                  </h2>
                  <p className="mt-4 text-sm text-[#4A4D4A]">
                    Il est certifié que
                  </p>
                  <p className="mt-1 font-serif text-2xl font-bold text-[#0F3D3E]">
                    {attestationModal.data.nomBeneficiaire}
                  </p>
                  <p className="mt-1 text-xs text-[#737873]">
                    {attestationModal.data.participantEmail}
                  </p>
                  <p className="mt-4 text-sm text-[#4A4D4A]">
                    est dûment inscrit(e) à l&apos;évènement
                  </p>
                  <p className="mt-1 text-lg font-semibold text-[#2A6B59]">
                    « {attestationModal.data.titreActivite} »
                  </p>

                  <div className="mt-6 grid gap-2 border-t border-[#E6E1D5] pt-4 text-left text-sm text-[#4A4D4A] sm:grid-cols-2">
                    <p>
                      <strong className="text-[#0F3D3E]">Type :</strong>{" "}
                      {TYPES_LABELS[attestationModal.data.categorie] ??
                        attestationModal.data.categorie ??
                        "—"}
                    </p>
                    <p>
                      <strong className="text-[#0F3D3E]">Spécialité :</strong>{" "}
                      {attestationModal.data.specialite || "—"}
                    </p>
                    <p>
                      <strong className="text-[#0F3D3E]">Dates :</strong>{" "}
                      {fmt(attestationModal.data.dateDebut)} → {fmt(attestationModal.data.dateFin)}
                    </p>
                    <p>
                      <strong className="text-[#0F3D3E]">Lieu :</strong>{" "}
                      {attestationModal.data.localisation || "—"}
                    </p>
                    <p>
                      <strong className="text-[#0F3D3E]">Durée :</strong>{" "}
                      {attestationModal.data.duree ?? "—"} h
                    </p>
                    <p>
                      <strong className="text-[#0F3D3E]">Organisateur :</strong>{" "}
                      {attestationModal.data.nomMedecin || "—"}
                    </p>
                  </div>

                  <p className="mt-6 text-xs text-[#737873]">
                    Délivrée le {fmt(attestationModal.data.delivreLe)}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap justify-end gap-3 print:hidden">
                  <button
                    type="button"
                    disabled={downloadingPdfId === attestationModal.eventId}
                    onClick={() =>
                      handleDownloadPdf(
                        attestationModal.eventId,
                        attestationModal.data.numero
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F3D3E] disabled:opacity-50"
                  >
                    <Download size={16} />
                    {downloadingPdfId === attestationModal.eventId
                      ? "Téléchargement..."
                      : "Télécharger PDF"}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#082829]"
                  >
                    <Printer size={16} /> Imprimer
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttestationModal(null)}
                    className="rounded-xl border border-[#0F3D3E]/15 px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                  >
                    Fermer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {inscritsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D3E]/50 p-4 backdrop-blur-sm"
          onClick={() => setInscritsModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
                  Liste des inscrits
                </h2>
                <p className="text-sm text-[#737873]">{inscritsModal.titre}</p>
              </div>
              <button
                type="button"
                onClick={() => setInscritsModal(null)}
                aria-label="Fermer"
                className="rounded-lg p-2 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E]"
              >
                <X size={20} />
              </button>
            </div>

            {inscritsModal.loading ? (
              <p className="text-sm text-[#737873]">Chargement...</p>
            ) : inscritsModal.error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {inscritsModal.error}
              </div>
            ) : inscritsModal.list.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E6E1D5] p-6 text-center text-sm text-[#737873]">
                Aucun inscrit pour le moment.
              </p>
            ) : (
              <>
                <p className="mb-3 text-sm font-semibold text-[#2A6B59]">
                  {inscritsModal.list.length} inscrit{inscritsModal.list.length > 1 ? "s" : ""}
                </p>
                <ul className="divide-y divide-[#E6E1D5] rounded-xl border border-[#E6E1D5]">
                  {inscritsModal.list.map((inscrit) => (
                    <li
                      key={inscrit.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F3D3E]">
                          {inscrit.role === "medecin" ? "Dr. " : ""}
                          {inscrit.nom}
                        </p>
                        {inscrit.email && (
                          <a
                            href={`mailto:${inscrit.email}`}
                            className="block truncate text-xs text-[#737873] hover:underline"
                          >
                            {inscrit.email}
                          </a>
                        )}
                      </div>
                      {inscrit.role && (
                        <span className="shrink-0 rounded-full bg-[#EBF3F0] px-2.5 py-0.5 text-xs font-medium text-[#2A6B59]">
                          {inscrit.role === "medecin" ? "Médecin" : "Étudiant"}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {editingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D3E]/50 p-4 backdrop-blur-sm"
          onClick={closeEditModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#D4AF37]">
                  <CalendarCog size={22} />
                </span>
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
                    Modifier l&apos;évènement
                  </h2>
                  <p className="text-xs text-[#737873]">
                    Toute modification nécessitera une nouvelle validation par
                    l&apos;administrateur.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeEditModal}
                disabled={editSubmitting}
                aria-label="Fermer"
                className="rounded-lg p-2 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E] disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            {editGlobalError && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {editGlobalError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} noValidate className="space-y-5">
              <Field label="Titre" error={editErrors.titre}>
                <input
                  name="titre"
                  value={editForm.titre}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Type d'évènement" error={editErrors.typeEvenement}>
                  <select
                    name="typeEvenement"
                    value={editForm.typeEvenement}
                    onChange={handleEditChange}
                    className={inputClass}
                  >
                    <option value="congres">Congrès</option>
                    <option value="conference">Conférence</option>
                    <option value="seminaire">Séminaire</option>
                  </select>
                </Field>

                <Field label="Public cible" error={editErrors.publicCible}>
                  <select
                    name="publicCible"
                    value={editForm.publicCible}
                    onChange={handleEditChange}
                    className={inputClass}
                  >
                    <option value="etudiants">Étudiants</option>
                    <option value="medecins">Médecins</option>
                    <option value="les_deux">Les deux</option>
                  </select>
                </Field>
              </div>

              <Field label="Spécialité" error={editErrors.specialite}>
                <input
                  name="specialite"
                  value={editForm.specialite}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Description" error={editErrors.description}>
                <textarea
                  name="description"
                  rows={4}
                  value={editForm.description}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Programme d'évènement" error={editErrors.programme}>
                <textarea
                  name="programme"
                  rows={4}
                  value={editForm.programme}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Objectifs d'évènement" error={editErrors.objectifs}>
                <textarea
                  name="objectifs"
                  rows={3}
                  value={editForm.objectifs}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Date et heure de début" error={editErrors.dateDebut}>
                  <input
                    type="datetime-local"
                    name="dateDebut"
                    value={editForm.dateDebut}
                    onChange={handleEditChange}
                    className={inputClass}
                  />
                </Field>
                <Field label="Date et heure de fin" error={editErrors.dateFin}>
                  <input
                    type="datetime-local"
                    name="dateFin"
                    value={editForm.dateFin}
                    onChange={handleEditChange}
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field
                label="Date limite d'inscription (optionnelle)"
                error={editErrors.dateLimiteInscription}
              >
                <input
                  type="datetime-local"
                  name="dateLimiteInscription"
                  value={editForm.dateLimiteInscription}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Localisation" error={editErrors.localisation}>
                <input
                  name="localisation"
                  value={editForm.localisation}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Nombre de participants"
                  error={editErrors.nombreDeParticipant}
                >
                  <input
                    type="number"
                    min="1"
                    step="1"
                    name="nombreDeParticipant"
                    value={editForm.nombreDeParticipant}
                    onChange={handleEditChange}
                    className={inputClass}
                  />
                </Field>
                <Field label="Prix (DT)" error={editErrors.prix}>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="prix"
                    value={editForm.prix}
                    onChange={handleEditChange}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={editSubmitting}
                  className="rounded-xl border border-[#0F3D3E]/15 px-6 py-3 text-sm font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5] disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="rounded-xl bg-[#0F3D3E] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829] disabled:opacity-60"
                >
                  {editSubmitting
                    ? "Enregistrement..."
                    : "Enregistrer les modifications"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}