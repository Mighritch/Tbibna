import { useEffect, useMemo, useState } from "react";
import CarteLocalisation from "../shared/CarteLocalisation";
import { Link } from "react-router-dom";
import {
  Plus, Search, ArrowUpDown, Users, Clock, CalendarDays, CheckCircle2, XCircle, Hourglass,
  Pencil, Trash2, Eye, Heart, UserCheck, UserPlus, ChevronLeft, ChevronRight, Tag, Stethoscope,
  CalendarCog, X, AlertCircle, Star, Award, Printer, Download, Monitor, Video,
} from "lucide-react";
import { chargerGoogle, creerLienMeet } from "../../../utils/googleMeet";
import PaiementModal from "../shared/PaiementModal";
import ChatEvenement from "../shared/ChatEvenement";
import AvisEvenement from "../shared/AvisEvenement";
import QrPaiementModal from "../shared/QrPaiementModal";
import CalendrierInscriptions from "../shared/CalendrierInscription";

const fmt = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—";
const plural = (n) => (n > 1 ? "s" : "");
const ITEMS_PER_PAGE = 4;
const MODES_PAIEMENT = { especes: "Espèces", carte: "Carte bancaire", virement: "Virement" };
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

const INITIAL_FORM = {
  titre: "", typeEvenement: "congres", modeEvenement: "presentiel", specialites: [], publicCible: "les_deux", description: "",
  programme: "", objectifs: "", dateDebut: "", dateFin: "", dateLimiteInscription: "",
  localisation: "", lienVisio: "", nombreDeParticipant: "", prix: "0", rib: "",
};
const TYPES_LABELS = { congres: "Congrès", conference: "Conférence", seminaire: "Séminaire" };
const MODES_LABELS = { presentiel: "Présentiel", online: "Online", hybride: "Hybride" };
const PUBLICS_LABELS = { etudiants: "Étudiants", medecins: "Médecins", les_deux: "Étudiants et médecins" };

const STATUTS = {
  en_attente: {
    label: "En attente", icon: Hourglass, cls: "bg-amber-100 text-amber-800", infoCls: "bg-amber-50 text-amber-800",
    info: "En attente de validation par l'administrateur. Non visible sur la plateforme.",
  },
  accepte: {
    label: "Accepté", icon: CheckCircle2, cls: "bg-emerald-100 text-emerald-800", infoCls: "bg-emerald-50 text-emerald-800",
    info: "Validé par l'administrateur : cet évènement est publié sur la plateforme.",
  },
  refuse: {
    label: "Refusé", icon: XCircle, cls: "bg-red-100 text-red-800", infoCls: "bg-red-50 text-red-700",
    info: "Refusé par l'administrateur : cet évènement n'est pas publié.",
  },
};

const typeLabel = (e) => TYPES_LABELS[e.typeEvenement] ?? e.typeEvenement ?? "";
const modeLabel = (e) => MODES_LABELS[e.modeEvenement] ?? e.modeEvenement ?? "";
const byType = (a, b) => typeLabel(a).localeCompare(typeLabel(b), "fr");
const byNumber = (key, fallback = 0) => (a, b) => (a[key] ?? fallback) - (b[key] ?? fallback);
const reverse = (fn) => (a, b) => fn(b, a);
const byPublic = (ordre) => {
  const rang = (e) => {
    const i = ordre.indexOf(e.publicCible);
    return i === -1 ? ordre.length : i;
  };
  return (a, b) => rang(a) - rang(b);
};
const TRIS = {
  date: { label: "Date (par défaut)", fn: null },
  public_etudiants: { label: "Public : étudiants d'abord", fn: byPublic(["etudiants", "les_deux", "medecins"]) },
  public_medecins: { label: "Public : médecins d'abord", fn: byPublic(["medecins", "les_deux", "etudiants"]) },
  public_les_deux: { label: "Public : mixte d'abord", fn: byPublic(["les_deux", "medecins", "etudiants"]) },
  type_asc: { label: "Type : A → Z", fn: byType },
  type_desc: { label: "Type : Z → A", fn: reverse(byType) },
  prix_asc: { label: "Prix : croissant", fn: byNumber("prix") },
  prix_desc: { label: "Prix : décroissant", fn: reverse(byNumber("prix")) },
  part_asc: { label: "Participants : croissant", fn: byNumber("nombreDeParticipant") },
  part_desc: { label: "Participants : décroissant", fn: reverse(byNumber("nombreDeParticipant")) },
  note_desc: { label: "Note : meilleure → moins bonne", fn: reverse(byNumber("noteMoyenne", -1)) },
  note_asc: { label: "Note : croissante", fn: byNumber("noteMoyenne", 6) },
};

const TABS = [
  { key: "tous", label: "Tous", match: () => true },
  { key: "mine", label: "Mes évènements", match: (e) => e.isMine },
  { key: "autres", label: "Evènements confrères", match: (e) => !e.isMine },
  { key: "inscriptions", label: "Mes inscriptions", match: (e) => e.isInscrit, icon: CheckCircle2,
    on: "text-emerald-300", off: "text-[#2A6B59]" },
  { key: "favoris", label: "Mes favoris", match: (e) => e.isFavori, icon: Heart,
    on: "fill-red-400 text-red-400", off: "text-red-500" },
];

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#181919] outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10";
const selectClass =
  "w-full appearance-none rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]";
const iconClass = "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]";
const errorBox = "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700";
const actionBtn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold";
const pageBtn =
  "inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40";

async function api(url, message, options = {}) {
  const res = await fetch(url, { credentials: "include", ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || message);
  return data;
}

function toDatetimeLocal(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value.trim()).protocol);
  } catch {
    return false;
  }
}

