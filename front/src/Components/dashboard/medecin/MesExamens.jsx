import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Clock, Award, FileText, Search, UserCheck, Users, Heart, ChevronLeft, ChevronRight, Stethoscope, Layers, ListChecks, RotateCcw, TrendingUp, Pencil, Trash2, X, Save, CheckCheck, UserPlus, Loader2, PlayCircle, Mail, Calendar, ClipboardCheck, MessageSquare } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import SoumissionsExamen from "../medecin/SoumssionsExamen";
import {
  SPECIALITES_EXAMEN,
  NIVEAUX_EXAMEN,
  TYPES_EXAMEN,
} from "../../../constants/examenConstants";

const ITEMS_PER_PAGE = 4;

export default function MesExamens() {
  const navigate = useNavigate();
  const [examens, setExamens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [specialiteFilter, setSpecialiteFilter] = useState("");
  const [niveauFilter, setNiveauFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [termineFilter, setTermineFilter] = useState("");
  const [filtreAuteur, setFiltreAuteur] = useState("moi");
  const [togglingId, setTogglingId] = useState(null);
  const [termineId, setTermineId] = useState(null);
  const [inscrivantId, setInscrivantId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [deletingId, setDeletingId] = useState(null);
  const [editingExamen, setEditingExamen] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [inscritsModalExamen, setInscritsModalExamen] = useState(null);
  const [inscritsList, setInscritsList] = useState([]);
  const [loadingInscrits, setLoadingInscrits] = useState(false);
  const [inscritsError, setInscritsError] = useState("");
  const [searchInscrit, setSearchInscrit] = useState("");

  const [soumissionsExamen, setSoumissionsExamen] = useState(null);

  const [referentiels, setReferentiels] = useState({
    specialites: SPECIALITES_EXAMEN,
    niveaux: NIVEAUX_EXAMEN,
    typesExamen: TYPES_EXAMEN,
  });
  const { token } = useAuth();

  useEffect(() => {
    const fetchReferentiels = async () => {
      try {
        const res = await fetch("/api/examens/referentiels");
        if (res.ok) {
          const data = await res.json();
          setReferentiels({
            specialites: data.specialites?.length ? data.specialites : SPECIALITES_EXAMEN,
            niveaux: data.niveaux?.length ? data.niveaux : NIVEAUX_EXAMEN,
            typesExamen: data.typesExamen?.length ? data.typesExamen : TYPES_EXAMEN,
          });
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchReferentiels();
  }, []);

  useEffect(() => {
    const fetchExamens = async () => {
      try {
        const res = await fetch("/api/examens", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          setExamens(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchExamens();
  }, [token]);

  const openInscritsModal = async (examen) => {
    setInscritsModalExamen(examen);
    setInscritsList([]);
    setInscritsError("");
    setSearchInscrit("");
    setLoadingInscrits(true);

    try {
      const res = await fetch(`/api/examens/${examen.id}/inscrits`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setInscritsList(Array.isArray(data.inscrits) ? data.inscrits : []);
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examen.id
              ? { ...ex, inscritsCount: data.total ?? (data.inscrits?.length || 0) }
              : ex
          )
        );
      } else {
        setInscritsError(data.error || "Impossible de charger la liste des inscrits.");
      }
    } catch (err) {
      console.error(err);
      setInscritsError("Erreur réseau lors du chargement des inscrits.");
    } finally {
      setLoadingInscrits(false);
    }
  };

  const closeInscritsModal = () => {
    setInscritsModalExamen(null);
    setInscritsList([]);
    setInscritsError("");
    setSearchInscrit("");
  };

  const filteredInscrits = useMemo(() => {
    if (!searchInscrit.trim()) return inscritsList;
    const q = searchInscrit.toLowerCase();
    return inscritsList.filter(
      (item) =>
        item.nomComplet?.toLowerCase().includes(q) ||
        item.email?.toLowerCase().includes(q) ||
        item.typeParticipant?.toLowerCase().includes(q)
    );
  }, [inscritsList, searchInscrit]);

  const handleToggleFavori = async (examenId) => {
    if (togglingId) return;
    setTogglingId(examenId);

    setExamens((prev) =>
      prev.map((ex) =>
        ex.id === examenId ? { ...ex, isFavori: !ex.isFavori } : ex
      )
    );

    try {
      const res = await fetch(`/api/examens/${examenId}/favori`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const data = await res.json();
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examenId ? { ...ex, isFavori: data.isFavori } : ex
          )
        );
      } else {
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examenId ? { ...ex, isFavori: !ex.isFavori } : ex
          )
        );
      }
    } catch (err) {
      console.error(err);
      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, isFavori: !ex.isFavori } : ex
        )
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleInscrire = async (examenId) => {
    if (inscrivantId) return;
    setInscrivantId(examenId);
    try {
      const res = await fetch(`/api/examens/${examenId}/inscrire`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examenId ? { ...ex, inscrit: true } : ex
          )
        );
      } else {
        window.alert(data.error || "Impossible de s'inscrire à cet examen.");
      }
    } catch (err) {
      console.error(err);
      window.alert("Erreur réseau lors de l'inscription.");
    } finally {
      setInscrivantId(null);
    }
  };

  const handleToggleTermine = async (examenId) => {
    if (termineId) return;
    setTermineId(examenId);

    const previous = examens.find((ex) => ex.id === examenId)?.isTermine ?? false;
    setExamens((prev) =>
      prev.map((ex) =>
        ex.id === examenId ? { ...ex, isTermine: !previous } : ex
      )
    );

    try {
      const res = await fetch(`/api/examens/${examenId}/termine`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examenId ? { ...ex, isTermine: Boolean(data.isTermine) } : ex
          )
        );
      } else {
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examenId ? { ...ex, isTermine: previous } : ex
          )
        );
        window.alert(data.error || "Impossible de mettre à jour le statut.");
      }
    } catch (err) {
      console.error(err);
      setExamens((prev) =>
        prev.map((ex) =>
          ex.id === examenId ? { ...ex, isTermine: previous } : ex
        )
      );
    } finally {
      setTermineId(null);
    }
  };

  const handleDelete = async (examen) => {
    if (deletingId) return;
    const message = examen.statut === "publié"
      ? `Cet examen est publié. Le supprimer retirera aussi les inscriptions des étudiants.\n\nVoulez-vous vraiment supprimer « ${examen.titre} » ?`
      : `Voulez-vous vraiment supprimer « ${examen.titre} » ?`;
    if (!window.confirm(message)) return;

    setDeletingId(examen.id);
    try {
      const res = await fetch(`/api/examens/${examen.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setExamens((prev) => prev.filter((ex) => ex.id !== examen.id));
      } else {
        const data = await res.json().catch(() => ({}));
        window.alert(data.error || "Impossible de supprimer cet examen.");
      }
    } catch (err) {
      console.error(err);
      window.alert("Erreur réseau lors de la suppression.");
    } finally {
      setDeletingId(null);
    }
  };

  const openEdit = (examen) => {
    setFormError("");
    setEditingExamen(examen);
    setForm({
      titre: examen.titre ?? "",
      specialite: examen.specialite ?? "",
      niveau: examen.niveau ?? "",
      typeExamen: examen.typeExamen ?? "",
      instructions: examen.instructions ?? "",
      duree: examen.duree ?? 0,
      pointsTotaux: examen.pointsTotaux ?? 20,
      pointsDePassage: examen.pointsDePassage ?? 10,
      tentativeMax: examen.tentativeMax ?? 1,
    });
  };

  const closeEdit = () => {
    if (saving) return;
    setEditingExamen(null);
    setFormError("");
  };

  const updateField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingExamen || saving) return;

    if (!form.titre.trim()) {
      setFormError("Le titre est obligatoire.");
      return;
    }
    if (Number(form.pointsDePassage) > Number(form.pointsTotaux)) {
      setFormError("Les points de passage ne peuvent pas dépasser les points totaux.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const res = await fetch(`/api/examens/${editingExamen.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          titre: form.titre.trim(),
          specialite: form.specialite,
          niveau: form.niveau,
          typeExamen: form.typeExamen,
          instructions: form.instructions,
          duree: Number(form.duree),
          pointsTotaux: Number(form.pointsTotaux),
          pointsDePassage: Number(form.pointsDePassage),
          tentativeMax: Number(form.tentativeMax),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === editingExamen.id ? { ...ex, ...data.examen } : ex
          )
        );
        setEditingExamen(null);
      } else {
        setFormError(data.error || "Impossible de modifier cet examen.");
      }
    } catch (err) {
      console.error(err);
      setFormError("Erreur réseau lors de la modification.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20";

  const countMoi = examens.filter((ex) => ex.estProprietaire).length;
  const countConfreres = examens.filter((ex) => !ex.estProprietaire).length;
  const countFavoris = examens.filter(
    (ex) => !ex.estProprietaire && ex.isFavori
  ).length;

  const effectiveTermineFilter = filtreAuteur === "moi" ? "" : termineFilter;

  const filtered = useMemo(() => {
    return examens.filter((ex) => {
      const matchSearch = ex.titre?.toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;

      if (specialiteFilter && ex.specialite !== specialiteFilter) {
        return false;
      }

      if (niveauFilter && ex.niveau !== niveauFilter) {
        return false;
      }

      if (typeFilter && ex.typeExamen !== typeFilter) {
        return false;
      }

      if (effectiveTermineFilter === "termine" && !ex.isTermine) {
        return false;
      }

      if (effectiveTermineFilter === "non_termine" && ex.isTermine) {
        return false;
      }

      if (filtreAuteur === "moi") return ex.estProprietaire;
      if (filtreAuteur === "favoris") return !ex.estProprietaire && ex.isFavori;
      return !ex.estProprietaire;
    });
  }, [
    examens,
    search,
    specialiteFilter,
    niveauFilter,
    typeFilter,
    effectiveTermineFilter,
    filtreAuteur,
  ]);

  const hasActiveFilters = Boolean(
    search ||
      specialiteFilter ||
      niveauFilter ||
      typeFilter ||
      effectiveTermineFilter
  );

  const resetFilters = () => {
    setSearch("");
    setSpecialiteFilter("");
    setNiveauFilter("");
    setTypeFilter("");
    setTermineFilter("");
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedExamens = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filtered, safeCurrentPage]);

  const renderStatutBadge = (statut) => {
    if (statut === "publié") {
      return (
        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-green-100 text-green-700">
          Publié
        </span>
      );
    }
    if (statut === "archivé") {
      return (
        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-700">
          Refusé / Archivé
        </span>
      );
    }
    return (
      <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
        En attente
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-[#737873]">Chargement des examens...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">
            Examens
          </h1>
          <p className="mt-1 text-sm text-[#737873]">
            Gérez vos examens, suivez les inscrits et consultez ceux validés des autres médecins
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/dashboard/medecin/examens/ajouter")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-600/25 transition hover:scale-[1.01] hover:from-emerald-500 hover:to-teal-500"
        >
          <Plus size={18} />
          Ajouter un examen
        </button>
      </div>

      <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="inline-flex flex-wrap rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-1 w-fit">
          <button
            type="button"
            onClick={() => {
              setFiltreAuteur("moi");
              setCurrentPage(1);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              filtreAuteur === "moi"
                ? "bg-white text-[#0F3D3E] shadow-sm"
                : "text-[#737873] hover:text-[#0F3D3E]"
            }`}
          >
            Mes examens ({countMoi})
          </button>
          <button
            type="button"
            onClick={() => {
              setFiltreAuteur("confreres");
              setCurrentPage(1);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              filtreAuteur === "confreres"
                ? "bg-white text-[#0F3D3E] shadow-sm"
                : "text-[#737873] hover:text-[#0F3D3E]"
            }`}
          >
            Confrères ({countConfreres})
          </button>
          <button
            type="button"
            onClick={() => {
              setFiltreAuteur("favoris");
              setCurrentPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition ${
              filtreAuteur === "favoris"
                ? "bg-white text-[#0F3D3E] shadow-sm"
                : "text-[#737873] hover:text-[#0F3D3E]"
            }`}
          >
            <Heart
              size={14}
              className={
                filtreAuteur === "favoris"
                  ? "fill-red-500 text-red-500"
                  : "text-[#737873]"
              }
            />
            Favoris ({countFavoris})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 w-full lg:w-auto">
          <select
            value={specialiteFilter}
            onChange={(e) => {
              setSpecialiteFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Toutes les spécialités</option>
            {referentiels.specialites.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>

          <select
            value={niveauFilter}
            onChange={(e) => {
              setNiveauFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Tous les niveaux</option>
            {referentiels.niveaux.map((niv) => (
              <option key={niv} value={niv}>
                {niv}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
          >
            <option value="">Tous les types</option>
            {referentiels.typesExamen.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {filtreAuteur !== "moi" && (
            <select
              value={termineFilter}
              onChange={(e) => {
                setTermineFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
            >
              <option value="">Tous les statuts</option>
              <option value="non_termine">Non terminés</option>
              <option value="termine">Terminés</option>
            </select>
          )}

          <div className="relative w-full sm:w-72">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
            />
            <input
              type="text"
              placeholder="Rechercher par titre..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-[#E6E1D5] bg-white py-2.5 pl-10 pr-4 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-medium text-[#0F3D3E] hover:bg-[#F0ECE1] transition"
            >
              <X size={16} />
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white p-12 text-center">
          <FileText size={40} className="mx-auto text-[#D4AF37] mb-4" />
          <p className="text-[#0F3D3E] font-medium">
            {hasActiveFilters
              ? "Aucun examen ne correspond à vos critères"
              : filtreAuteur === "favoris"
              ? "Aucun examen en favori"
              : filtreAuteur === "confreres"
              ? "Aucun examen publié par d'autres médecins"
              : "Aucun examen pour le moment"}
          </p>
          <p className="text-sm text-[#737873] mt-1">
            {hasActiveFilters
              ? "Essayez de modifier votre recherche ou vos filtres (spécialité, niveau, type)."
              : filtreAuteur === "favoris"
              ? "Cliquez sur le cœur d'un examen d'un confrère pour l'ajouter ici."
              : filtreAuteur === "confreres"
              ? "Les examens validés par l'administrateur apparaîtront ici."
              : "Commencez par créer votre premier examen."}
          </p>
          {!hasActiveFilters && filtreAuteur === "moi" && (
            <button
              type="button"
              onClick={() => navigate("/dashboard/medecin/examens/ajouter")}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:from-emerald-500 hover:to-teal-500 transition"
            >
              <Plus size={16} />
              Créer un examen
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            {paginatedExamens.map((examen) => {
              const aUneTentative =
                !examen.estProprietaire &&
                examen.maTentativeNumero !== null &&
                examen.maTentativeNumero !== undefined;
              const estEnAttenteCorrection =
                aUneTentative &&
                !examen.monCorrigee &&
                examen.monEnAttenteCorrection;

              return (
                <div
                  key={examen.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm hover:shadow-md transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      {examen.estProprietaire ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[#0F3D3E]/10 text-[#0F3D3E]">
                          <UserCheck size={12} />
                          Mon examen
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                          <Users size={12} />
                          {examen.auteurNom ? `Dr. ${examen.auteurNom}` : "Confrère"}
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        {renderStatutBadge(examen.statut)}

                        {!examen.estProprietaire && (
                          <button
                            type="button"
                            onClick={() => handleToggleFavori(examen.id)}
                            disabled={togglingId === examen.id}
                            title={
                              examen.isFavori
                                ? "Retirer des favoris"
                                : "Ajouter aux favoris"
                            }
                            className="rounded-full p-1.5 text-[#737873] hover:bg-red-50 hover:text-red-500 transition disabled:opacity-50"
                          >
                            <Heart
                              size={18}
                              className={
                                examen.isFavori
                                  ? "fill-red-500 text-red-500"
                                  : "text-[#737873]"
                              }
                            />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {examen.specialite && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF8F5] border border-[#E6E1D5] px-2 py-0.5 text-xs font-medium text-[#0F3D3E]">
                          <Stethoscope size={12} className="text-[#D4AF37]" />
                          {examen.specialite}
                        </span>
                      )}
                      {examen.niveau && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                          <Layers size={12} />
                          {examen.niveau}
                        </span>
                      )}
                      {examen.typeExamen && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
                          <ListChecks size={12} />
                          {examen.typeExamen}
                        </span>
                      )}
                    </div>

                    <h3 className="font-semibold text-[#0F3D3E] text-lg line-clamp-2">
                      {examen.titre}
                    </h3>

                    <div className="mt-4 space-y-2 text-sm text-[#737873]">
                      <div className="flex items-center gap-2">
                        <Clock size={14} />
                        {examen.duree} min
                      </div>
                      <div className="flex items-center gap-2">
                        <Award size={14} />
                        {examen.pointsTotaux} points (passage : {examen.pointsDePassage})
                      </div>
                      <div className="flex items-center gap-2">
                        <RotateCcw size={14} />
                        Tentatives max : {examen.tentativeMax ?? 1}
                      </div>
                      <div className="flex items-center gap-2">
                        <FileText size={14} />
                        {examen.questionsCount} question(s)
                      </div>
                      {examen.estProprietaire && (
                        <div className="flex items-center gap-2 text-[#0F3D3E] font-medium">
                          <Users size={14} className="text-emerald-600" />
                          <span>
                            {examen.inscritsCount ?? 0} inscrit{(examen.inscritsCount ?? 0) > 1 ? "s" : ""}
                          </span>
                        </div>
                      )}

                      {aUneTentative && (
                        <div
                          className={`rounded-xl border p-3 text-xs ${
                            estEnAttenteCorrection
                              ? "border-amber-200 bg-amber-50/70 text-amber-900"
                              : examen.monReussi
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                              : "border-red-200 bg-red-50/70 text-red-900"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Award size={14} />
                              {estEnAttenteCorrection
                                ? "En attente de correction par le confrère"
                                : `Ma note (tentative ${examen.maTentativeNumero}) : ${examen.maNote}/${examen.pointsTotaux}`}
                            </span>
                            {!estEnAttenteCorrection && examen.maNote !== null && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  examen.monReussi
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-red-100 text-red-800"
                                }`}
                              >
                                {examen.monReussi ? "Réussi" : "Échoué"}
                              </span>
                            )}
                          </div>
                          {examen.monCommentaire && (
                            <p className="mt-1.5 flex items-start gap-1.5 text-xs opacity-90">
                              <MessageSquare size={13} className="mt-0.5 shrink-0" />
                              <span>{examen.monCommentaire}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {(examen.noteMinimaleObtenue !== null ||
                        examen.meilleureNote !== null) && (
                        <div className="flex items-center gap-2 text-xs text-[#0F3D3E] bg-[#FAF8F5] rounded-lg px-2.5 py-1.5 border border-[#E6E1D5]/70">
                          <TrendingUp size={14} className="text-[#D4AF37]" />
                          <span>
                            Notes obtenues — Min :{" "}
                            <strong>
                              {examen.noteMinimaleObtenue ?? "-"}/{examen.pointsTotaux}
                            </strong>{" "}
                            | Max :{" "}
                            <strong>
                              {examen.meilleureNote ?? "-"}/{examen.pointsTotaux}
                            </strong>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E6E1D5]/60">
                    <p className="text-xs text-[#A0A0A0]">
                      Créé le {examen.dateCreation}
                    </p>

                    {examen.estProprietaire && (
                      <div className="mt-3 space-y-2">
                        <button
                          type="button"
                          onClick={() => openInscritsModal(examen)}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0F3D3E]/20 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#0F3D3E] hover:bg-[#0F3D3E] hover:text-white transition"
                        >
                          <Users size={14} />
                          Voir les inscrits ({examen.inscritsCount ?? 0})
                        </button>

                        <button
                          type="button"
                          onClick={() => setSoumissionsExamen(examen)}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#0F3D3E] hover:bg-[#D4AF37] transition"
                        >
                          <ClipboardCheck size={14} />
                          Voir les soumissions &amp; noter
                        </button>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(examen)}
                            disabled={deletingId === examen.id}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60 transition"
                          >
                            <Pencil size={14} />
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(examen)}
                            disabled={deletingId === examen.id}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 transition"
                          >
                            <Trash2 size={14} />
                            {deletingId === examen.id ? "..." : "Supprimer"}
                          </button>
                        </div>
                      </div>
                    )}

                    {!examen.estProprietaire && examen.statut === "publié" && (
                      <div className="mt-3 space-y-2">
                        {examen.inscrit ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/dashboard/medecin/examens/${examen.id}/passer`)
                              }
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:scale-[1.01] hover:from-emerald-500 hover:to-teal-500 hover:shadow-md"
                            >
                              <PlayCircle size={15} />
                              {aUneTentative ? "Voir mes résultats / Repasser" : "Commencer l'examen"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleTermine(examen.id)}
                              disabled={termineId === examen.id}
                              className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                                examen.isTermine
                                  ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                                  : "border-[#E6E1D5] bg-[#FAF8F5] text-[#0F3D3E] hover:bg-[#F0ECE1]"
                              }`}
                            >
                              <CheckCheck size={14} />
                              {examen.isTermine
                                ? "Terminé (annuler)"
                                : "Marquer comme terminé"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleInscrire(examen.id)}
                            disabled={inscrivantId === examen.id}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-4 py-2.5 text-xs font-bold text-[#0F3D3E] shadow-md shadow-amber-500/30 transition-all duration-200 hover:scale-[1.01] hover:from-amber-300 hover:to-yellow-400 hover:shadow-lg hover:shadow-amber-500/40 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {inscrivantId === examen.id ? (
                              <>
                                <Loader2 size={15} className="animate-spin" />
                                Inscription...
                              </>
                            ) : (
                              <>
                                <UserPlus size={15} />
                                S'inscrire à l'examen
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E1D5] pt-6">
              <p className="text-sm text-[#737873]">
                Page{" "}
                <span className="font-semibold text-[#0F3D3E]">
                  {safeCurrentPage}
                </span>{" "}
                sur{" "}
                <span className="font-semibold text-[#0F3D3E]">
                  {totalPages}
                </span>{" "}
                ({filtered.length} examen{filtered.length > 1 ? "s" : ""})
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((p) =>
                      Math.max(1, Math.min(p, totalPages) - 1)
                    )
                  }
                  disabled={safeCurrentPage === 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} /> Précédent
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                    (page) => (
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
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={safeCurrentPage === totalPages}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:border-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Suivant <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {inscritsModalExamen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeInscritsModal}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-[#E6E1D5] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <Users size={13} />
                    {inscritsList.length} inscrit{inscritsList.length > 1 ? "s" : ""}
                  </span>
                </div>
                <h2 className="mt-2 font-serif text-xl font-semibold text-[#0F3D3E]">
                  Liste des inscrits
                </h2>
                <p className="mt-0.5 text-xs text-[#737873] line-clamp-1">
                  Examen : <span className="font-medium text-[#0F3D3E]">{inscritsModalExamen.titre}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={closeInscritsModal}
                className="rounded-full p-1.5 text-[#737873] hover:bg-[#FAF8F5]"
              >
                <X size={18} />
              </button>
            </div>

            {!loadingInscrits && !inscritsError && inscritsList.length > 0 && (
              <div className="relative mb-4">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <input
                  type="text"
                  placeholder="Rechercher un inscrit par nom, email ou rôle..."
                  value={searchInscrit}
                  onChange={(e) => setSearchInscrit(e.target.value)}
                  className="w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2 pl-9 pr-4 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto pr-1">
              {loadingInscrits ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 size={32} className="animate-spin text-[#0F3D3E]" />
                  <p className="mt-3 text-sm text-[#737873]">
                    Chargement des inscrits...
                  </p>
                </div>
              ) : inscritsError ? (
                <div className="rounded-xl bg-red-50 p-4 text-center text-sm text-red-700">
                  {inscritsError}
                </div>
              ) : inscritsList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E6E1D5] bg-[#FAF8F5] py-12 text-center">
                  <Users size={36} className="mx-auto mb-3 text-[#D4AF37]" />
                  <p className="font-medium text-[#0F3D3E]">
                    Aucun inscrit pour le moment
                  </p>
                  <p className="mt-1 text-xs text-[#737873]">
                    Les étudiants et confrères inscrits à cet examen apparaîtront ici.
                  </p>
                </div>
              ) : filteredInscrits.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#737873]">
                  Aucun inscrit ne correspond à votre recherche.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredInscrits.map((inscrit) => (
                    <div
                      key={inscrit.inscriptionId}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5]/60 p-4 hover:bg-white transition"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-sm font-semibold text-[#D4AF37]">
                          {inscrit.nomComplet?.charAt(0)?.toUpperCase() || "U"}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-sm text-[#0F3D3E]">
                              {inscrit.typeParticipant === "Médecin"
                                ? `Dr. ${inscrit.nomComplet}`
                                : inscrit.nomComplet}
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                inscrit.typeParticipant === "Médecin"
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-purple-50 text-purple-700"
                              }`}
                            >
                              {inscrit.typeParticipant}
                            </span>
                          </div>

                          {inscrit.email && (
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737873]">
                              <Mail size={12} />
                              {inscrit.email}
                            </p>
                          )}

                          {inscrit.dateInscription && (
                            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#A0A0A0]">
                              <Calendar size={11} />
                              Inscrit le {inscrit.dateInscription}
                              {inscrit.dateSoumission && ` • Soumis le ${inscrit.dateSoumission}`}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="self-start sm:self-center">
                        {inscrit.statut === "corrigé" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            <CheckCheck size={13} />
                            Noté / Corrigé
                          </span>
                        ) : inscrit.statut === "soumis" || inscrit.isTermine ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                            <CheckCheck size={13} />
                            Soumis / Terminé
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                            Inscrit
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end border-t border-[#E6E1D5] pt-4">
              <button
                type="button"
                onClick={closeInscritsModal}
                className="rounded-xl bg-[#0F3D3E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3D3E]/90 transition"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {soumissionsExamen && (
        <SoumissionsExamen
          examen={soumissionsExamen}
          token={token}
          onClose={() => setSoumissionsExamen(null)}
        />
      )}

      {editingExamen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeEdit}
        >
          <form
            onSubmit={handleSave}
            onClick={(ev) => ev.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">
                  Modifier l'examen
                </h2>
                {editingExamen.statut === "publié" && (
                  <p className="mt-1 text-xs text-[#737873]">
                    L'examen reste publié ; l'administrateur sera informé de la modification.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeEdit}
                className="rounded-full p-1.5 text-[#737873] hover:bg-[#FAF8F5]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Titre *</label>
                <input
                  type="text"
                  value={form.titre}
                  onChange={(e) => updateField("titre", e.target.value)}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Spécialité</label>
                <select
                  value={form.specialite}
                  onChange={(e) => updateField("specialite", e.target.value)}
                  className={inputClass}
                >
                  {referentiels.specialites.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Niveau</label>
                <select
                  value={form.niveau}
                  onChange={(e) => updateField("niveau", e.target.value)}
                  className={inputClass}
                >
                  {referentiels.niveaux.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Type d'examen</label>
                <select
                  value={form.typeExamen}
                  onChange={(e) => updateField("typeExamen", e.target.value)}
                  className={inputClass}
                >
                  {referentiels.typesExamen.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Instructions</label>
                <textarea
                  rows={3}
                  value={form.instructions}
                  onChange={(e) => updateField("instructions", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Durée (min)</label>
                <input
                  type="number"
                  min="1"
                  value={form.duree}
                  onChange={(e) => updateField("duree", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Tentatives max</label>
                <input
                  type="number"
                  min="1"
                  value={form.tentativeMax}
                  onChange={(e) => updateField("tentativeMax", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Points totaux</label>
                <input
                  type="number"
                  min="1"
                  value={form.pointsTotaux}
                  onChange={(e) => updateField("pointsTotaux", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Points de passage</label>
                <input
                  type="number"
                  min="0"
                  value={form.pointsDePassage}
                  onChange={(e) => updateField("pointsDePassage", e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {formError && (
              <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeEdit}
                disabled={saving}
                className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#0F3D3E] hover:bg-[#F0ECE1] disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Save size={16} />
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}