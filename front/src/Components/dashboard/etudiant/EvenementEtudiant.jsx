import { useEffect, useMemo, useState } from "react";
import {
  Search, MapPin, Users, Clock, CalendarDays, ArrowUpDown, User as UserIcon, Heart,
  ChevronLeft, ChevronRight, Stethoscope, Tag, CheckCircle2, UserPlus, Eye, X,
  FileText, Target, ListChecks, AlertCircle, Star, Award, Printer, Download, CreditCard, Lock,
} from "lucide-react";
import QrPaiementModal from "../shared/QrPaiementModal";
import CalendrierInscriptions from "../shared/CalendrierInscription";

const fmt = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—";
const plural = (n) => (n > 1 ? "s" : "");
const ITEMS_PER_PAGE = 4;
const MODES_PAIEMENT = { especes: "Espèces", carte: "Carte bancaire", virement: "Virement" };
const TYPES_LABELS = { congres: "Congrès", conference: "Conférence", seminaire: "Séminaire" };
const PUBLICS_LABELS = { etudiants: "Étudiants", medecins: "Médecins", les_deux: "Étudiants et médecins" };

const typeLabel = (e) => TYPES_LABELS[e.typeEvenement] ?? e.typeEvenement ?? "";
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

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#181919] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/10";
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

function validateCard(c) {
  const e = {};
  if (!c.titulaire.trim() || c.titulaire.trim().length < 3) {
    e.titulaire = "Le nom du titulaire est obligatoire.";
  }
  const digits = c.numero.replace(/\D/g, "");
  if (!/^\d{16}$/.test(digits)) {
    e.numero = "Le numéro de carte doit contenir exactement 16 chiffres.";
  }
  const m = c.expiration.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!m) {
    e.expiration = "Format invalide (MM/AA).";
  } else {
    const now = new Date();
    const expYear = 2000 + Number(m[2]);
    const expMonth = Number(m[1]) - 1;
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const expDate = new Date(expYear, expMonth, 1);
    if (expDate < currentMonthStart) {
      e.expiration = "La carte est expirée.";
    }
  }
  if (!/^\d{3,4}$/.test(c.cvv.replace(/\D/g, ""))) {
    e.cvv = "Le CVV doit contenir 3 ou 4 chiffres.";
  }
  return e;
}

function formatCardNumber(value) {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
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
      {peutNoter && (
        <p className="mt-1 text-[11px] text-[#737873]">
          {maNote ? `Votre note : ${maNote} / 5` : "Cliquez sur une étoile pour noter cet évènement"}
        </p>
      )}
    </div>
  );
}