// Même règle que le serveur (Evenement.php) :
// nombre de jours (début et fin inclus) x (heure de fin - heure de début).
// Évènement de nuit : temps réellement écoulé. Arrondi à l'heure supérieure.
function calculerDuree(dateDebut, dateFin) {
  if (!dateDebut || !dateFin) return null;

  // Valeurs "AAAA-MM-JJTHH:mm", lues en UTC pour éviter les changements d'heure
  const debut = new Date(`${dateDebut}Z`);
  const fin = new Date(`${dateFin}Z`);
  if (!(fin > debut)) return null;

  const minutes = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();
  const minutesParJour = minutes(fin) - minutes(debut);

  if (minutesParJour <= 0) return Math.ceil((fin - debut) / 3_600_000);

  const jour = (d) => Math.floor(d.getTime() / 86_400_000);
  const jours = jour(fin) - jour(debut) + 1;

  return Math.ceil((jours * minutesParJour) / 60);
}

function validateForm(f) {
  const e = {};
  const required = {
    titre: "Le titre est obligatoire.",
    description: "La description est obligatoire.",
    programme: "Le programme est obligatoire.",
    objectifs: "Les objectifs sont obligatoires.",
    dateDebut: "La date de début est obligatoire.",
    dateFin: "La date de fin est obligatoire.",
  };
  Object.entries(required).forEach(([key, msg]) => {
    if (key.startsWith("date") ? !f[key] : !f[key].trim()) e[key] = msg;
  });
  if (f.modeEvenement !== "online" && !f.localisation.trim()) e.localisation = "La localisation est obligatoire.";
  if (!f.specialites.length) e.specialites = "Veuillez choisir au moins une spécialité.";
  if (!Object.keys(TYPES_LABELS).includes(f.typeEvenement)) e.typeEvenement = "Le type d'évènement est obligatoire.";
  if (!Object.keys(MODES_LABELS).includes(f.modeEvenement)) e.modeEvenement = "Le mode d'évènement est obligatoire.";
  if (!Object.keys(PUBLICS_LABELS).includes(f.publicCible)) e.publicCible = "Le public cible est obligatoire.";
  if (f.dateDebut && f.dateFin && new Date(f.dateFin) <= new Date(f.dateDebut))
    e.dateFin = "La date de fin doit être postérieure à la date de début.";
  if (f.dateLimiteInscription && f.dateDebut && new Date(f.dateLimiteInscription) > new Date(f.dateDebut))
    e.dateLimiteInscription = "La date limite d'inscription ne peut pas être postérieure à la date de début.";
  if (!Number.isInteger(Number(f.nombreDeParticipant)) || Number(f.nombreDeParticipant) < 1)
    e.nombreDeParticipant = "Le nombre de participants doit être supérieur à 0.";
  if (f.prix === "" || Number(f.prix) < 0 || Number.isNaN(Number(f.prix))) e.prix = "Le prix ne peut pas être négatif.";
  if (Number(f.prix) > 0 && f.rib.trim() && !/^\d{20}$/.test(f.rib.replace(/[\s-]/g, "")))
    e.rib = "Le RIB doit contenir exactement 20 chiffres.";
  return e;
}

function getInscriptionStatus(e) {
  const label =
    (e.isEvenementTermine && "Terminé") ||
    (e.isEvenementCommence && "Évènement commencé") ||
    (e.isDateLimiteDepassee && "Inscriptions closes") ||
    (e.isComplet && "Complet");
  return { blocked: Boolean(label), label: label || "S'inscrire" };
}

function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-[#0F3D3E]">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function Modal({ onClose, overlay = "bg-[#0F3D3E]/50", className, children }) {
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${overlay}`} onClick={onClose}>
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${className}`}
        onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function CloseButton({ onClick, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label="Fermer"
      className="rounded-lg p-2 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E] disabled:opacity-50">
      <X size={20} />
    </button>
  );
}

