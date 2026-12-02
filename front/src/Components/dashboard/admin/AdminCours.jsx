import { useEffect, useState } from "react";
import {
  BookOpen,
  Clock,
  Globe,
  Calendar,
  Loader2,
  AlertCircle,
  FileText,
  FileType2,
  Video,
  ExternalLink,
  CheckCircle2,
  Hourglass,
  Ban,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Users,
  Stethoscope,
  Target,
  BookCheck,
  Star,
  Info,
} from "lucide-react";
import DetailsCoursModal from "../shared/DetailsCoursModal";

const FILES_BASE_URL = "";
const ITEMS_PER_PAGE = 3;

function getContenuUrl(contenuCours) {
  if (!contenuCours) return null;
  if (contenuCours.startsWith("http")) return contenuCours;
  return `${FILES_BASE_URL}${contenuCours}`;
}

function ContenuIcon({ type }) {
  if (type === "pdf") return <FileText size={16} />;
  if (type === "word") return <FileType2 size={16} />;
  if (type === "video") return <Video size={16} />;
  return <FileText size={16} />;
}

function contenuLabel(type) {
  if (type === "pdf") return "Voir le PDF";
  if (type === "word") return "Voir le document Word";
  if (type === "video") return "Voir la vidéo";
  return "Voir le contenu";
}

function StatutBadge({ statut }) {
  if (statut === "approuve") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        <CheckCircle2 size={12} />
        Approuvé
      </span>
    );
  }
  if (statut === "rejete") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
        <Ban size={12} />
        Rejeté
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      <Hourglass size={12} />
      En attente
    </span>
  );
}

