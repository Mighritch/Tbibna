import { useEffect, useState } from "react";
import {
  BookOpen,
  Clock,
  BarChart3,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Hourglass,
  Eye,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Ban,
  Users,
  Tag,
  Globe,
  Coins,
} from "lucide-react";

const ITEMS_PER_PAGE = 3;

const CATEGORIES_LABELS = {
  premiers_secours: "Premiers secours",
  simulation_medicale: "Simulation médicale",
  anatomie: "Anatomie",
  cardiologie: "Cardiologie",
  chirurgie: "Chirurgie",
  pediatrie: "Pédiatrie",
  dermatologie: "Dermatologie",
  neurologie: "Neurologie",
  medecine_generale: "Médecine générale",
  sante_publique: "Santé publique",
  hygiene_hospitaliere: "Hygiène hospitalière",
  nutrition: "Nutrition",
  secourisme: "Secourisme",
  radiologie: "Radiologie",
  pharmacie: "Pharmacie",
  sante_mentale: "Santé mentale",
  gynecologie: "Gynécologie",
  ophtalmologie: "Ophtalmologie",
  medecine_urgence: "Médecine d'urgence",
  biologie_medicale: "Biologie médicale",
};

const LANGUES_LABELS = {
  francais: "Français",
  anglais: "Anglais",
  arabe: "Arabe",
};

function Pagination({ currentPage, totalPages, totalItems, onPageChange }) {
  if (totalItems <= ITEMS_PER_PAGE) return null;

  const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const end = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E4DFD3] bg-white p-4 shadow-sm sm:flex-row">
      <p className="text-sm text-[#5C5A54]">
        Affichage de{" "}
        <span className="font-medium text-[#0F3D3E]">{start}</span> à{" "}
        <span className="font-medium text-[#0F3D3E]">{end}</span> sur{" "}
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