function StarRating({ evenement, disabled, hoverValue, onHover, onRate, onDelete }) {
  const { id, noteMoyenne, nombreNotes, peutNoter, maNote } = evenement;
  const activeValue = hoverValue ?? maNote ?? 0;
  return (
    <div className="mt-4 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-[#0F3D3E]">
          <Star size={14} className="fill-amber-400 text-amber-400" />
          {noteMoyenne !== null && noteMoyenne !== undefined ? (
            <>
              <span className="font-bold">{noteMoyenne} / 5</span>
              <span className="text-[#737873]">({nombreNotes} avis)</span>
            </>
          ) : (
            <span className="text-[#737873]">Aucune note</span>
          )}
        </div>
        {peutNoter && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5" onMouseLeave={() => onHover(id, null)}>
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" disabled={disabled}
                  onMouseEnter={() => onHover(id, value)} onClick={() => onRate(evenement, value)}
                  aria-label={`Noter ${value} sur 5`} title={`Noter ${value} / 5`}
                  className="p-0.5 transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50">
                  <Star size={16} className={value <= activeValue ? "fill-amber-400 text-amber-400" : "text-[#C8C3B8]"} />
                </button>
              ))}
            </div>
            {maNote && (
              <button type="button" disabled={disabled} onClick={() => onDelete(evenement)}
                className="text-[11px] font-medium text-red-600 hover:underline disabled:opacity-50">
                Retirer
              </button>
            )}
          </div>
        )}
      </div>
      {evenement.isInscrit && evenement.paiementRequis && !evenement.paiementConfirme && (
        <p className="mt-1 text-[11px] text-amber-700">
          Vous pourrez donner votre avis après la confirmation de votre paiement.
        </p>
      )}
      {peutNoter && (
        <p className="mt-1 text-[11px] text-[#737873]">
          {maNote ? `Votre note : ${maNote} / 5` : "Cliquez sur une étoile pour noter cet évènement"}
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
  const [modeFilter, setModeFilter] = useState("tous");
  const [sortBy, setSortBy] = useState("date");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_FORM);
  const [editErrors, setEditErrors] = useState({});
  const [editGlobalError, setEditGlobalError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [inscritsModal, setInscritsModal] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [attestationModal, setAttestationModal] = useState(null);
  const [paiementEvent, setPaiementEvent] = useState(null);
  const [avisEvent, setAvisEvent] = useState(null);
  const [qrEvent, setQrEvent] = useState(null);
  const [chatEvent, setChatEvent] = useState(null);
  const [showCalendar, setShowCalendar] = useState(false);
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
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tab = TABS.find((t) => t.key === activeTab);
    const list = evenements.filter(
      (e) =>
        tab.match(e) &&
        (typeFilter === "tous" || e.typeEvenement === typeFilter) &&
        (modeFilter === "tous" || e.modeEvenement === modeFilter) &&
        (!q || (e.titre ?? "").toLowerCase().includes(q))
    );
    const sorter = TRIS[sortBy]?.fn;
    return sorter ? list.sort(sorter) : list;
  }, [evenements, activeTab, search, typeFilter, modeFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const replaceEvent = (updated) =>
    setEvenements((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));

  const openAttestation = async ({ id }) => {
    const state = { eventId: id, loading: false, error: "", data: null };
    const fallback = "Impossible de charger l'attestation.";
    setAttestationModal({ ...state, loading: true });
    try {
      const data = await api(`/api/evenements/${id}/attestation`, fallback);
      setAttestationModal({ ...state, data });
    } catch (err) {
      setAttestationModal({ ...state, error: err.message || fallback });
    }
  };

  const handleDownloadPdf = async (eventId, numero) => {
    if (downloadingPdfId) return;
    setDownloadingPdfId(eventId);
    setError("");
    const fallback = "Impossible de télécharger l'attestation en PDF.";
    try {
      const res = await fetch(`/api/evenements/${eventId}/attestation/pdf`, { credentials: "include" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || fallback);
      }
      const url = window.URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `attestation-${numero || eventId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || fallback);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleToggleFavori = async (ev) => {
    if (togglingFavoriId || ev.statut !== "accepte") return;
    setTogglingFavoriId(ev.id);
    try {
      const res = await fetch(`/api/evenements/${ev.id}/favori`, { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error("Impossible de mettre à jour les favoris.");
      replaceEvent(await res.json());
    } catch (err) {
      setError(err.message || "Erreur lors de la mise à jour du favori.");
    } finally {
      setTogglingFavoriId(null);
    }
  };

  const mutate = async ({ ev, busy, setBusy, path, options, apiError, fallback, success }) => {
    if (busy || ev.isMine || ev.statut !== "accepte") return;
    setBusy(ev.id);
    setError("");
    setSuccessMessage("");
    try {
      const data = await api(`/api/evenements/${ev.id}/${path}`, apiError, options);
      replaceEvent(data);
      setSuccessMessage(success(data));
    } catch (err) {
      setError(err.message || fallback);
    } finally {
      setBusy(null);
    }
  };

  const envoyerInscription = (ev) =>
    mutate({
      ev, busy: inscribingId, setBusy: setInscribingId, path: "inscription",
      options: {
        method: ev.isInscrit ? "DELETE" : "POST",
      },
      apiError: "Erreur lors de l'inscription.",
      fallback: "Impossible de mettre à jour votre inscription.",
      success: (d) => {
        if (d.isInscrit && d.paiementRequis && !d.paiementConfirme)
          return `Vous êtes inscrit à « ${d.titre} ». Paiement en attente de confirmation par le médecin organisateur.`;
        return d.isInscrit
          ? `Vous êtes inscrit à « ${d.titre} ». Votre attestation d'inscription (${d.attestationNumero ?? ""}) a été générée.`
          : `Votre inscription à « ${d.titre} » a été annulée.`;
      },
    });

  const handleToggleInscription = (ev) => {
    if (!ev.isInscrit && ev.prix > 0) return setPaiementEvent(ev);
    return envoyerInscription(ev);
  };

  const handleListeAttente = (ev) =>
    mutate({
      ev, busy: inscribingId, setBusy: setInscribingId, path: "liste-attente",
      options: { method: ev.enListeAttente ? "DELETE" : "POST" },
      apiError: "Erreur avec la liste d'attente.",
      fallback: "Impossible de mettre à jour la liste d'attente.",
      success: (d) =>
        d.enListeAttente
          ? `Vous êtes sur la liste d'attente de « ${d.titre} ». Vous recevrez une notification si une place se libère.`
          : `Vous avez quitté la liste d'attente de « ${d.titre} ».`,
    });

  const confirmerPaiement = async ({ methode }, carte) => {
    const modePaiement = methode === "espece" ? "especes" : methode;
    setError("");
    setSuccessMessage("");
    const data = await api(`/api/evenements/${paiementEvent.id}/inscription`, "Impossible de finaliser l'inscription.", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modePaiement, ...(carte ? { carte } : {}) }),
    });
    replaceEvent(data);
    setPaiementEvent(null);
    if (data.isInscrit && ["especes", "virement"].includes(data.modePaiement)) setQrEvent(data);
    setSuccessMessage(`Vous êtes inscrit à « ${data.titre} ». Paiement en attente de confirmation par le médecin organisateur.`);
  };

  const handleNoter = (ev, note) => {
    const msg = "Impossible d'enregistrer votre note.";
    return mutate({
      ev, busy: ratingId, setBusy: setRatingId, path: "note", apiError: msg, fallback: msg,
      options: { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) },
      success: (d) => `Votre note (${note}/5) pour « ${d.titre} » a été enregistrée.`,
    });
  };

  const handleSupprimerNote = (ev) => {
    const msg = "Impossible de supprimer votre note.";
    return mutate({
      ev, busy: ratingId, setBusy: setRatingId, path: "note", apiError: msg, fallback: msg,
      options: { method: "DELETE" },
      success: (d) => `Votre note pour « ${d.titre} » a été supprimée.`,
    });
  };

  const handleHoverRating = (id, value) => setHoverRatings((prev) => ({ ...prev, [id]: value }));

  const handleDelete = async (id, titre) => {
    if (!window.confirm(`Voulez-vous vraiment supprimer l'évènement « ${titre} » ?`)) return;
    setDeletingId(id);
    setError("");
    try {
      await api(`/api/evenements/${id}`, "Erreur lors de la suppression.", { method: "DELETE" });
      setEvenements((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || "Impossible de supprimer l'évènement.");
    } finally {
      setDeletingId(null);
    }
  };

  const confirmerPaiementInscrit = async (userId, nom) => {
    if (!window.confirm(`Confirmer la réception du paiement de ${nom} ?`)) return;
    const eventId = inscritsModal.id;
    const fallback = "Impossible de confirmer le paiement.";
    const update = (changes) =>
      setInscritsModal((prev) => (prev && prev.id === eventId ? { ...prev, ...changes(prev) } : prev));
    setConfirmingId(userId);
    update(() => ({ paiementError: "" }));
    try {
      const data = await api(`/api/evenements/${eventId}/inscrits/${userId}/paiement`, fallback, { method: "PATCH" });
      update((prev) => ({ list: prev.list.map((i) => (i.id === userId ? { ...i, ...data } : i)) }));
    } catch (err) {
      update(() => ({ paiementError: err.message || fallback }));
    } finally {
      setConfirmingId(null);
    }
  };

  const openInscritsModal = async ({ id, titre, statut }) => {
    setInscritsModal({ id, titre, statut, loading: true, error: "", list: [] });
    const update = (changes) => setInscritsModal((prev) => (prev && prev.id === id ? { ...prev, ...changes } : prev));
    const fallback = "Impossible de charger la liste des inscrits.";
    try {
      const data = await api(`/api/evenements/${id}/inscrits`, fallback);
      update({ loading: false, list: Array.isArray(data) ? data : [] });
    } catch (err) {
      update({ loading: false, error: err.message || fallback });
    }
  };

  const resetEditErrors = () => {
    setEditErrors({});
    setEditGlobalError("");
  };

  const openEditModal = (ev) => {
    chargerGoogle().catch(() => {});
    const form = Object.fromEntries(
      Object.entries(INITIAL_FORM).map(([key, def]) => [
        key,
        key.startsWith("date") ? toDatetimeLocal(ev[key]) : String(ev[key] ?? def),
      ])
    );
    form.specialites = (ev.specialites ?? []).filter((s) => SPECIALITES.includes(s));
    if (form.modeEvenement === "online" && !form.lienVisio && isUrl(form.localisation)) form.lienVisio = form.localisation;
    setEditingId(ev.id);
    setEditForm(form);
    resetEditErrors();
  };

  const closeEditModal = () => {
    if (editSubmitting) return;
    setEditingId(null);
    resetEditErrors();
  };

  const handleEditChange = ({ target: { name, value } }) => {
    setEditForm((prev) => ({ ...prev, [name]: value }));
    setEditErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const toggleSpecialite = (specialite) => {
    setEditForm((prev) => ({
      ...prev,
      specialites: prev.specialites.includes(specialite)
        ? prev.specialites.filter((s) => s !== specialite)
        : [...prev.specialites, specialite],
    }));
    setEditErrors((prev) => ({ ...prev, specialites: undefined }));
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditGlobalError("");
    const clientErrors = validateForm(editForm);
    if (Object.keys(clientErrors).length) return setEditErrors(clientErrors);
    setEditSubmitting(true);
    const body = { ...editForm };
    ["titre", "description", "programme", "objectifs", "localisation", "lienVisio"].forEach(
      (key) => (body[key] = body[key].trim())
    );
    body.dateLimiteInscription ||= null;
    if (body.modeEvenement === "online") body.localisation = "";
    if (body.modeEvenement === "presentiel") {
      body.lienVisio = "";
    } else if (!body.lienVisio) {
      try {
        body.lienVisio = await creerLienMeet();
        setEditForm((prev) => ({ ...prev, lienVisio: body.lienVisio }));
      } catch (err) {
        setEditGlobalError(err.message);
        setEditSubmitting(false);
        return;
      }
    }
    body.nombreDeParticipant = Number(body.nombreDeParticipant);
    body.prix = Number(body.prix);
    try {
      const res = await fetch(`/api/evenements/${editingId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 422) {
        setEditErrors(data.errors || {});
        setEditGlobalError(data.message || "Formulaire invalide.");
      } else if (!res.ok) {
        setEditGlobalError(data.message || "Une erreur est survenue lors de la modification.");
      } else {
        replaceEvent(data);
        setEditingId(null);
      }
    } catch {
      setEditGlobalError("Impossible de contacter le serveur.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const changeFilter = (setter, value) => {
    setter(value);
    setCurrentPage(1);
  };

  const renderField = (name, label, props = {}, options) => {
    const Control = options ? "select" : props.rows ? "textarea" : "input";
    return (
      <Field label={label} error={editErrors[name]}>
        <Control {...props} name={name} value={editForm[name]} onChange={handleEditChange} className={inputClass}>
          {options && Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </Control>
      </Field>
    );
  };

  const attestation = attestationModal?.data;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">Évènements médicaux</h1>
          <p className="mt-1 text-sm text-[#737873]">Gérez vos évènements et explorez ceux publiés par vos confrères</p>
        </div>
        <Link to="/dashboard/medecin/evenements/ajouter"
          className="inline-flex items-center gap-2 rounded-xl border border-[#E6E1D5] bg-white px-5 py-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E]/30 hover:bg-[#FAF8F5] hover:shadow-md">
          <Plus size={16} /> Ajouter un évènement
        </Link>
      </div>

      {!loading && evenements.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2 border-b border-[#E6E1D5] pb-4">
          {TABS.map(({ key, label, match, icon: Icon, on, off }) => (
            <button key={key} type="button" onClick={() => { setShowCalendar(false); changeFilter(setActiveTab, key); }}
              className={`${Icon ? "inline-flex items-center gap-1.5 " : ""}rounded-xl px-4 py-2 text-sm font-medium transition ${
                !showCalendar && activeTab === key
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
              }`}>
              {Icon && <Icon size={15} className={!showCalendar && activeTab === key ? on : off} />}
              {label} ({evenements.filter(match).length})
            </button>
          ))}
          <button type="button" onClick={() => setShowCalendar(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition ${
              showCalendar
                ? "bg-[#0F3D3E] text-white shadow-sm"
                : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}>
            <CalendarDays size={15} /> Mon calendrier
          </button>
        </div>
      )}

      <div className={`mb-8 flex-col gap-3 sm:flex-row sm:flex-wrap ${showCalendar ? "hidden" : "flex"}`}>
        <div className="relative w-full sm:w-80">
          <Search size={16} className={iconClass} />
          <input type="text" value={search} onChange={(e) => changeFilter(setSearch, e.target.value)}
            placeholder="Rechercher par titre..."
            className="w-full rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]" />
        </div>
        <div className="relative w-full sm:w-52">
          <Tag size={16} className={iconClass} />
          <select value={typeFilter} onChange={(e) => changeFilter(setTypeFilter, e.target.value)} className={selectClass}>
            <option value="tous">Tous les types</option>
            {Object.entries(TYPES_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <div className="relative w-full sm:w-52">
          <Monitor size={16} className={iconClass} />
          <select value={modeFilter} onChange={(e) => changeFilter(setModeFilter, e.target.value)} className={selectClass}>
            <option value="tous">Tous les modes</option>
            {Object.entries(MODES_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <div className="relative w-full sm:w-64">
          <ArrowUpDown size={16} className={iconClass} />
          <select value={sortBy} onChange={(e) => changeFilter(setSortBy, e.target.value)} className={selectClass}>
            {Object.entries(TRIS).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {loading && <p className="text-sm text-[#737873]">Chargement...</p>}
      {error && <div className={`mb-6 ${errorBox}`}>{error}</div>}
      {successMessage && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMessage}
        </div>
      )}
      {showCalendar && !loading && !error && (
        <CalendrierInscriptions evenements={evenements} />
      )}
      {!showCalendar && !loading && !error && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white p-10 text-center text-sm text-[#737873]">
          {search.trim() || activeTab !== "tous" || typeFilter !== "tous" || modeFilter !== "tous"
            ? "Aucun évènement ne correspond à vos filtres."
            : "Aucun évènement pour le moment."}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        {!showCalendar && paginated.map((e) => {
          const st = STATUTS[e.statut] ?? STATUTS.en_attente;
          const StatutIcon = st.icon;
          const isAccepte = e.statut === "accepte";
          const nombreInscrits = e.nombreInscrits ?? 0;
          const places = e.placesRestantes ?? Math.max(0, (e.nombreDeParticipant ?? 0) - nombreInscrits);
          const inscription = getInscriptionStatus(e);
          const favoriLabel = e.isFavori ? "Retirer des favoris" : "Ajouter aux favoris";

          return (
            <article key={e.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  {e.isMine ? (
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}>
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
                      <button type="button" disabled={togglingFavoriId === e.id} onClick={() => handleToggleFavori(e)}
                        title={favoriLabel} aria-label={favoriLabel}
                        className={`rounded-full p-2 transition ${
                          e.isFavori
                            ? "bg-red-50 text-red-600 hover:bg-red-100"
                            : "bg-[#FAF8F5] text-[#737873] hover:bg-[#EBF3F0] hover:text-red-500"
                        } disabled:opacity-50`}>
                        <Heart size={15} className={e.isFavori ? "fill-red-500 text-red-500" : ""} />
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="text-lg font-semibold text-[#0F3D3E]">{e.titre}</h2>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {e.typeEvenement && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-0.5 font-semibold text-white">
                      <Tag size={12} />{typeLabel(e)}
                    </span>
                  )}
                  {e.modeEvenement && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#2A6B59]/30 bg-[#EBF3F0] px-2.5 py-0.5 font-semibold text-[#2A6B59]">
                      <Monitor size={12} />{modeLabel(e)}
                    </span>
                  )}
                  {e.specialite && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 py-0.5 font-medium text-[#0F3D3E]">
                      <Stethoscope size={12} className="text-[#2A6B59]" />{e.specialite}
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
                    Organisé par : <span className="font-semibold text-[#0F3D3E]">Dr. {e.auteurNom}</span>
                  </p>
                )}
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#737873]">{e.description}</p>

                <ul className="mt-4 space-y-2 text-sm text-[#4A4D4A]">
                  <li className="flex items-center gap-2">
                    <CalendarDays size={15} className="text-[#2A6B59]" />{fmt(e.dateDebut)} → {fmt(e.dateFin)}
                  </li>
                  {e.dateLimiteInscription && (
                    <li className={`flex items-center gap-2 ${e.isDateLimiteDepassee ? "font-medium text-red-600" : ""}`}>
                      <AlertCircle size={15} className={e.isDateLimiteDepassee ? "text-red-600" : "text-amber-600"} />
                      Date limite d&apos;inscription : {fmt(e.dateLimiteInscription)}
                      {e.isDateLimiteDepassee && " (Dépassée)"}
                    </li>
                  )}
                  <li className="flex items-center gap-2"><Clock size={15} className="text-[#2A6B59]" /> {e.duree} h</li>
                  {e.localisation && (
                    <li><CarteLocalisation adresse={e.localisation} /></li>
                  )}
                  {e.lienVisio && (
                    <li className="flex items-center gap-2">
                      <Video size={15} className="text-[#2A6B59]" />
                      <a href={e.lienVisio} target="_blank" rel="noopener noreferrer" className="break-all font-semibold underline">Rejoindre la visioconférence</a>
                    </li>
                  )}
                  <li className="flex items-center gap-2">
                    <Users size={15} className="text-[#2A6B59]" /> {nombreInscrits} / {e.nombreDeParticipant} inscrits
                    {isAccepte && (
                      <span className={`ml-1 text-xs font-semibold ${e.isComplet ? "text-red-600" : "text-[#2A6B59]"}`}>
                        ({e.isComplet ? "Complet" : `${places} place${plural(places)} restante${plural(places)}`})
                      </span>
                    )}
                  </li>
                  {e.enListeAttente && (
                    <li className="font-semibold text-amber-700">
                      Liste d&apos;attente : vous êtes n° {e.positionListeAttente} sur {e.nombreEnAttente}
                    </li>
                  )}
                  {e.rib && (
                    <li className="break-all">
                      RIB bancaire : <strong className="select-all text-[#0F3D3E]">{e.rib}</strong>
                    </li>
                  )}
                  {e.isInscrit && e.modePaiement && (
                    <li className="font-medium text-[#2A6B59]">
                      Mode de paiement : {MODES_PAIEMENT[e.modePaiement]}
                      {e.modePaiement === "carte" && e.carteDerniers4 ? ` (•••• ${e.carteDerniers4})` : ""}
                    </li>
                  )}
                  {e.isInscrit && e.paiementRequis && (
                    <li className={`font-semibold ${e.paiementConfirme ? "text-emerald-700" : "text-amber-700"}`}>
                      {e.paiementConfirme ? "Paiement confirmé" : "Paiement en attente de confirmation"}
                    </li>
                  )}
                  {e.isInscrit && !e.paiementConfirme && ["especes", "virement"].includes(e.modePaiement) && (
                    <li>
                      <button type="button" onClick={() => setQrEvent(e)}
                        className="font-semibold text-[#0F3D3E] underline">
                        Voir le QR code de paiement
                      </button>
                    </li>
                  )}
                </ul>

                {isAccepte && (
                  <StarRating evenement={e} disabled={ratingId === e.id} hoverValue={hoverRatings[e.id] ?? null}
                    onHover={handleHoverRating} onRate={handleNoter} onDelete={handleSupprimerNote} />
                )}
                {e.isMine && (
                  <div className={`mt-4 rounded-lg px-3 py-2 text-xs ${st.infoCls}`}>
                    <p>{st.info}</p>
                    {e.statut === "refuse" && e.motifRefus && <p className="mt-1 font-semibold">Motif : {e.motifRefus}</p>}
                    {e.statut !== "en_attente" && e.dateDecision && (
                      <p className="mt-1 opacity-80">Décision du {fmt(e.dateDecision)}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E1D5] pt-4">
                {!e.isMine && isAccepte && e.isInscrit && e.attestationNumero && (!e.paiementRequis || e.paiementConfirme) && (
                  <button type="button" onClick={() => openAttestation(e)}
                    className={`${actionBtn} border border-[#D4AF37]/50 bg-[#FAF6E8] text-[#0F3D3E] transition hover:bg-[#D4AF37] hover:text-white`}>
                    <Award size={14} /> Attestation
                  </button>
                )}
                {!e.isMine && isAccepte && (
                  e.isInscrit ? (
                    <button type="button" disabled={inscribingId === e.id || Boolean(e.isEvenementCommence)}
                      onClick={() => handleToggleInscription(e)}
                      className={`${actionBtn} border border-emerald-200 bg-emerald-50 text-emerald-800 transition hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50`}>
                      <CheckCircle2 size={14} />
                      {inscribingId === e.id ? "Traitement..." : e.isEvenementCommence ? "Inscrit" : "Inscrit · Se désinscrire"}
                    </button>
                  ) : e.publicCible === "etudiants" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E1D5] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#737873]">
                      Réservé aux étudiants
                    </span>
                  ) : (
                    <>
                      {(e.enListeAttente || e.peutRejoindreListeAttente) && (
                        <button type="button" disabled={inscribingId === e.id} onClick={() => handleListeAttente(e)}
                          className={`${actionBtn} border border-amber-300 bg-amber-50 text-amber-800 transition hover:bg-amber-100 disabled:opacity-50`}>
                          <Clock size={16} />
                          {e.enListeAttente ? "Quitter la liste d'attente" : "Rejoindre la liste d'attente"}
                        </button>
                      )}
                      {!(e.isComplet && (e.enListeAttente || e.peutRejoindreListeAttente)) && (
                        <button type="button" disabled={inscribingId === e.id || inscription.blocked}
                          onClick={() => handleToggleInscription(e)}
                          className={`${actionBtn} bg-[#0F3D3E] text-white transition hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-50`}>
                          <UserPlus size={14} />
                          {inscribingId === e.id ? "Inscription..." : inscription.label}
                        </button>
                      )}
                    </>
                  )
                )}
                {isAccepte && (
                  <button type="button" onClick={() => setAvisEvent(e)}
                    className={`${actionBtn} border border-[#2A6B59]/25 bg-white text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
                    Avis
                  </button>
                )}
                {e.peutDiscuter && (
                  <button type="button" onClick={() => setChatEvent(e)}
                    className={`${actionBtn} border border-[#2A6B59]/25 bg-white text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
                    Discussion
                  </button>
                )}
                <Link to={`/dashboard/medecin/evenements/${e.id}`}
                  className={`${actionBtn} border border-[#2A6B59]/25 bg-[#EBF3F0]/60 text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
                  <Eye size={14} /> Détails
                </Link>
                {e.isMine && (
                  <>
                    <button type="button" onClick={() => openInscritsModal(e)}
                      className={`${actionBtn} border border-[#2A6B59]/25 bg-white text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
                      <Users size={14} /> Inscrits ({nombreInscrits})
                    </button>
                    <button type="button" onClick={() => openEditModal(e)}
                      className={`${actionBtn} border border-[#0F3D3E]/20 bg-[#FAF8F5] text-[#0F3D3E] transition hover:bg-[#0F3D3E] hover:text-white`}>
                      <Pencil size={14} /> Modifier
                    </button>
                    <button type="button" onClick={() => handleDelete(e.id, e.titre)} disabled={deletingId === e.id}
                      className={`${actionBtn} border border-red-200 bg-red-50 text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-50`}>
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

      {!showCalendar && !loading && !error && totalPages > 1 && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E1D5] pt-6">
          <p className="text-sm text-[#737873]">
            Page <span className="font-semibold text-[#0F3D3E]">{page}</span> sur{" "}
            <span className="font-semibold text-[#0F3D3E]">{totalPages}</span>
            {` (${filtered.length} évènement${plural(filtered.length)})`}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={page === 1} className={pageBtn}>
              <ChevronLeft size={16} /> Précédent
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" onClick={() => setCurrentPage(n)}
                  className={`h-9 w-9 rounded-xl text-sm font-semibold transition ${
                    page === n
                      ? "bg-[#0F3D3E] text-white shadow-sm"
                      : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"
                  }`}>
                  {n}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages} className={pageBtn}>
              Suivant <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {attestationModal && (
        <Modal onClose={() => setAttestationModal(null)} overlay="bg-[#0F3D3E]/60"
          className="max-w-2xl border-2 border-[#D4AF37] p-8">
          <div className="mb-4 flex items-center justify-between gap-4 print:hidden">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
              <Award size={18} className="text-[#D4AF37]" /> Attestation d&apos;inscription
            </span>
            <CloseButton onClick={() => setAttestationModal(null)} />
          </div>
          {attestationModal.loading ? (
            <p className="text-sm text-[#737873]">Chargement de l&apos;attestation...</p>
          ) : attestationModal.error ? (
            <div className={errorBox}>{attestationModal.error}</div>
          ) : (
            <>
              <div className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-6 text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#2A6B59]">N° {attestation.numero}</p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#0F3D3E]">Attestation d&apos;inscription</h2>
                <p className="mt-4 text-sm text-[#4A4D4A]">Il est certifié que</p>
                <p className="mt-1 font-serif text-2xl font-bold text-[#0F3D3E]">{attestation.nomBeneficiaire}</p>
                <p className="mt-1 text-xs text-[#737873]">{attestation.participantEmail}</p>
                <p className="mt-4 text-sm text-[#4A4D4A]">est dûment inscrit(e) à l&apos;évènement</p>
                <p className="mt-1 text-lg font-semibold text-[#2A6B59]">« {attestation.titreActivite} »</p>
                <div className="mt-6 grid gap-2 border-t border-[#E6E1D5] pt-4 text-left text-sm text-[#4A4D4A] sm:grid-cols-2">
                  {[
                    ["Type", TYPES_LABELS[attestation.categorie] ?? attestation.categorie ?? "—"],
                    ["Mode", MODES_LABELS[attestation.modeEvenement] ?? attestation.modeEvenement ?? "—"],
                    ["Spécialité", attestation.specialite || "—"],
                    ["Dates", `${fmt(attestation.dateDebut)} → ${fmt(attestation.dateFin)}`],
                    ["Lieu", attestation.localisation || (attestation.modeEvenement === "online" ? "En ligne" : "—")],
                    ["Durée", `${attestation.duree ?? "—"} h`],
                    ["Organisateur", attestation.nomMedecin || "—"],
                  ].map(([label, value]) => (
                    <p key={label}><strong className="text-[#0F3D3E]">{label} :</strong> {value}</p>
                  ))}
                </div>
                <p className="mt-6 text-xs text-[#737873]">Délivrée le {fmt(attestation.delivreLe)}</p>
              </div>
              <div className="mt-6 flex flex-wrap justify-end gap-3 print:hidden">
                <button type="button" disabled={downloadingPdfId === attestationModal.eventId}
                  onClick={() => handleDownloadPdf(attestationModal.eventId, attestation.numero)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F3D3E] disabled:opacity-50">
                  <Download size={16} />
                  {downloadingPdfId === attestationModal.eventId ? "Téléchargement..." : "Télécharger PDF"}
                </button>
                <button type="button" onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#082829]">
                  <Printer size={16} /> Imprimer
                </button>
                <button type="button" onClick={() => setAttestationModal(null)}
                  className="rounded-xl border border-[#0F3D3E]/15 px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]">
                  Fermer
                </button>
              </div>
            </>
          )}
        </Modal>
      )}

      {inscritsModal && (
        <Modal onClose={() => setInscritsModal(null)} className="max-w-xl border border-[#E6E1D5] p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Liste des inscrits</h2>
              <p className="text-sm text-[#737873]">{inscritsModal.titre}</p>
            </div>
            <CloseButton onClick={() => setInscritsModal(null)} />
          </div>
          {inscritsModal.loading ? (
            <p className="text-sm text-[#737873]">Chargement...</p>
          ) : inscritsModal.error ? (
            <div className={errorBox}>{inscritsModal.error}</div>
          ) : inscritsModal.list.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#E6E1D5] p-6 text-center text-sm text-[#737873]">
              Aucun inscrit pour le moment.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm font-semibold text-[#2A6B59]">
                {inscritsModal.list.length} inscrit{plural(inscritsModal.list.length)}
              </p>
              {inscritsModal.paiementError && <div className={`mb-3 ${errorBox}`}>{inscritsModal.paiementError}</div>}
              <ul className="divide-y divide-[#E6E1D5] rounded-xl border border-[#E6E1D5]">
                {inscritsModal.list.map(({ id, role, nom, email, modePaiement, carteDerniers4, paiementRequis, paiementConfirme }) => (
                  <li key={id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F3D3E]">{role === "medecin" ? "Dr. " : ""}{nom}</p>
                      {email && (
                        <a href={`mailto:${email}`} className="block truncate text-xs text-[#737873] hover:underline">{email}</a>
                      )}
                      {modePaiement && (
                        <p className="text-xs text-[#2A6B59]">
                          Paiement : {MODES_PAIEMENT[modePaiement]}
                          {modePaiement === "carte" && carteDerniers4 ? ` (•••• ${carteDerniers4})` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      {role && (
                        <span className="rounded-full bg-[#EBF3F0] px-2.5 py-0.5 text-xs font-medium text-[#2A6B59]">
                          {role === "medecin" ? "Médecin" : "Étudiant"}
                        </span>
                      )}
                      {paiementRequis &&
                        (paiementConfirme ? (
                          <span className="text-xs font-semibold text-emerald-700">Paiement confirmé</span>
                        ) : inscritsModal.statut === "accepte" ? (
                          <button type="button" disabled={confirmingId !== null}
                            onClick={() => confirmerPaiementInscrit(id, nom)}
                            className={`${actionBtn} bg-[#0F3D3E] text-white disabled:opacity-50`}>
                            {confirmingId === id ? "Confirmation..." : "Confirmer le paiement"}
                          </button>
                        ) : (
                          <span className="text-xs text-amber-700">En attente (évènement non validé)</span>
                        ))}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Modal>
      )}

      {editingId && (
        <Modal onClose={closeEditModal} className="max-w-3xl border border-[#E6E1D5] p-6 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#D4AF37]">
                <CalendarCog size={22} />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Modifier l&apos;évènement</h2>
                <p className="text-xs text-[#737873]">
                  Toute modification nécessitera une nouvelle validation par l&apos;administrateur.
                </p>
              </div>
            </div>
            <CloseButton onClick={closeEditModal} disabled={editSubmitting} />
          </div>
          {editGlobalError && <div className={`mb-5 ${errorBox}`}>{editGlobalError}</div>}
          <form onSubmit={handleEditSubmit} noValidate className="space-y-5">
            {renderField("titre", "Titre")}
            <div className="grid gap-5 sm:grid-cols-3">
              {renderField("typeEvenement", "Type d'évènement", {}, TYPES_LABELS)}
              {renderField("modeEvenement", "Mode d'évènement", {}, MODES_LABELS)}
              {renderField("publicCible", "Public cible", {}, { ...PUBLICS_LABELS, les_deux: "Les deux" })}
            </div>
            <div role="group" aria-labelledby="specialites-label">
              <p
                id="specialites-label"
                className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]"
              >
                <Stethoscope size={16} /> Spécialités / Catégories *
              </p>
              <div className="flex flex-wrap gap-2 rounded-3xl border border-[#E6E1D5] bg-[#FAF8F5] p-4">
                {SPECIALITES.map((specialite) => {
                  const active = editForm.specialites.includes(specialite);
                  return (
                    <button
                      key={specialite}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSpecialite(specialite)}
                      className={`rounded-full px-3 py-2 text-sm transition ${
                        active
                          ? "bg-[#0F3D3E] font-semibold text-white"
                          : "text-[#181919] hover:bg-[#0F3D3E]/10"
                      }`}
                    >
                      {specialite}
                    </button>
                  );
                })}
              </div>
              {editErrors.specialites && <p className="mt-1 text-xs text-red-600">{editErrors.specialites}</p>}
            </div>
            {renderField("description", "Description", { rows: 4 })}
            {renderField("programme", "Programme d'évènement", { rows: 4 })}
            {renderField("objectifs", "Objectifs d'évènement", { rows: 3 })}
            <div className="grid gap-5 sm:grid-cols-2">
              {renderField("dateDebut", "Date et heure de début", { type: "datetime-local" })}
              {renderField("dateFin", "Date et heure de fin", { type: "datetime-local" })}
            </div>
            <Field label="Durée (calculée automatiquement)">
              <input readOnly className={`${inputClass} cursor-default bg-[#FAF8F5]`}
                value={`${calculerDuree(editForm.dateDebut, editForm.dateFin) ?? "—"} h`} />
            </Field>
            {renderField("dateLimiteInscription", "Date limite d'inscription (optionnelle)", { type: "datetime-local" })}
            {editForm.modeEvenement !== "online" && (
              <div className="space-y-2 text-sm text-[#4A4D4A]">
                {renderField("localisation", "Localisation")}
                <CarteLocalisation adresse={editForm.localisation} />
              </div>
            )}
            {editForm.modeEvenement !== "presentiel" && (
              <p className="rounded-xl bg-[#EBF3F0] px-4 py-3 text-sm text-[#2A6B59]">
                {editForm.lienVisio || "Le lien Google Meet sera généré automatiquement à l'enregistrement."}
              </p>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              {renderField("nombreDeParticipant", "Nombre de participants", { type: "number", min: "1", step: "1" })}
              {renderField("prix", "Prix (DT)", { type: "number", min: "0", step: "0.01" })}
            </div>
            {Number(editForm.prix) > 0 &&
              renderField("rib", "RIB bancaire (20 chiffres, pour les virements)", { inputMode: "numeric", maxLength: 30 })}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={closeEditModal} disabled={editSubmitting}
                className="rounded-xl border border-[#0F3D3E]/15 px-6 py-3 text-sm font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5] disabled:opacity-50">
                Annuler
              </button>
              <button type="submit" disabled={editSubmitting}
                className="rounded-xl bg-[#0F3D3E] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829] disabled:opacity-60">
                {editSubmitting ? "Enregistrement..." : "Enregistrer les modifications"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {paiementEvent && (
        <PaiementModal formation={paiementEvent} onClose={() => setPaiementEvent(null)} onConfirm={confirmerPaiement} />
      )}
      {avisEvent && <AvisEvenement evenement={avisEvent} onClose={() => setAvisEvent(null)} />}
      {chatEvent && <ChatEvenement evenement={chatEvent} onClose={() => setChatEvent(null)} />}
      {qrEvent && <QrPaiementModal evenement={qrEvent} onClose={() => setQrEvent(null)} />}

    </div>
  );
}