function PaiementModal({ evenement, onClose, onConfirm }) {
  const [mode, setMode] = useState("");
  const [carte, setCarte] = useState({ titulaire: "", numero: "", expiration: "", cvv: "" });
  const [cardErrors, setCardErrors] = useState({});

  const handleCardChange = (field, formatter) => (e) => {
    const val = formatter ? formatter(e.target.value) : e.target.value;
    setCarte((prev) => ({ ...prev, [field]: val }));
    setCardErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleConfirm = () => {
    if (!mode) return;
    if (mode === "carte") {
      const errs = validateCard(carte);
      if (Object.keys(errs).length) {
        setCardErrors(errs);
        return;
      }
      return onConfirm(mode, {
        titulaire: carte.titulaire.trim(),
        numero: carte.numero.replace(/\D/g, ""),
        expiration: carte.expiration.trim(),
        cvv: carte.cvv.replace(/\D/g, ""),
      });
    }
    return onConfirm(mode, null);
  };

  return (
    <Modal onClose={onClose} overlay="bg-[#0F3D3E]/60" className="max-w-md border border-[#E6E1D5] p-6">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Mode de paiement</h2>
          <p className="text-sm text-[#737873]">{evenement.titre} · {evenement.prix} DT</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>
      <div className="space-y-2">
        {Object.entries(MODES_PAIEMENT).map(([key, label]) => (
          <label key={key}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium text-[#0F3D3E] ${
              mode === key ? "border-[#2A6B59] bg-[#EBF3F0]" : "border-[#E6E1D5] bg-white"
            }`}>
            <input type="radio" name="modePaiement" value={key} checked={mode === key}
              onChange={() => { setMode(key); setCardErrors({}); }}
              className="accent-[#2A6B59]" />
            {label}
          </label>
        ))}
      </div>

      {mode === "carte" && (
        <div className="mt-4 space-y-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-4">
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-[#0F3D3E]">
            <CreditCard size={15} className="text-[#2A6B59]" />
            <span>Informations de la carte bancaire</span>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F3D3E]">Nom du titulaire</label>
            <input type="text" value={carte.titulaire} onChange={handleCardChange("titulaire")}
              placeholder="Ex. Yassine Trabelsi" autoComplete="cc-name" className={inputClass} />
            {cardErrors.titulaire && <p className="mt-1 text-xs text-red-600">{cardErrors.titulaire}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F3D3E]">Numéro de carte</label>
            <input type="text" inputMode="numeric" value={carte.numero}
              onChange={handleCardChange("numero", formatCardNumber)}
              placeholder="1234 5678 9012 3456" maxLength={19} autoComplete="cc-number" className={inputClass} />
            {cardErrors.numero && <p className="mt-1 text-xs text-red-600">{cardErrors.numero}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F3D3E]">Expiration (MM/AA)</label>
              <input type="text" inputMode="numeric" value={carte.expiration}
                onChange={handleCardChange("expiration", formatExpiry)}
                placeholder="09/28" maxLength={5} autoComplete="cc-exp" className={inputClass} />
              {cardErrors.expiration && <p className="mt-1 text-xs text-red-600">{cardErrors.expiration}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F3D3E]">CVV</label>
              <input type="password" inputMode="numeric" value={carte.cvv}
                onChange={handleCardChange("cvv", (v) => v.replace(/\D/g, "").slice(0, 4))}
                placeholder="123" maxLength={4} autoComplete="cc-csc" className={inputClass} />
              {cardErrors.cvv && <p className="mt-1 text-xs text-red-600">{cardErrors.cvv}</p>}
            </div>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-[#737873]">
            <Lock size={12} className="text-[#2A6B59]" />
            Paiement simulé sécurisé : le numéro complet et le CVV ne sont pas stockés.
          </p>
        </div>
      )}

      {mode === "virement" && (
        <p className="mt-3 break-all rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-3 text-sm text-[#0F3D3E]">
          {evenement.rib
            ? <>RIB de l&apos;organisateur : <strong className="select-all">{evenement.rib}</strong></>
            : "RIB non renseigné. Contactez l'organisateur."}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onClose}
          className="rounded-xl border border-[#0F3D3E]/15 px-4 py-2.5 text-sm font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5]">
          Annuler
        </button>
        <button type="button" disabled={!mode} onClick={handleConfirm}
          className="rounded-xl bg-[#2A6B59] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {mode === "carte" ? `Payer ${evenement.prix} DT et s'inscrire` : "Confirmer l'inscription"}
        </button>
      </div>
    </Modal>
  );
}

export default function EvenementsEtudiant() {
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("tous");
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
  const [qrEvent, setQrEvent] = useState(null);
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

  const envoyerInscription = (ev, modePaiement, carte = null) =>
    mutate({
      ev, ids: inscribingIds, setIds: setInscribingIds, path: "inscription",
      options: {
        method: ev.isInscrit ? "DELETE" : "POST",
        ...(modePaiement && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ modePaiement, ...(carte ? { carte } : {}) }),
        }),
      },
      message: "Impossible de mettre à jour votre inscription.",
      success: (d) => {
        if (d.isInscrit && ["especes", "virement"].includes(d.modePaiement)) setQrEvent(d);
        return d.isInscrit
          ? `Vous êtes inscrit à « ${d.titre} ». Votre attestation d'inscription (${d.attestationNumero ?? ""}) a été générée.`
          : `Votre inscription à « ${d.titre} » a été annulée.`;
      },
    });

  const handleToggleInscription = (ev) => {
    if (!ev.isInscrit && ev.prix > 0) return setPaiementEvent(ev);
    return envoyerInscription(ev);
  };

  const confirmerPaiement = (mode, carte) => {
    const ev = paiementEvent;
    setPaiementEvent(null);
    envoyerInscription(ev, mode, carte);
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
        (!q || (e.titre ?? "").toLowerCase().includes(q))
    );
    const sorter = TRIS[sortBy]?.fn;
    return sorter ? list.sort(sorter) : list;
  }, [evenements, search, typeFilter, sortBy, onlyFavoris, onlyInscrits]);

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
        {e.isInscrit && e.attestationNumero && (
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
          <button type="button" disabled={busy || status.blocked} onClick={() => handleToggleInscription(e)}
            className={`${actionBtn} bg-[#2A6B59] text-white shadow-sm transition hover:bg-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-50`}>
            <UserPlus size={16} />
            {busy ? "Inscription..." : status.label}
          </button>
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
            : search.trim() || typeFilter !== "tous"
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
                {(e.specialite || e.publicCible) && (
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
                  <li className="flex items-center gap-2"><MapPin size={15} className="text-[#2A6B59]" /> {e.localisation}</li>
                  <li className="flex items-center gap-2">
                    <Users size={15} className="text-[#2A6B59]" /> {places.inscrits} / {e.nombreDeParticipant} inscrits
                    <span className={`ml-1 text-xs font-semibold ${places.color}`}>({places.text})</span>
                  </li>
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
                  {e.isInscrit && ["especes", "virement"].includes(e.modePaiement) && (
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
              { label: "Lieu", icon: MapPin, value: selected.localisation },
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
              selected.auteurNom && { label: "Organisé par", icon: UserIcon, value: selected.auteurNom },
              selected.rib && { label: "RIB bancaire", icon: FileText, wide: true, value: selected.rib },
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
                    ["Spécialité", attestation.specialite || "—"],
                    ["Dates", `${fmt(attestation.dateDebut)} → ${fmt(attestation.dateFin)}`],
                    ["Lieu", attestation.localisation || "—"],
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
        <PaiementModal evenement={paiementEvent} onClose={() => setPaiementEvent(null)} onConfirm={confirmerPaiement} />
      )}
      {qrEvent && <QrPaiementModal evenement={qrEvent} onClose={() => setQrEvent(null)} />}

    </div>
  );
}