function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4DFD3] bg-white text-[#0F3D3E] transition hover:bg-[#0F3D3E]/5 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft size={18} />
      </button>

      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
        <button
          key={page}
          type="button"
          onClick={() => onPageChange(page)}
          className={`flex h-9 min-w-9 items-center justify-center rounded-xl px-3 text-sm font-semibold transition ${
            currentPage === page
              ? "bg-[#0F3D3E] text-[#F4C95D]"
              : "border border-[#E4DFD3] bg-white text-[#0F3D3E] hover:bg-[#0F3D3E]/5"
          }`}
        >
          {page}
        </button>
      ))}

      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4DFD3] bg-white text-[#0F3D3E] transition hover:bg-[#0F3D3E]/5 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

export default function AdminCours() {
  const [pendingCours, setPendingCours] = useState([]);
  const [approvedCours, setApprovedCours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [activeTab, setActiveTab] = useState("pending");

  // Détails d'un cours
  const [detailsCoursId, setDetailsCoursId] = useState(null);

  // Modale de rejet avec motif
  const [rejectModalCours, setRejectModalCours] = useState(null);
  const [motifRejet, setMotifRejet] = useState("");
  const [rejectError, setRejectError] = useState(null);

  // Pagination
  const [pendingPage, setPendingPage] = useState(1);
  const [approvedPage, setApprovedPage] = useState(1);

  useEffect(() => {
    let cancelled = false;

    async function loadCours() {
      setLoading(true);
      setError(null);

      try {
        const resPending = await fetch("/api/cours/admin/en-attente", {
          credentials: "include",
        });
        const textPending = await resPending.text();
        let dataPending;
        try {
          dataPending = JSON.parse(textPending);
        } catch {
          throw new Error(
            `Erreur serveur (${resPending.status}) sur les cours en attente.`
          );
        }
        if (!resPending.ok) {
          throw new Error(
            dataPending.error || "Impossible de charger les cours en attente."
          );
        }

        const resApproved = await fetch("/api/cours/public", {
          credentials: "include",
        });
        const textApproved = await resApproved.text();
        let dataApproved;
        try {
          dataApproved = JSON.parse(textApproved);
        } catch {
          throw new Error(
            `Erreur serveur (${resApproved.status}) sur les cours approuvés.`
          );
        }
        if (!resApproved.ok) {
          throw new Error(
            dataApproved.error || "Impossible de charger les cours publiés."
          );
        }

        if (!cancelled) {
          setPendingCours(dataPending);
          setApprovedCours(dataApproved);
          setPendingPage(1);
          setApprovedPage(1);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCours();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setPendingPage(1);
    setApprovedPage(1);
  };

  const handleApprove = async (id) => {
    setActionLoading(id);
    setError(null);

    try {
      const res = await fetch(`/api/cours/${id}/approuver`, {
        method: "POST",
        credentials: "include",
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Erreur serveur (${res.status}).`);
      }

      if (!res.ok) {
        throw new Error(data.error || "Impossible d'approuver le cours.");
      }

      const approved = pendingCours.find((c) => c.id === id);
      if (approved) {
        setPendingCours((prev) => prev.filter((c) => c.id !== id));
        setApprovedCours((prev) => [
          { ...approved, statut: "approuve", motifRejet: null },
          ...prev,
        ]);
      }

      setSuccessMessage(
        data.message ||
          "Cours approuvé avec succès. Les étudiants et médecins ont été notifiés."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const openRejectModal = (cours) => {
    setRejectModalCours(cours);
    setMotifRejet("");
    setRejectError(null);
  };

  const closeRejectModal = () => {
    if (actionLoading) return;
    setRejectModalCours(null);
    setMotifRejet("");
    setRejectError(null);
  };

  const confirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModalCours) return;

    if (!motifRejet.trim()) {
      setRejectError("Veuillez indiquer le motif du rejet.");
      return;
    }

    const id = rejectModalCours.id;
    setActionLoading(id);
    setRejectError(null);

    try {
      const res = await fetch(`/api/cours/${id}/rejeter`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ motifRejet: motifRejet.trim() }),
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Erreur serveur (${res.status}).`);
      }

      if (!res.ok) {
        throw new Error(data.error || "Impossible de rejeter le cours.");
      }

      setPendingCours((prev) => prev.filter((c) => c.id !== id));
      setSuccessMessage("Cours rejeté et médecin notifié.");
      setRejectModalCours(null);
      setMotifRejet("");
    } catch (err) {
      setRejectError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const renderCoursCard = (c, showActions = false) => {
    const contenuUrl = getContenuUrl(c.contenuCours);

    return (
      <article
        key={c.id}
        className="flex flex-col rounded-2xl border border-[#E4DFD3] bg-white p-5 shadow-sm transition hover:shadow-md"
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold leading-snug text-[#0F3D3E]">
            {c.titre}
          </h3>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="rounded-full bg-[#0F3D3E]/10 px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">
              {c.niveauCours}
            </span>
            <StatutBadge
              statut={c.statut || (showActions ? "en_attente" : "approuve")}
            />
          </div>
        </div>

        {/* Spécialités */}
        {Array.isArray(c.specialites) && c.specialites.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {c.specialites.map((spec) => (
              <span
                key={spec}
                className="inline-flex items-center gap-1 rounded-md bg-[#EBF3F0] px-2 py-0.5 text-[11px] font-medium text-[#2A6B59]"
              >
                <Stethoscope size={11} />
                {spec}
              </span>
            ))}
          </div>
        )}

        <p className="mb-3 line-clamp-2 text-sm text-[#5C5A54]">
          {c.description}
        </p>

        {/* Objectifs pédagogiques */}
        {Array.isArray(c.objectifs) && c.objectifs.length > 0 && (
          <div className="mb-3 rounded-xl bg-[#FBF9F4] p-3 text-xs">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-[#0F3D3E]">
              <Target size={13} />
              Objectifs ({c.objectifs.length}) :
            </p>
            <ul className="list-inside list-disc space-y-0.5 text-[#5C5A54]">
              {c.objectifs.slice(0, 3).map((obj, idx) => (
                <li key={idx} className="truncate">
                  {obj}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Prérequis */}
        {c.prerequis && (
          <div className="mb-3 flex items-start gap-1.5 text-xs text-[#5C5A54]">
            <BookCheck size={14} className="mt-0.5 shrink-0 text-[#0F3D3E]" />
            <span className="line-clamp-2">
              <strong className="text-[#0F3D3E]">Prérequis :</strong>{" "}
              {c.prerequis}
            </span>
          </div>
        )}

        <div className="mt-auto space-y-2 border-t border-[#E4DFD3] pt-3 text-xs text-[#737873]">
          {c.publicCible && (
            <div className="flex items-center gap-2">
              <Users size={14} className="text-[#0F3D3E]" />
              <span className="font-medium text-[#3C3A34]">
                {c.publicCible}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={14} />
              <span>{c.duree} min</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe size={14} />
              <span>{c.langueCours}</span>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar size={14} />
              <span>
                {c.dateCreation
                  ? new Date(c.dateCreation).toLocaleDateString("fr-FR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—"}
              </span>
            </div>
            {c.moyenneNotes !== null && c.moyenneNotes !== undefined && (
              <div className="flex items-center gap-1 font-semibold text-amber-600">
                <Star size={13} className="fill-amber-400 text-amber-400" />
                <span>
                  {c.moyenneNotes}/5 ({c.nombreNotes})
                </span>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDetailsCoursId(c.id)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#0F3D3E]/30 bg-white px-3 py-2.5 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#0F3D3E]/5"
        >
          <Info size={14} />
          Voir les détails
        </button>

        {contenuUrl && (
          <a
            href={contenuUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-3 py-2.5 text-xs font-semibold text-[#0F3D3E] transition hover:border-[#0F3D3E]/40 hover:bg-[#0F3D3E]/5"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ContenuIcon type={c.typeContenu} />
              <span className="truncate">
                {contenuLabel(c.typeContenu)}
                {c.nomOriginalFichier ? ` — ${c.nomOriginalFichier}` : ""}
              </span>
            </span>
            <ExternalLink size={14} className="shrink-0" />
          </a>
        )}

        {showActions && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => handleApprove(c.id)}
              disabled={actionLoading === c.id}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {actionLoading === c.id ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}
              Approuver
            </button>
            <button
              type="button"
              onClick={() => openRejectModal(c)}
              disabled={actionLoading === c.id}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              <X size={14} />
              Rejeter
            </button>
          </div>
        )}
      </article>
    );
  };

  const pendingTotalPages = Math.ceil(pendingCours.length / ITEMS_PER_PAGE);
  const approvedTotalPages = Math.ceil(approvedCours.length / ITEMS_PER_PAGE);

  const pendingPaginated = pendingCours.slice(
    (pendingPage - 1) * ITEMS_PER_PAGE,
    pendingPage * ITEMS_PER_PAGE
  );
  const approvedPaginated = approvedCours.slice(
    (approvedPage - 1) * ITEMS_PER_PAGE,
    approvedPage * ITEMS_PER_PAGE
  );

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
            Gestion des cours
          </h1>
          <p className="mt-1 text-sm text-[#5C5A54]">
            Validez ou rejetez les cours soumis par les médecins. Consultez
            également les cours déjà publiés.
          </p>
        </div>

        {/* Success */}
        {successMessage && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 size={18} />
            {successMessage}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 flex gap-2 border-b border-[#E4DFD3]">
          <button
            type="button"
            onClick={() => handleTabChange("pending")}
            className={`px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === "pending"
                ? "border-b-2 border-[#0F3D3E] text-[#0F3D3E]"
                : "text-[#5C5A54] hover:text-[#0F3D3E]"
            }`}
          >
            En attente
            {pendingCours.length > 0 && (
              <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                {pendingCours.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("approved")}
            className={`px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === "approved"
                ? "border-b-2 border-[#0F3D3E] text-[#0F3D3E]"
                : "text-[#5C5A54] hover:text-[#0F3D3E]"
            }`}
          >
            Publiés
            {approvedCours.length > 0 && (
              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                {approvedCours.length}
              </span>
            )}
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#5C5A54]">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#0F3D3E]" />
            <p>Chargement des cours...</p>
          </div>
        )}

        {/* Contenu des onglets */}
        {!loading && !error && (
          <>
            {activeTab === "pending" && (
              <>
                {pendingCours.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white p-12 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0F3D3E]/5 text-[#0F3D3E]">
                      <BookOpen size={28} />
                    </div>
                    <h2 className="text-lg font-semibold text-[#0F3D3E]">
                      Aucun cours en attente
                    </h2>
                    <p className="mt-2 text-sm text-[#5C5A54]">
                      Tous les cours soumis ont déjà été traités.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {pendingPaginated.map((c) => renderCoursCard(c, true))}
                    </div>
                    <Pagination
                      currentPage={pendingPage}
                      totalPages={pendingTotalPages}
                      onPageChange={setPendingPage}
                    />
                  </>
                )}
              </>
            )}

            {activeTab === "approved" && (
              <>
                {approvedCours.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white p-12 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0F3D3E]/5 text-[#0F3D3E]">
                      <BookOpen size={28} />
                    </div>
                    <h2 className="text-lg font-semibold text-[#0F3D3E]">
                      Aucun cours publié
                    </h2>
                    <p className="mt-2 text-sm text-[#5C5A54]">
                      Les cours approuvés apparaîtront ici.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {approvedPaginated.map((c) => renderCoursCard(c, false))}
                    </div>
                    <Pagination
                      currentPage={approvedPage}
                      totalPages={approvedTotalPages}
                      onPageChange={setApprovedPage}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Modale de détails */}
      {detailsCoursId && (
        <DetailsCoursModal
          coursId={detailsCoursId}
          coursInitial={
            [...pendingCours, ...approvedCours].find((c) => c.id === detailsCoursId) || null
          }
          onClose={() => setDetailsCoursId(null)}
        />
      )}

      {/* Modale de rejet avec motif */}
      {rejectModalCours && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#0F3D3E]">
                Rejeter le cours
              </h2>
              <button
                type="button"
                onClick={closeRejectModal}
                className="text-[#5C5A54] hover:text-[#0F3D3E]"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mb-4 text-sm text-[#5C5A54]">
              Vous êtes sur le point de rejeter le cours{" "}
              <strong className="text-[#0F3D3E]">
                « {rejectModalCours.titre} »
              </strong>
              . Veuillez préciser le motif au médecin :
            </p>

            <form onSubmit={confirmReject} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#3C3A34]">
                  Motif du rejet *
                </label>
                <textarea
                  rows={4}
                  required
                  value={motifRejet}
                  onChange={(e) => setMotifRejet(e.target.value)}
                  placeholder="Ex : Le document PDF est illisible, merci d'importer une version plus claire ou de compléter les objectifs..."
                  className="w-full rounded-xl border border-[#E4DFD3] p-3 text-sm outline-none focus:border-red-500"
                />
              </div>

              {rejectError && (
                <p className="text-xs font-medium text-red-600">
                  {rejectError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeRejectModal}
                  disabled={Boolean(actionLoading)}
                  className="rounded-xl border border-[#E4DFD3] px-4 py-2 text-sm font-medium text-[#5C5A54] hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={Boolean(actionLoading)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {actionLoading === rejectModalCours.id ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Ban size={15} />
                  )}
                  Confirmer le rejet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}