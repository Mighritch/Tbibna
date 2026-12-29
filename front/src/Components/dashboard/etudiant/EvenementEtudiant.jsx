import { useEffect, useMemo, useState } from "react";
import CarteLocalisation from "../shared/CarteLocalisation";
import {
  Search, Users, Clock, CalendarDays, ArrowUpDown, User as UserIcon, Heart,
  ChevronLeft, ChevronRight, Stethoscope, Tag, CheckCircle2, UserPlus, Eye, X,
  FileText, Target, ListChecks, AlertCircle, Star, Award, Printer, Download, Monitor,
  Video,
} from "lucide-react";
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
const TYPES_LABELS = { congres: "Congrès", conference: "Conférence", seminaire: "Séminaire" };
const MODES_LABELS = { presentiel: "Présentiel", online: "Online", hybride: "Hybride" };
const PUBLICS_LABELS = { etudiants: "Étudiants", medecins: "Médecins", les_deux: "Étudiants et médecins" };

const typeLabel = (e) => TYPES_LABELS[e.typeEvenement] ?? e.typeEvenement ?? "";
const modeLabel = (e) => MODES_LABELS[e.modeEvenement] ?? e.modeEvenement ?? "";
const byType = (a, b) => typeLabel(a).localeCompare(typeLabel(b), "fr");
const byNumber = (key, fallback = 0) => (a, b) => (a[key] ?? fallback) - (b[key] ?? fallback);
const reverse = (fn) => (a, b) => fn(b, a);
const TRIS = {
  date: { label: "Date (par défaut)", fn: null },
  type_asc: { label: "Type : A → Z", fn: byType },
  type_desc: { label: "Type : Z → A", fn: reverse(byType) },
  prix_asc: { label: "Prix : croissant", fn: byNumber("prix") },
  prix_desc: { label: "Prix : décroissant", fn: reverse(byNumber("prix")) },
  part_asc: { label: "Participants : croissant", fn: byNumber("nombreDeParticipant") },
  part_desc: { label: "Participants : décroissant", fn: reverse(byNumber("nombreDeParticipant")) },
  note_desc: { label: "Note : meilleure → moins bonne", fn: reverse(byNumber("noteMoyenne", -1)) },
  note_asc: { label: "Note : croissante", fn: byNumber("noteMoyenne", 6) },
};

const selectClass =
  "w-full appearance-none rounded-xl border border-[#E6E1D5] bg-white py-3 pl-9 pr-4 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]";
const iconClass = "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]";
const errorBox = "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700";
const toggleBtn = "inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm transition";
const actionBtn = "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold";
const pageBtn =
  "inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#2A6B59] disabled:cursor-not-allowed disabled:opacity-40";

async function api(url, message, options = {}) {
  const res = await fetch(url, { credentials: "include", ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || message);
  return data;
}

function getInscriptionStatus(e) {
  const label =
    (e.isEvenementTermine && "Terminé") ||
    (e.isEvenementCommence && "Évènement commencé") ||
    (e.isDateLimiteDepassee && "Inscriptions closes") ||
    (e.isComplet && "Complet");
  return { blocked: Boolean(label), label: label || "S'inscrire" };
}

function getPlaces(e) {
  const inscrits = e.nombreInscrits ?? 0;
  const places = e.placesRestantes ?? Math.max(0, (e.nombreDeParticipant ?? 0) - inscrits);
  const complet = Boolean(e.isComplet);
  return {
    inscrits,
    complet,
    color: complet ? "text-red-600" : "text-[#2A6B59]",
    text: complet ? "Complet" : `${places} place${plural(places)} restante${plural(places)}`,
  };
}

function Modal({ onClose, overlay, className, children }) {
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${overlay}`} onClick={onClose}>
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${className}`}
        onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function CloseButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label="Fermer"
      className="rounded-lg p-2 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E]">
      <X size={20} />
    </button>
  );
}

