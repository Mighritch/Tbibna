import { useEffect, useMemo, useState } from "react";
import {
  Search,
  MapPin,
  Users,
  Clock,
  CalendarDays,
  ArrowUpDown,
  User as UserIcon,
  Heart,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  Tag,
  CheckCircle2,
  UserPlus,
  Eye,
  X,
  FileText,
  Target,
  ListChecks,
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
    return () => {
      cancelled = true;
    };
  }, []);

  const openDetails = async (ev) => {
    setSelectedEvent(ev);
    setDetailsLoading(true);
    setDetailsError("");

    try {
      const res = await fetch(`/api/evenements/${ev.id}`, {
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Impossible de charger les détails.");
      }

      setSelectedEvent(data);
      setEvenements((prev) => prev.map((e) => (e.id === data.id ? data : e)));
    } catch (err) {
      setDetailsError(err.message || "Impossible de charger les détails.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setSelectedEvent(null);
    setDetailsError("");
    setDetailsLoading(false);
  };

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

  const handleToggleFavori = async (id) => {
    if (togglingIds[id]) return;

    const current =
      evenements.find((e) => e.id === id) ||
      (selectedEvent?.id === id ? selectedEvent : null);
    if (!current) return;

    const optimisticValue = !current.isFavori;

    setTogglingIds((prev) => ({ ...prev, [id]: true }));
    setEvenements((prev) =>
      prev.map((e) => (e.id === id ? { ...e, isFavori: optimisticValue } : e))
    );
    setSelectedEvent((prev) =>
      prev && prev.id === id ? { ...prev, isFavori: optimisticValue } : prev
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
      setSelectedEvent((prev) =>
        prev && prev.id === id ? { ...prev, isFavori: Boolean(data.isFavori) } : prev
      );
    } catch {
      setEvenements((prev) =>
        prev.map((e) => (e.id === id ? { ...e, isFavori: current.isFavori } : e))
      );
      setSelectedEvent((prev) =>
        prev && prev.id === id ? { ...prev, isFavori: current.isFavori } : prev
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
      setSelectedEvent((prev) => (prev && prev.id === data.id ? data : prev));
      setSuccessMessage(
        data.isInscrit
          ? `Vous êtes inscrit à « ${data.titre} ». Votre attestation d'inscription (${data.attestationNumero ?? ""}) a été générée.`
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

  const handleHoverRating = (id, value) => {
    setHoverRatings((prev) => ({ ...prev, [id]: value }));
  };

  const handleNoter = async (ev, note) => {
    if (ratingIds[ev.id]) return;

    setRatingIds((prev) => ({ ...prev, [ev.id]: true }));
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

      setEvenements((prev) => prev.map((e) => (e.id === data.id ? data : e)));
      setSelectedEvent((prev) => (prev && prev.id === data.id ? data : prev));
      setSuccessMessage(`Votre note (${note}/5) pour « ${data.titre} » a été enregistrée.`);
    } catch (err) {
      setError(err.message || "Impossible d'enregistrer votre note.");
    } finally {
      setRatingIds((prev) => {
        const next = { ...prev };
        delete next[ev.id];
        return next;
      });
    }
  };

  const handleSupprimerNote = async (ev) => {
    if (ratingIds[ev.id]) return;

    setRatingIds((prev) => ({ ...prev, [ev.id]: true }));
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

      setEvenements((prev) => prev.map((e) => (e.id === data.id ? data : e)));
      setSelectedEvent((prev) => (prev && prev.id === data.id ? data : prev));
      setSuccessMessage(`Votre note pour « ${data.titre} » a été supprimée.`);
    } catch (err) {
      setError(err.message || "Impossible de supprimer votre note.");
    } finally {
      setRatingIds((prev) => {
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
      if (typeFilter !== "tous" && e.typeEvenement !== typeFilter) return false;
      if (q && !(e.titre ?? "").toLowerCase().includes(q)) return false;
      return true;
    });

    const sorter = TRIS[sortBy]?.fn;
    if (sorter) list = [...list].sort(sorter);

    return list;
  }, [evenements, search, typeFilter, sortBy, onlyFavoris, onlyInscrits]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedEvenements = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filtered, safeCurrentPage]);

  const selectedNombreInscrits = selectedEvent?.nombreInscrits ?? 0;
  const selectedPlacesRestantes = selectedEvent
    ? selectedEvent.placesRestantes ??
      Math.max(0, (selectedEvent.nombreDeParticipant ?? 0) - selectedNombreInscrits)
    : 0;
  const selectedIsComplet = Boolean(selectedEvent?.isComplet);
  const selectedReserveMedecins = selectedEvent?.publicCible === "medecins";
  const selectedInscriptionStatus = selectedEvent
    ? getInscriptionStatus(selectedEvent)
    : { blocked: false, label: "S'inscrire" };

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

          <div className="relative w-full sm:w-52">
            <Tag
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
            />
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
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
            : search.trim() || typeFilter !== "tous"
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
          const inscriptionStatus = getInscriptionStatus(e);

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
                    <Users size={15} className="text-[#2A6B59]" /> {nombreInscrits} /{" "}
                    {e.nombreDeParticipant} inscrits
                    <span
                      className={`ml-1 text-xs font-semibold ${
                        isComplet ? "text-red-600" : "text-[#2A6B59]"
                      }`}
                    >
                      (
                      {isComplet
                        ? "Complet"
                        : `${placesRestantes} place${placesRestantes > 1 ? "s" : ""} restante${placesRestantes > 1 ? "s" : ""}`}
                      )
                    </span>
                  </li>
                  {e.auteurNom && (
                    <li className="flex items-center gap-2">
                      <UserIcon size={15} className="text-[#2A6B59]" /> Organisé par{" "}
                      {e.auteurNom}
                    </li>
                  )}
                </ul>

                <StarRating
                  evenement={e}
                  disabled={Boolean(ratingIds[e.id])}
                  hoverValue={hoverRatings[e.id] ?? null}
                  onHover={handleHoverRating}
                  onRate={handleNoter}
                  onDelete={handleSupprimerNote}
                />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E1D5] pt-4">
                <button
                  type="button"
                  onClick={() => openDetails(e)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#2A6B59]/25 bg-[#EBF3F0]/60 px-4 py-2.5 text-sm font-semibold text-[#2A6B59] transition hover:bg-[#2A6B59] hover:text-white"
                >
                  <Eye size={16} /> Détails
                </button>

                {e.isInscrit && e.attestationNumero && (
                  <button
                    type="button"
                    onClick={() => openAttestation(e)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#FAF6E8] px-4 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#D4AF37] hover:text-white"
                  >
                    <Award size={16} /> Attestation
                  </button>
                )}

                {e.isInscrit ? (
                  <button
                    type="button"
                    disabled={Boolean(inscribingIds[e.id]) || Boolean(e.isEvenementCommence)}
                    onClick={() => handleToggleInscription(e)}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CheckCircle2 size={16} />
                    {inscribingIds[e.id]
                      ? "Traitement..."
                      : e.isEvenementCommence
                      ? "Inscrit"
                      : "Inscrit · Se désinscrire"}
                  </button>
                ) : reserveMedecins ? (
                  <span className="inline-flex items-center rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#737873]">
                    Réservé aux médecins
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(inscribingIds[e.id]) || inscriptionStatus.blocked}
                    onClick={() => handleToggleInscription(e)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <UserPlus size={16} />
                    {inscribingIds[e.id] ? "Inscription..." : inscriptionStatus.label}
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

      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D3E]/50 p-4 backdrop-blur-sm"
          onClick={closeDetails}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedEvent.typeEvenement && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-1 text-xs font-semibold text-white">
                      <Tag size={12} />
                      {TYPES_LABELS[selectedEvent.typeEvenement] ??
                        selectedEvent.typeEvenement}
                    </span>
                  )}
                  {selectedEvent.specialite && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#0F3D3E]">
                      <Stethoscope size={12} className="text-[#2A6B59]" />
                      {selectedEvent.specialite}
                    </span>
                  )}
                  {selectedEvent.publicCible && (
                    <span className="rounded-full bg-[#EBF3F0] px-2.5 py-1 text-xs font-medium text-[#2A6B59]">
                      Public :{" "}
                      {PUBLICS_LABELS[selectedEvent.publicCible] ??
                        selectedEvent.publicCible}
                    </span>
                  )}
                  <span className="rounded-full bg-[#EBF3F0] px-3 py-1 text-xs font-bold text-[#2A6B59]">
                    {selectedEvent.prix > 0 ? `${selectedEvent.prix} DT` : "Gratuit"}
                  </span>
                </div>

                <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
                  {selectedEvent.titre}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeDetails}
                aria-label="Fermer"
                className="rounded-lg p-2 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E]"
              >
                <X size={20} />
              </button>
            </div>

            {detailsLoading && (
              <p className="mb-4 text-sm text-[#737873]">
                Actualisation des détails...
              </p>
            )}

            {detailsError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {detailsError}
              </div>
            )}

            <div className="grid gap-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-4 text-sm text-[#4A4D4A] sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className="shrink-0 text-[#2A6B59]" />
                <span>
                  <strong className="text-[#0F3D3E]">Début :</strong>{" "}
                  {fmt(selectedEvent.dateDebut)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className="shrink-0 text-[#2A6B59]" />
                <span>
                  <strong className="text-[#0F3D3E]">Fin :</strong>{" "}
                  {fmt(selectedEvent.dateFin)}
                </span>
              </div>
              {selectedEvent.dateLimiteInscription && (
                <div className="flex items-center gap-2 sm:col-span-2">
                  <AlertCircle
                    size={16}
                    className={`shrink-0 ${
                      selectedEvent.isDateLimiteDepassee ? "text-red-600" : "text-amber-600"
                    }`}
                  />
                  <span>
                    <strong className="text-[#0F3D3E]">
                      Date limite d&apos;inscription :
                    </strong>{" "}
                    <span
                      className={
                        selectedEvent.isDateLimiteDepassee
                          ? "font-semibold text-red-600"
                          : ""
                      }
                    >
                      {fmt(selectedEvent.dateLimiteInscription)}
                      {selectedEvent.isDateLimiteDepassee ? " (Dépassée)" : ""}
                    </span>
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock size={16} className="shrink-0 text-[#2A6B59]" />
                <span>
                  <strong className="text-[#0F3D3E]">Durée :</strong>{" "}
                  {selectedEvent.duree} h
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin size={16} className="shrink-0 text-[#2A6B59]" />
                <span>
                  <strong className="text-[#0F3D3E]">Lieu :</strong>{" "}
                  {selectedEvent.localisation}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users size={16} className="shrink-0 text-[#2A6B59]" />
                <span>
                  <strong className="text-[#0F3D3E]">Inscrits :</strong>{" "}
                  {selectedNombreInscrits} / {selectedEvent.nombreDeParticipant}{" "}
                  <span
                    className={`font-semibold ${
                      selectedIsComplet ? "text-red-600" : "text-[#2A6B59]"
                    }`}
                  >
                    (
                    {selectedIsComplet
                      ? "Complet"
                      : `${selectedPlacesRestantes} place${selectedPlacesRestantes > 1 ? "s" : ""} restante${selectedPlacesRestantes > 1 ? "s" : ""}`}
                    )
                  </span>
                </span>
              </div>
              {selectedEvent.auteurNom && (
                <div className="flex items-center gap-2">
                  <UserIcon size={16} className="shrink-0 text-[#2A6B59]" />
                  <span>
                    <strong className="text-[#0F3D3E]">Organisé par :</strong>{" "}
                    {selectedEvent.auteurNom}
                  </span>
                </div>
              )}
            </div>

            <StarRating
              evenement={selectedEvent}
              disabled={Boolean(ratingIds[selectedEvent.id])}
              hoverValue={hoverRatings[selectedEvent.id] ?? null}
              onHover={handleHoverRating}
              onRate={handleNoter}
              onDelete={handleSupprimerNote}
            />

            <div className="mt-6 space-y-5">
              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                  <FileText size={16} className="text-[#2A6B59]" /> Description
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#4A4D4A]">
                  {selectedEvent.description || "—"}
                </p>
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                  <ListChecks size={16} className="text-[#2A6B59]" /> Programme
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#4A4D4A]">
                  {selectedEvent.programme || "—"}
                </p>
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                  <Target size={16} className="text-[#2A6B59]" /> Objectifs
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#4A4D4A]">
                  {selectedEvent.objectifs || "—"}
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E1D5] pt-5">
              <button
                type="button"
                onClick={() => handleToggleFavori(selectedEvent.id)}
                disabled={Boolean(togglingIds[selectedEvent.id])}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                  selectedEvent.isFavori
                    ? "border-red-200 bg-red-50 text-red-600"
                    : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-red-200 hover:text-red-500"
                }`}
              >
                <Heart
                  size={16}
                  className={selectedEvent.isFavori ? "fill-red-500 text-red-500" : ""}
                />
                {selectedEvent.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {selectedEvent.isInscrit && selectedEvent.attestationNumero && (
                  <button
                    type="button"
                    onClick={() => openAttestation(selectedEvent)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#FAF6E8] px-4 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#D4AF37] hover:text-white"
                  >
                    <Award size={16} /> Attestation
                  </button>
                )}

                {selectedEvent.isInscrit ? (
                  <button
                    type="button"
                    disabled={
                      Boolean(inscribingIds[selectedEvent.id]) ||
                      Boolean(selectedEvent.isEvenementCommence)
                    }
                    onClick={() => handleToggleInscription(selectedEvent)}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CheckCircle2 size={16} />
                    {inscribingIds[selectedEvent.id]
                      ? "Traitement..."
                      : selectedEvent.isEvenementCommence
                      ? "Inscrit"
                      : "Inscrit · Se désinscrire"}
                  </button>
                ) : selectedReserveMedecins ? (
                  <span className="inline-flex items-center rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#737873]">
                    Réservé aux médecins
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={
                      Boolean(inscribingIds[selectedEvent.id]) ||
                      selectedInscriptionStatus.blocked
                    }
                    onClick={() => handleToggleInscription(selectedEvent)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <UserPlus size={16} />
                    {inscribingIds[selectedEvent.id]
                      ? "Inscription..."
                      : selectedInscriptionStatus.label}
                  </button>
                )}

                <button
                  type="button"
                  onClick={closeDetails}
                  className="rounded-xl border border-[#0F3D3E]/15 px-4 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                >
                  Fermer
                </button>
              </div>
            </div>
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
    </div>
  );
}