export default function AdminActivites() {
  const [activites, setActivites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [viewingActivite, setViewingActivite] = useState(null);
  const [filter, setFilter] = useState("all");

  // État pour la modale de refus avec motifRefus
  const [refusModalActivite, setRefusModalActivite] = useState(null);
  const [motifRefus, setMotifRefus] = useState("");
  const [refusError, setRefusError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadActivites = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/admin/activites", {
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

  const changeStatut = async (id, nouveauStatut, motif = null) => {
    setActionLoading(id);

    try {
      const res = await fetch(`/api/admin/activites/${id}/statut`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          statut: nouveauStatut,
          motifRefus: motif,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.message || "Erreur lors du changement de statut"
        );
      }

      setActivites((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                statut: nouveauStatut,
                motifRefus: data.motifRefus ?? null,
              }
            : a
        )
      );

      return true;
    } catch (err) {
      console.error(err);
      setError(err.message || "Erreur lors de l'action");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  const openRefusModal = (act) => {
    setRefusModalActivite(act);
    setMotifRefus(act.motifRefus || "");
    setRefusError(null);
  };

  const closeRefusModal = () => {
    setRefusModalActivite(null);
    setMotifRefus("");
    setRefusError(null);
  };

  const handleConfirmRefus = async (e) => {
    e.preventDefault();
    if (!refusModalActivite) return;

    if (!motifRefus.trim()) {
      setRefusError("Veuillez saisir un motif de refus.");
      return;
    }

    const ok = await changeStatut(
      refusModalActivite.id,
      "refuse",
      motifRefus.trim()
    );

    if (ok) {
      closeRefusModal();
      setViewingActivite(null);
    }
  };

  const getStatutBadge = (statut) => {
    switch (statut) {
      case "accepte":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 size={13} />
            Acceptée
          </span>
        );

      case "refuse":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
            <XCircle size={13} />
            Refusée
          </span>
        );

      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
            <Hourglass size={13} />
            En attente
          </span>
        );
    }
  };

  const filtered = activites.filter((a) => {
    if (filter === "all") return true;
    return a.statut === filter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);

  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setPage(1);
  };

  const handlePageChange = (p) => {
    setPage(p);
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const counts = {
    all: activites.length,
    en_attente: activites.filter((a) => a.statut === "en_attente").length,
    accepte: activites.filter((a) => a.statut === "accepte").length,
    refuse: activites.filter((a) => a.statut === "refuse").length,
  };

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
            Gestion des activités
          </h1>

          <p className="mt-1 text-[#5C5A54]">
            Validez ou refusez les activités proposées par les médecins.
          </p>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { key: "all", label: "Toutes" },
            { key: "en_attente", label: "En attente" },
            { key: "accepte", label: "Acceptées" },
            { key: "refuse", label: "Refusées" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => handleFilterChange(f.key)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                filter === f.key
                  ? "bg-[#0F3D3E] text-white"
                  : "border border-[#E4DFD3] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
              }`}
            >
              {f.label} ({counts[f.key]})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0F3D3E] border-t-transparent" />
          </div>
        ) : error ? (
          <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-800">
            <AlertCircle size={20} />
            <p>{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white py-16 text-center">
            <BookOpen size={40} className="mx-auto mb-4 text-[#0F3D3E]/40" />
            <h3 className="text-lg font-semibold text-[#0F3D3E]">
              Aucune activité
            </h3>
            <p className="mt-2 text-sm text-[#5C5A54]">
              {filter === "all"
                ? "Aucune activité n’a encore été créée."
                : "Aucune activité dans cette catégorie."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {paginated.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-sm transition hover:border-[#0F3D3E]/25 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="line-clamp-2 text-lg font-semibold text-[#0F3D3E]">
                        {act.titre}
                      </h2>
                      {getStatutBadge(act.statut)}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {act.categorie && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD3] bg-[#FBF9F4] px-2 py-0.5 text-xs font-medium text-[#0F3D3E]">
                          <Tag size={11} />
                          {CATEGORIES_LABELS[act.categorie] || act.categorie}
                        </span>
                      )}
                      {act.langue && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD3] bg-[#FBF9F4] px-2 py-0.5 text-xs text-[#5C5A54]">
                          <Globe size={11} />
                          {LANGUES_LABELS[act.langue] || act.langue}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        <Coins size={11} />
                        {act.prix > 0 ? `${act.prix} DT` : "Gratuit"}
                      </span>
                    </div>

                    <p className="mt-3 line-clamp-2 text-sm text-[#5C5A54]">
                      {act.description}
                    </p>

                    {act.statut === "refuse" && act.motifRefus && (
                      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        <span className="font-semibold">Motif :</span>{" "}
                        {act.motifRefus}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[#737873]">
                      <span className="flex items-center gap-1">
                        <Clock size={14} />
                        {act.duree} min
                      </span>

                      <span className="flex items-center gap-1">
                        <BarChart3 size={14} />
                        {act.difficulte}
                      </span>

                      <span className="flex items-center gap-1">
                        <Users size={14} />
                        {act.nbParticipants ?? 0}
                        {act.maxParticipants ? `/${act.maxParticipants}` : ""}
                      </span>
                    </div>

                    {act.medecinNom && (
                      <p className="mt-2 text-xs text-[#737873]">
                        Par :{" "}
                        <span className="font-medium text-[#0F3D3E]">
                          {act.medecinNom}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E4DFD3] pt-4">
                    <button
                      type="button"
                      onClick={() => setViewingActivite(act)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                    >
                      <Eye size={15} />
                      Voir
                    </button>

                    {act.statut !== "accepte" && (
                      <button
                        type="button"
                        disabled={actionLoading === act.id}
                        onClick={() => changeStatut(act.id, "accepte")}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {actionLoading === act.id ? (
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <Check size={15} />
                        )}
                        Accepter
                      </button>
                    )}

                    {act.statut !== "refuse" && (
                      <button
                        type="button"
                        disabled={actionLoading === act.id}
                        onClick={() => openRefusModal(act)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
                      >
                        <Ban size={15} />
                        Refuser
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filtered.length}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>

      {/* Modal Détails */}
      {viewingActivite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E4DFD3] bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-[#E4DFD3] bg-white px-6 py-4">
              <h2 className="text-xl font-semibold text-[#0F3D3E]">
                Détails de l'activité
              </h2>

              <button
                type="button"
                onClick={() => setViewingActivite(null)}
                className="rounded-lg p-1.5 text-[#5C5A54] transition hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-[#0F3D3E]">
                  {viewingActivite.titre}
                </h3>
                {getStatutBadge(viewingActivite.statut)}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-[#737873]">Catégorie :</span>
                  <p className="font-semibold text-[#0F3D3E]">
                    {CATEGORIES_LABELS[viewingActivite.categorie] ||
                      viewingActivite.categorie ||
                      "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[#737873]">Langue :</span>
                  <p className="font-semibold text-[#0F3D3E]">
                    {LANGUES_LABELS[viewingActivite.langue] ||
                      viewingActivite.langue ||
                      "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[#737873]">Difficulté :</span>
                  <p className="font-semibold capitalize text-[#0F3D3E]">
                    {viewingActivite.difficulte}
                  </p>
                </div>
                <div>
                  <span className="text-[#737873]">Durée :</span>
                  <p className="font-semibold text-[#0F3D3E]">
                    {viewingActivite.duree} min
                  </p>
                </div>
                <div>
                  <span className="text-[#737873]">Participants :</span>
                  <p className="font-semibold text-[#0F3D3E]">
                    {viewingActivite.nbParticipants ?? 0}
                    {viewingActivite.maxParticipants
                      ? ` / ${viewingActivite.maxParticipants}`
                      : " (illimité)"}
                  </p>
                </div>
                <div>
                  <span className="text-[#737873]">Prix :</span>
                  <p className="font-semibold text-emerald-700">
                    {viewingActivite.prix > 0
                      ? `${viewingActivite.prix} DT`
                      : "Gratuit"}
                  </p>
                </div>
                <div>
                  <span className="text-[#737873]">Note / Barème :</span>
                  <p className="font-semibold text-[#0F3D3E]">
                    {viewingActivite.note !== null &&
                    viewingActivite.note !== undefined
                      ? `/${viewingActivite.note}`
                      : "Non noté"}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-[#737873]">Date limite de dépôt :</span>
                  <p className="font-semibold text-[#0F3D3E]">
                    {viewingActivite.dateLimiteDepot
                      ? new Date(
                          viewingActivite.dateLimiteDepot
                        ).toLocaleString("fr-FR")
                      : "Aucune limite"}
                  </p>
                </div>
              </div>

              {viewingActivite.statut === "refuse" &&
                viewingActivite.motifRefus && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    <span className="font-semibold">Motif du refus :</span>{" "}
                    {viewingActivite.motifRefus}
                  </div>
                )}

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
                  Objectifs
                </h4>
                <p className="whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
                  {viewingActivite.objectifs || "—"}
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
            </div>

            <div className="sticky bottom-0 flex justify-end gap-3 border-t border-[#E4DFD3] bg-white px-6 py-4">
              {viewingActivite.statut !== "accepte" && (
                <button
                  type="button"
                  disabled={actionLoading === viewingActivite.id}
                  onClick={async () => {
                    await changeStatut(viewingActivite.id, "accepte");
                    setViewingActivite(null);
                  }}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  Accepter
                </button>
              )}

              {viewingActivite.statut !== "refuse" && (
                <button
                  type="button"
                  disabled={actionLoading === viewingActivite.id}
                  onClick={() => openRefusModal(viewingActivite)}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
                >
                  Refuser
                </button>
              )}

              <button
                type="button"
                onClick={() => setViewingActivite(null)}
                className="rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Motif de Refus (Admin) */}
      {refusModalActivite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E4DFD3] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4DFD3] px-6 py-4">
              <h2 className="text-lg font-semibold text-[#0F3D3E]">
                Refuser l'activité
              </h2>
              <button
                type="button"
                onClick={closeRefusModal}
                className="rounded-lg p-1.5 text-[#5C5A54] transition hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmRefus} className="p-6">
              <p className="mb-4 text-sm text-[#5C5A54]">
                Veuillez indiquer le motif du refus pour l'activité{" "}
                <span className="font-semibold text-[#0F3D3E]">
                  « {refusModalActivite.titre} »
                </span>
                . Ce motif sera visible par le médecin.
              </p>

              {refusError && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  <AlertCircle size={15} />
                  {refusError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Motif du refus *
                </label>
                <textarea
                  rows={4}
                  required
                  value={motifRefus}
                  onChange={(e) => setMotifRefus(e.target.value)}
                  placeholder="Ex : Les instructions manquent de précision clinique..."
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeRefusModal}
                  className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={actionLoading === refusModalActivite.id}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {actionLoading === refusModalActivite.id ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Ban size={15} />
                  )}
                  Confirmer le refus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}