function Tags({ e, size }) {
  return (
    <>
      {e.modeEvenement && (
        <span className={`inline-flex items-center gap-1 rounded-full border border-[#2A6B59]/30 bg-[#EBF3F0] px-2.5 font-semibold text-[#2A6B59] ${size}`}>
          <Monitor size={12} />{modeLabel(e)}
        </span>
      )}
      {e.specialite && (
        <span className={`inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 font-medium text-[#0F3D3E] ${size}`}>
          <Stethoscope size={12} className="text-[#2A6B59]" />{e.specialite}
        </span>
      )}
      {e.publicCible && (
        <span className={`rounded-full bg-[#EBF3F0] px-2.5 font-medium text-[#2A6B59] ${size}`}>
          Public : {PUBLICS_LABELS[e.publicCible] ?? e.publicCible}
        </span>
      )}
    </>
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

export default function EvenementsEtudiant() {
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("tous");
  const [modeFilter, setModeFilter] = useState("tous");
  const [sortBy, setSortBy] = useState("date");
  const [onlyFavoris, setOnlyFavoris] = useState(false);
  const [onlyInscrits, setOnlyInscrits] = useState(false);
  const [togglingIds, setTogglingIds] = useState({});
  const [inscribingIds, setInscribingIds] = useState({});
  const [ratingIds, setRatingIds] = useState({});
  const [hoverRatings, setHoverRatings] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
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
    return () => { cancelled = true; };
  }, []);

  const patchEvent = (id, changes) => {
    const apply = (e) => (e && e.id === id ? { ...e, ...changes } : e);
    setEvenements((prev) => prev.map(apply));
    setSelectedEvent(apply);
  };
  const replaceEvent = (data) => {
    const apply = (e) => (e && e.id === data.id ? data : e);
    setEvenements((prev) => prev.map(apply));
    setSelectedEvent(apply);
  };

  const setBusy = (setter, id, busy) =>
    setter((prev) => {
      const next = { ...prev };
      if (busy) next[id] = true;
      else delete next[id];
      return next;
    });

  const openDetails = async (ev) => {
    setSelectedEvent(ev);
    setDetailsLoading(true);
    setDetailsError("");
    const fallback = "Impossible de charger les détails.";
    try {
      const data = await api(`/api/evenements/${ev.id}`, fallback);
      setSelectedEvent(data);
      setEvenements((prev) => prev.map((e) => (e.id === data.id ? data : e)));
    } catch (err) {
      setDetailsError(err.message || fallback);
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setSelectedEvent(null);
    setDetailsError("");
    setDetailsLoading(false);
  };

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

  const handleToggleFavori = async (id) => {
    if (togglingIds[id]) return;
    const current = evenements.find((e) => e.id === id) || (selectedEvent?.id === id ? selectedEvent : null);
    if (!current) return;
    setBusy(setTogglingIds, id, true);
    patchEvent(id, { isFavori: !current.isFavori });
    try {
      const res = await fetch(`/api/evenements/${id}/favori`, { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      patchEvent(id, { isFavori: Boolean(data.isFavori) });
    } catch {
      patchEvent(id, { isFavori: current.isFavori });
      setError("Impossible de mettre à jour vos favoris.");
    } finally {
      setBusy(setTogglingIds, id, false);
    }
  };

  const mutate = async ({ ev, ids, setIds, path, options, message, success }) => {
    if (ids[ev.id]) return;
    setBusy(setIds, ev.id, true);
    setError("");
    setSuccessMessage("");
    try {
      const data = await api(`/api/evenements/${ev.id}/${path}`, message, options);
      replaceEvent(data);
      setSuccessMessage(success(data));
    } catch (err) {
      setError(err.message || message);
    } finally {
      setBusy(setIds, ev.id, false);
    }
  };

  const envoyerInscription = (ev) =>
    mutate({
      ev, ids: inscribingIds, setIds: setInscribingIds, path: "inscription",
      options: {
        method: ev.isInscrit ? "DELETE" : "POST",
      },
      message: "Impossible de mettre à jour votre inscription.",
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
      ev, ids: inscribingIds, setIds: setInscribingIds, path: "liste-attente",
      options: { method: ev.enListeAttente ? "DELETE" : "POST" },
      message: "Impossible de mettre à jour la liste d'attente.",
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

  const handleNoter = (ev, note) =>
    mutate({
      ev, ids: ratingIds, setIds: setRatingIds, path: "note",
      options: { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) },
      message: "Impossible d'enregistrer votre note.",
      success: (d) => `Votre note (${note}/5) pour « ${d.titre} » a été enregistrée.`,
    });

  const handleSupprimerNote = (ev) =>
    mutate({
      ev, ids: ratingIds, setIds: setRatingIds, path: "note",
      options: { method: "DELETE" },
      message: "Impossible de supprimer votre note.",
      success: (d) => `Votre note pour « ${d.titre} » a été supprimée.`,
    });

  const handleHoverRating = (id, value) => setHoverRatings((prev) => ({ ...prev, [id]: value }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = evenements.filter(
      (e) =>
        (!onlyFavoris || e.isFavori) &&
        (!onlyInscrits || e.isInscrit) &&
        (typeFilter === "tous" || e.typeEvenement === typeFilter) &&
        (modeFilter === "tous" || e.modeEvenement === modeFilter) &&
        (!q || (e.titre ?? "").toLowerCase().includes(q))
    );
    const sorter = TRIS[sortBy]?.fn;
    return sorter ? list.sort(sorter) : list;
  }, [evenements, search, typeFilter, modeFilter, sortBy, onlyFavoris, onlyInscrits]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const changeFilter = (setter, value) => {
    setter(value);
    setCurrentPage(1);
  };

  const starRating = (e) => (
    <StarRating evenement={e} disabled={Boolean(ratingIds[e.id])} hoverValue={hoverRatings[e.id] ?? null}
      onHover={handleHoverRating} onRate={handleNoter} onDelete={handleSupprimerNote} />
  );

  const registrationActions = (e) => {
    const busy = Boolean(inscribingIds[e.id]);
    const status = getInscriptionStatus(e);
    return (
      <>
        <button type="button" onClick={() => setAvisEvent(e)}
          className={`${actionBtn} border border-[#2A6B59]/25 bg-white text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
          Avis
        </button>
        {e.peutDiscuter && (
          <button type="button" onClick={() => setChatEvent(e)}
            className={`${actionBtn} border border-[#2A6B59]/25 bg-white text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
            Discussion
          </button>
        )}
        {e.isInscrit && e.attestationNumero && (!e.paiementRequis || e.paiementConfirme) && (
          <button type="button" onClick={() => openAttestation(e)}
            className={`${actionBtn} border border-[#D4AF37]/50 bg-[#FAF6E8] text-[#0F3D3E] transition hover:bg-[#D4AF37] hover:text-white`}>
            <Award size={16} /> Attestation
          </button>
        )}
        {e.isInscrit ? (
          <button type="button" disabled={busy || Boolean(e.isEvenementCommence)} onClick={() => handleToggleInscription(e)}
            className={`${actionBtn} border border-emerald-200 bg-emerald-50 text-emerald-800 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50`}>
            <CheckCircle2 size={16} />
            {busy ? "Traitement..." : e.isEvenementCommence ? "Inscrit" : "Inscrit · Se désinscrire"}
          </button>
        ) : e.publicCible === "medecins" ? (
          <span className="inline-flex items-center rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#737873]">
            Réservé aux médecins
          </span>
        ) : (
          <>
            {(e.enListeAttente || e.peutRejoindreListeAttente) && (
              <button type="button" disabled={busy} onClick={() => handleListeAttente(e)}
                className={`${actionBtn} border border-amber-300 bg-amber-50 text-amber-800 transition hover:bg-amber-100 disabled:opacity-50`}>
                <Clock size={16} />
                {e.enListeAttente ? "Quitter la liste d'attente" : "Rejoindre la liste d'attente"}
              </button>
            )}
            {!(e.isComplet && (e.enListeAttente || e.peutRejoindreListeAttente)) && (
              <button type="button" disabled={busy || status.blocked} onClick={() => handleToggleInscription(e)}
                className={`${actionBtn} bg-[#2A6B59] text-white shadow-sm transition hover:bg-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-50`}>
                <UserPlus size={16} />
                {busy ? "Inscription..." : status.label}
              </button>
            )}
          </>
        )}
      </>
    );
  };

  const selected = selectedEvent;
  const selectedPlaces = selected && getPlaces(selected);
  const attestation = attestationModal?.data;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">Évènements</h1>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <button type="button" onClick={() => setShowCalendar(!showCalendar)}
            className={`${toggleBtn} ${showCalendar
              ? "border-[#0F3D3E] bg-[#0F3D3E] text-white"
              : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"}`}>
            <CalendarDays size={16} />
            <span>{showCalendar ? "Retour à la liste" : "Mon calendrier"}</span>
          </button>
          {!showCalendar && (<>
          <button type="button" onClick={() => changeFilter(setOnlyInscrits, !onlyInscrits)}
            className={`${toggleBtn} ${onlyInscrits
              ? "border-[#0F3D3E] bg-[#0F3D3E] text-white"
              : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"}`}>
            <CheckCircle2 size={16} className={onlyInscrits ? "text-emerald-300" : "text-[#2A6B59]"} />
            <span>Mes inscriptions ({evenements.filter((e) => e.isInscrit).length})</span>
          </button>
          <button type="button" onClick={() => changeFilter(setOnlyFavoris, !onlyFavoris)}
            className={`${toggleBtn} ${onlyFavoris
              ? "border-[#2A6B59] bg-[#2A6B59] text-white"
              : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#2A6B59]"}`}>
            <Heart size={16} className={onlyFavoris ? "fill-white text-white" : "text-[#2A6B59]"} />
            <span>Mes favoris ({evenements.filter((e) => e.isFavori).length})</span>
          </button>
          <div className="relative w-full sm:w-72">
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
          <div className="relative w-full sm:w-60">
            <ArrowUpDown size={16} className={iconClass} />
            <select value={sortBy} onChange={(e) => changeFilter(setSortBy, e.target.value)} className={selectClass}>
              {Object.entries(TRIS).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
            </select>
          </div>
          </>)}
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
        <CalendrierInscriptions evenements={evenements} onDetails={openDetails} />
      )}
      {!showCalendar && !loading && !error && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white p-10 text-center text-sm text-[#737873]">
          {onlyInscrits
            ? "Vous n'êtes inscrit à aucun évènement."
            : onlyFavoris
            ? "Vous n'avez aucun évènement en favoris."
            : search.trim() || typeFilter !== "tous" || modeFilter !== "tous"
            ? "Aucun évènement ne correspond à votre recherche."
            : "Aucun évènement disponible pour le moment."}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        {!showCalendar && paginated.map((e) => {
          const places = getPlaces(e);
          const favoriLabel = e.isFavori ? "Retirer des favoris" : "Ajouter aux favoris";
          return (
            <article key={e.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleToggleFavori(e.id)} disabled={Boolean(togglingIds[e.id])}
                      aria-label={favoriLabel} title={favoriLabel}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${e.isFavori
                        ? "border-red-200 bg-red-50 text-red-600"
                        : "border-[#E6E1D5] bg-white text-[#737873] hover:border-red-200 hover:text-red-500"}`}>
                      <Heart size={17} className={e.isFavori ? "fill-red-500 text-red-500" : ""} />
                    </button>
                    {e.typeEvenement && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-1 text-xs font-semibold text-white">
                        <Tag size={12} />{typeLabel(e)}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-[#EBF3F0] px-3 py-1 text-xs font-bold text-[#2A6B59]">
                    {e.prix > 0 ? `${e.prix} DT` : "Gratuit"}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-[#0F3D3E]">{e.titre}</h2>
                {(e.modeEvenement || e.specialite || e.publicCible) && (
                  <div className="mt-2 flex flex-wrap gap-2 text-xs"><Tags e={e} size="py-0.5" /></div>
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
                    <Users size={15} className="text-[#2A6B59]" /> {places.inscrits} / {e.nombreDeParticipant} inscrits
                    <span className={`ml-1 text-xs font-semibold ${places.color}`}>({places.text})</span>
                  </li>
                  {e.enListeAttente && (
                    <li className="font-semibold text-amber-700">
                      Liste d&apos;attente : vous êtes n° {e.positionListeAttente} sur {e.nombreEnAttente}
                    </li>
                  )}
                  {e.auteurNom && (
                    <li className="flex items-center gap-2">
                      <UserIcon size={15} className="text-[#2A6B59]" /> Organisé par {e.auteurNom}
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
                {starRating(e)}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E1D5] pt-4">
                <button type="button" onClick={() => openDetails(e)}
                  className={`${actionBtn} border border-[#2A6B59]/25 bg-[#EBF3F0]/60 text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white`}>
                  <Eye size={16} /> Détails
                </button>
                {registrationActions(e)}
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
            <button type="button" onClick={() => setCurrentPage(Math.max(1, page - 1))} disabled={page === 1} className={pageBtn}>
              <ChevronLeft size={16} /> Précédent
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" onClick={() => setCurrentPage(n)}
                  className={`h-9 w-9 rounded-xl text-sm font-semibold transition ${page === n
                    ? "bg-[#2A6B59] text-white shadow-sm"
                    : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#2A6B59]"}`}>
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

      {selected && (
        <Modal onClose={closeDetails} overlay="bg-[#0F3D3E]/50" className="max-w-3xl border border-[#E6E1D5] p-6 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {selected.typeEvenement && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-1 text-xs font-semibold text-white">
                    <Tag size={12} />{typeLabel(selected)}
                  </span>
                )}
                <Tags e={selected} size="py-1 text-xs" />
                <span className="rounded-full bg-[#EBF3F0] px-3 py-1 text-xs font-bold text-[#2A6B59]">
                  {selected.prix > 0 ? `${selected.prix} DT` : "Gratuit"}
                </span>
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">{selected.titre}</h2>
            </div>
            <CloseButton onClick={closeDetails} />
          </div>
          {detailsLoading && <p className="mb-4 text-sm text-[#737873]">Actualisation des détails...</p>}
          {detailsError && <div className={`mb-4 ${errorBox}`}>{detailsError}</div>}

          <div className="grid gap-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-4 text-sm text-[#4A4D4A] sm:grid-cols-2">
            {[
              { label: "Début", icon: CalendarDays, value: fmt(selected.dateDebut) },
              { label: "Fin", icon: CalendarDays, value: fmt(selected.dateFin) },
              selected.dateLimiteInscription && {
                label: "Date limite d'inscription",
                icon: AlertCircle,
                wide: true,
                color: selected.isDateLimiteDepassee ? "text-red-600" : "text-amber-600",
                value: (
                  <span className={selected.isDateLimiteDepassee ? "font-semibold text-red-600" : ""}>
                    {fmt(selected.dateLimiteInscription)}
                    {selected.isDateLimiteDepassee ? " (Dépassée)" : ""}
                  </span>
                ),
              },
              { label: "Durée", icon: Clock, value: `${selected.duree ?? ""} h` },
              { label: "Mode", icon: Monitor, value: modeLabel(selected) || "—" },
              selected.lienVisio && {
                label: "Visioconférence",
                icon: Video,
                wide: true,
                value: (
                  <a href={selected.lienVisio} target="_blank" rel="noopener noreferrer" className="break-all font-semibold underline">Rejoindre la visioconférence</a>
                ),
              },
              {
                label: "Inscrits",
                icon: Users,
                value: (
                  <>
                    {selectedPlaces.inscrits} / {selected.nombreDeParticipant}{" "}
                    <span className={`font-semibold ${selectedPlaces.color}`}>({selectedPlaces.text})</span>
                  </>
                ),
              },
              selected.enListeAttente && {
                label: "Liste d'attente",
                icon: Clock,
                value: `vous êtes n° ${selected.positionListeAttente} sur ${selected.nombreEnAttente}`,
              },
              selected.auteurNom && { label: "Organisé par", icon: UserIcon, value: selected.auteurNom },
              selected.rib && { label: "RIB bancaire", icon: FileText, wide: true, value: selected.rib },
              selected.isInscrit && selected.paiementRequis && {
                label: "Statut du paiement",
                icon: CheckCircle2,
                value: selected.paiementConfirme ? "Confirmé" : "En attente de confirmation",
              },
              selected.isInscrit && selected.modePaiement && {
                label: "Mode de paiement",
                icon: CheckCircle2,
                value: `${MODES_PAIEMENT[selected.modePaiement]}${
                  selected.modePaiement === "carte" && selected.carteDerniers4 ? ` (•••• ${selected.carteDerniers4})` : ""
                }`,
              },
            ]
              .filter(Boolean)
              .map(({ label, icon: Icon, value, wide, color = "text-[#2A6B59]" }) => (
                <div key={label} className={`flex items-center gap-2 ${wide ? "sm:col-span-2" : ""}`}>
                  <Icon size={16} className={`shrink-0 ${color}`} />
                  <span><strong className="text-[#0F3D3E]">{label} :</strong> {value}</span>
                </div>
              ))}
          </div>
          {selected.localisation && (
            <div className="mt-4 text-sm text-[#4A4D4A]">
              <CarteLocalisation key={selected.id} adresse={selected.localisation} ouverte />
            </div>
          )}
          {starRating(selected)}

          <div className="mt-6 space-y-5">
            {[
              ["Description", FileText, selected.description],
              ["Programme", ListChecks, selected.programme],
              ["Objectifs", Target, selected.objectifs],
            ].map(([title, Icon, text]) => (
              <div key={title}>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                  <Icon size={16} className="text-[#2A6B59]" /> {title}
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#4A4D4A]">{text || "—"}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E1D5] pt-5">
            <button type="button" onClick={() => handleToggleFavori(selected.id)} disabled={Boolean(togglingIds[selected.id])}
              className={`${actionBtn} border transition disabled:opacity-50 ${selected.isFavori
                ? "border-red-200 bg-red-50 text-red-600"
                : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-red-200 hover:text-red-500"}`}>
              <Heart size={16} className={selected.isFavori ? "fill-red-500 text-red-500" : ""} />
              {selected.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {registrationActions(selected)}
              <button type="button" onClick={closeDetails}
                className="rounded-xl border border-[#0F3D3E]/15 px-4 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]">
                Fermer
              </button>
            </div>
          </div>
        </Modal>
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
      {paiementEvent && (
        <PaiementModal formation={paiementEvent} onClose={() => setPaiementEvent(null)} onConfirm={confirmerPaiement} />
      )}
      {avisEvent && <AvisEvenement evenement={avisEvent} onClose={() => setAvisEvent(null)} />}
      {chatEvent && <ChatEvenement evenement={chatEvent} onClose={() => setChatEvent(null)} />}
      {qrEvent && <QrPaiementModal evenement={qrEvent} onClose={() => setQrEvent(null)} />}

    </div>
  );
}