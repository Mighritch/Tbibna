import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Clock, Award, FileText, Search, UserCheck, Users, Heart, ChevronLeft, ChevronRight, Stethoscope, Layers, ListChecks, RotateCcw, TrendingUp, Pencil, Trash2, X, Save, CheckCheck, UserPlus, Loader2, PlayCircle, Mail, Calendar, ClipboardCheck, MessageSquare, BarChart3, CheckCircle2, XCircle, Send, BookCheck, ArrowUpDown } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import SoumissionsExamen from "../medecin/SoumssionsExamen";
import { SPECIALITES_EXAMEN, NIVEAUX_EXAMEN, TYPES_EXAMEN } from "../../../constants/examenConstants";

const ITEMS_PER_PAGE = 4;

const TRI_OPTIONS = [
  ["", "Tri par défaut"],
  ["meilleure_desc", "Meilleure note : décroissante"],
  ["meilleure_asc", "Meilleure note : croissante"],
  ["minimale_desc", "Note minimale : décroissante"],
  ["minimale_asc", "Note minimale : croissante"],
];

const compareNotes = (a, b, field, ordre) => {
  const va = a[field] ?? null;
  const vb = b[field] ?? null;
  if (va === null && vb === null) return 0;
  if (va === null) return 1;
  if (vb === null) return -1;
  return ordre === "asc" ? va - vb : vb - va;
};

const FOCUS = "focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20";
const inputClass = `w-full rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] ${FOCUS}`;
const selectClass = `rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] ${FOCUS}`;
const searchClass = "w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2 pl-9 pr-4 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:bg-white focus:outline-none";
const gradientBtn = "inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-500 hover:to-teal-500";
const lightBtn = "rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] font-medium text-[#0F3D3E] hover:bg-[#F0ECE1] disabled:opacity-60";

const NOTES0 = { examen: null, data: null, loading: false, error: "", search: "", statut: "tous" };
const INSCRITS0 = { examen: null, list: [], loading: false, error: "", search: "" };
const CORRECTION0 = { examen: null, loading: false, saving: false, error: "", success: "", correctionGlobale: "", questions: [] };

const Pill = ({ cls, children }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{children}</span>
);

const Chip = ({ cls, icon: Icon, iconCls, children }) => (
  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${cls}`}>
    <Icon size={12} className={iconCls} /> {children}
  </span>
);

const Info = ({ icon: Icon, cls = "", children }) => (
  <div className={`flex items-center gap-2 ${cls}`}><Icon size={14} className={cls ? "text-emerald-600" : ""} /> {children}</div>
);

const Loading = ({ text, py = "py-12" }) => (
  <div className={`flex flex-col items-center justify-center ${py}`}>
    <Loader2 size={32} className="animate-spin text-[#0F3D3E]" />
    <p className="mt-3 text-sm text-[#737873]">{text}</p>
  </div>
);

const Empty = ({ icon: Icon, title, text }) => (
  <div className="rounded-xl border border-dashed border-[#E6E1D5] bg-[#FAF8F5] py-12 text-center">
    <Icon size={36} className="mx-auto mb-3 text-[#D4AF37]" />
    <p className="font-medium text-[#0F3D3E]">{title}</p>
    <p className="mt-1 text-xs text-[#737873]">{text}</p>
  </div>
);

const Modal = ({ onClose, onSubmit, cls, children }) => {
  const Tag = onSubmit ? "form" : "div";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <Tag onSubmit={onSubmit} onClick={(ev) => ev.stopPropagation()} className={`w-full rounded-2xl bg-white p-6 shadow-xl ${cls}`}>{children}</Tag>
    </div>
  );
};

const CloseButton = ({ onClick, className = "" }) => (
  <button type="button" onClick={onClick} className={`rounded-full p-1.5 text-[#737873] hover:bg-[#FAF8F5] ${className}`}><X size={18} /></button>
);

const ModalHeader = ({ badge, badgeCls, icon: Icon, title, children, onClose }) => (
  <div className="mb-4 flex items-start justify-between gap-4 border-b border-[#E6E1D5] pb-4">
    <div>
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeCls}`}><Icon size={13} /> {badge}</span>
      <h2 className="mt-2 font-serif text-xl font-semibold text-[#0F3D3E]">{title}</h2>
      {children}
    </div>
    <CloseButton onClick={onClose} />
  </div>
);

const ExamSub = ({ titre, extra }) => (
  <p className="mt-0.5 text-xs text-[#737873] line-clamp-1">
    Examen : <span className="font-medium text-[#0F3D3E]">{titre}</span>{extra}
  </p>
);

const ModalFooter = ({ onClose }) => (
  <div className="mt-4 flex justify-end border-t border-[#E6E1D5] pt-4">
    <button type="button" onClick={onClose} className="rounded-xl bg-[#0F3D3E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3D3E]/90 transition">Fermer</button>
  </div>
);

const SearchBox = ({ value, onChange, placeholder }) => (
  <div className="relative flex-1">
    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]" />
    <input type="text" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className={searchClass} />
  </div>
);

const Person = ({ item, children }) => (
  <div className="flex items-start gap-3">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-sm font-semibold text-[#D4AF37]">
      {item.nomComplet?.charAt(0)?.toUpperCase() || "U"}
    </div>
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-sm text-[#0F3D3E]">{item.typeParticipant === "Médecin" ? `Dr. ${item.nomComplet}` : item.nomComplet}</p>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${item.typeParticipant === "Médecin" ? "bg-blue-50 text-blue-700" : "bg-purple-50 text-purple-700"}`}>{item.typeParticipant}</span>
      </div>
      {item.email && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737873]"><Mail size={12} /> {item.email}</p>}
      {children}
    </div>
  </div>
);

const Stat = ({ label, value, cls = "border-[#E6E1D5] bg-[#FAF8F5]", labelCls = "text-[#737873]", valueCls = "text-[#0F3D3E]" }) => (
  <div className={`rounded-xl border p-3 ${cls}`}>
    <p className={`text-[11px] font-medium ${labelCls}`}>{label}</p>
    <p className={`mt-1 text-lg font-bold ${valueCls}`}>{value}</p>
  </div>
);

const STATUT_STYLES = {
  publié: ["bg-green-100 text-green-700", "Publié"],
  archivé: ["bg-red-100 text-red-700", "Refusé / Archivé"],
};

const StatutBadge = ({ statut }) => {
  const [cls, label] = STATUT_STYLES[statut] || ["bg-amber-100 text-amber-700", "En attente"];
  return <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cls}`}>{label}</span>;
};

export default function MesExamens() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [examens, setExamens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: "", specialite: "", niveau: "", type: "", termine: "", auteur: "moi" });
  const [busy, setBusy] = useState({ favori: null, termine: null, inscrire: null, delete: null });
  const [currentPage, setCurrentPage] = useState(1);
  const [tri, setTri] = useState("");
  const [editingExamen, setEditingExamen] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [inscritsModal, setInscritsModal] = useState(INSCRITS0);
  const [notesModal, setNotesModal] = useState(NOTES0);
  const [correctionModal, setCorrectionModal] = useState(CORRECTION0);
  const [sendingCorrectionUserId, setSendingCorrectionUserId] = useState(null);
  const [soumissionsExamen, setSoumissionsExamen] = useState(null);
  const [referentiels, setReferentiels] = useState({ specialites: SPECIALITES_EXAMEN, niveaux: NIVEAUX_EXAMEN, typesExamen: TYPES_EXAMEN });

  const call = async (url, { method = "GET", body } = {}) => {
    const res = await fetch(url, {
      method,
      headers: { ...(body && { "Content-Type": "application/json" }), Authorization: `Bearer ${token}` },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  };

  const patchExamen = (id, patch) => setExamens((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  useEffect(() => {
    fetch("/api/examens/referentiels")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setReferentiels({
            specialites: data.specialites?.length ? data.specialites : SPECIALITES_EXAMEN,
            niveaux: data.niveaux?.length ? data.niveaux : NIVEAUX_EXAMEN,
            typesExamen: data.typesExamen?.length ? data.typesExamen : TYPES_EXAMEN,
          });
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    fetch("/api/examens", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then(setExamens)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [token]);

  const openInscritsModal = async (examen) => {
    setInscritsModal({ ...INSCRITS0, examen, loading: true });
    try {
      const { ok, data } = await call(`/api/examens/${examen.id}/inscrits`);
      if (ok) {
        const list = Array.isArray(data.inscrits) ? data.inscrits : [];
        setInscritsModal((prev) => ({ ...prev, list, loading: false }));
        patchExamen(examen.id, { inscritsCount: data.total ?? list.length });
      } else {
        setInscritsModal((prev) => ({ ...prev, loading: false, error: data.error || "Impossible de charger la liste des inscrits." }));
      }
    } catch (err) {
      console.error(err);
      setInscritsModal((prev) => ({ ...prev, loading: false, error: "Erreur réseau lors du chargement des inscrits." }));
    }
  };

  const openNotesModal = async (examen) => {
    setNotesModal({ ...NOTES0, examen, loading: true });
    try {
      const { ok, data } = await call(`/api/examens/${examen.id}/notes`);
      if (ok) {
        setNotesModal((prev) => ({ ...prev, data, loading: false }));
        setExamens((prev) =>
          prev.map((ex) =>
            ex.id === examen.id
              ? { ...ex, noteMinimaleObtenue: data.noteMin ?? ex.noteMinimaleObtenue, meilleureNote: data.noteMax ?? ex.meilleureNote, correctionPrete: Boolean(data.correctionPrete ?? ex.correctionPrete) }
              : ex
          )
        );
      } else {
        setNotesModal((prev) => ({ ...prev, loading: false, error: data.error || "Impossible de charger la liste des notes." }));
      }
    } catch (err) {
      console.error(err);
      setNotesModal((prev) => ({ ...prev, loading: false, error: "Erreur réseau lors du chargement des notes." }));
    }
  };

  const openCorrectionModal = async (examen) => {
    setCorrectionModal({ ...CORRECTION0, examen, loading: true });
    try {
      const { ok, data } = await call(`/api/examens/${examen.id}/correction-modele`);
      if (ok) {
        setCorrectionModal({ ...CORRECTION0, examen, correctionGlobale: data.correctionGlobale || "", questions: Array.isArray(data.questions) ? data.questions : [] });
      } else {
        setCorrectionModal((prev) => ({ ...prev, loading: false, error: data.error || "Impossible de charger le modèle de correction." }));
      }
    } catch (err) {
      console.error(err);
      setCorrectionModal((prev) => ({ ...prev, loading: false, error: "Erreur réseau lors du chargement de la correction." }));
    }
  };

  const closeCorrectionModal = () => {
    if (!correctionModal.saving) setCorrectionModal(CORRECTION0);
  };

  const updateCorrectionQuestion = (key, patch) =>
    setCorrectionModal((prev) => ({ ...prev, success: "", questions: prev.questions.map((q) => (q.key === key ? { ...q, ...patch } : q)) }));

  const toggleCorrectionChoice = (question, idx) => {
    const current = Array.isArray(question.reponseAttendue) ? question.reponseAttendue : [];
    const next = question.multiple ? (current.includes(idx) ? current.filter((i) => i !== idx) : [...current, idx]) : [idx];
    updateCorrectionQuestion(question.key, { reponseAttendue: next });
  };

  const handleSaveCorrectionModele = async (e) => {
    e.preventDefault();
    if (!correctionModal.examen || correctionModal.saving) return;
    const examenId = correctionModal.examen.id;
    setCorrectionModal((prev) => ({ ...prev, saving: true, error: "", success: "" }));
    try {
      const { ok, data } = await call(`/api/examens/${examenId}/correction-modele`, {
        method: "PUT",
        body: {
          correctionGlobale: correctionModal.correctionGlobale,
          questions: correctionModal.questions.map((q) => ({ key: q.key, reponseAttendue: q.reponseAttendue, explication: q.explication })),
        },
      });
      if (ok) {
        const prete = Boolean(data.correctionPrete);
        setCorrectionModal((prev) => ({ ...prev, saving: false, success: data.message || "Correction enregistrée avec succès." }));
        patchExamen(examenId, { correctionPrete: prete });
        setNotesModal((prev) => (prev.data && prev.examen?.id === examenId ? { ...prev, data: { ...prev.data, correctionPrete: prete } } : prev));
      } else {
        setCorrectionModal((prev) => ({ ...prev, saving: false, error: data.error || "Impossible d'enregistrer la correction." }));
      }
    } catch (err) {
      console.error(err);
      setCorrectionModal((prev) => ({ ...prev, saving: false, error: "Erreur réseau lors de l'enregistrement de la correction." }));
    }
  };

  const handleEnvoyerCorrection = async (examenId, userId) => {
    if (!examenId || !userId || sendingCorrectionUserId) return;
    setSendingCorrectionUserId(userId);
    try {
      const { ok, data } = await call(`/api/examens/${examenId}/participants/${userId}/envoyer-correction`, { method: "POST" });
      if (ok) {
        setNotesModal((prev) =>
          prev.data ? { ...prev, data: { ...prev.data, notes: prev.data.notes.map((n) => (n.userId === userId ? { ...n, correctionEnvoyee: true } : n)) } } : prev
        );
      } else {
        window.alert(data.error || "Impossible d'envoyer la correction.");
      }
    } catch (err) {
      console.error(err);
      window.alert("Erreur réseau lors de l'envoi de la correction.");
    } finally {
      setSendingCorrectionUserId(null);
    }
  };

  const filteredNotes = useMemo(() => {
    const list = notesModal.data?.notes ?? [];
    const q = notesModal.search.trim().toLowerCase();
    return list.filter((item) => {
      if (notesModal.statut === "reussi" && !item.reussi) return false;
      if (notesModal.statut === "echoue" && (item.reussi || item.meilleureNote === null)) return false;
      if (notesModal.statut === "en_attente" && !item.enAttenteCorrection) return false;
      if (notesModal.statut === "non_passe" && item.tentativesCount > 0) return false;
      if (!q) return true;
      return [item.nomComplet, item.email, item.typeParticipant].some((v) => v?.toLowerCase().includes(q));
    });
  }, [notesModal.data, notesModal.search, notesModal.statut]);

  const filteredInscrits = useMemo(() => {
    const q = inscritsModal.search.trim().toLowerCase();
    if (!q) return inscritsModal.list;
    return inscritsModal.list.filter((item) => [item.nomComplet, item.email, item.typeParticipant].some((v) => v?.toLowerCase().includes(q)));
  }, [inscritsModal.list, inscritsModal.search]);

  const toggleBooleanFlag = async (examenId, busyKey, field, endpoint, errorMsg) => {
    if (busy[busyKey]) return;
    setBusy((prev) => ({ ...prev, [busyKey]: examenId }));
    const previous = examens.find((ex) => ex.id === examenId)?.[field] ?? false;
    patchExamen(examenId, { [field]: !previous });
    try {
      const { ok, data } = await call(`/api/examens/${examenId}/${endpoint}`, { method: "POST" });
      if (ok) {
        patchExamen(examenId, { [field]: Boolean(data[field]) });
      } else {
        patchExamen(examenId, { [field]: previous });
        if (errorMsg) window.alert(data.error || errorMsg);
      }
    } catch (err) {
      console.error(err);
      patchExamen(examenId, { [field]: previous });
    } finally {
      setBusy((prev) => ({ ...prev, [busyKey]: null }));
    }
  };

  const handleInscrire = async (examenId) => {
    if (busy.inscrire) return;
    setBusy((prev) => ({ ...prev, inscrire: examenId }));
    try {
      const { ok, data } = await call(`/api/examens/${examenId}/inscrire`, { method: "POST" });
      if (ok) patchExamen(examenId, { inscrit: true });
      else window.alert(data.error || "Impossible de s'inscrire à cet examen.");
    } catch (err) {
      console.error(err);
      window.alert("Erreur réseau lors de l'inscription.");
    } finally {
      setBusy((prev) => ({ ...prev, inscrire: null }));
    }
  };

  const handleDelete = async (examen) => {
    if (busy.delete) return;
    const message = examen.statut === "publié"
      ? `Cet examen est publié. Le supprimer retirera aussi les inscriptions des étudiants.\n\nVoulez-vous vraiment supprimer « ${examen.titre} » ?`
      : `Voulez-vous vraiment supprimer « ${examen.titre} » ?`;
    if (!window.confirm(message)) return;
    setBusy((prev) => ({ ...prev, delete: examen.id }));
    try {
      const { ok, data } = await call(`/api/examens/${examen.id}`, { method: "DELETE" });
      if (ok) setExamens((prev) => prev.filter((ex) => ex.id !== examen.id));
      else window.alert(data.error || "Impossible de supprimer cet examen.");
    } catch (err) {
      console.error(err);
      window.alert("Erreur réseau lors de la suppression.");
    } finally {
      setBusy((prev) => ({ ...prev, delete: null }));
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
    if (!saving) {
      setEditingExamen(null);
      setFormError("");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingExamen || saving) return;
    if (!form.titre.trim()) return setFormError("Le titre est obligatoire.");
    if (Number(form.pointsDePassage) > Number(form.pointsTotaux)) return setFormError("Les points de passage ne peuvent pas dépasser les points totaux.");
    setSaving(true);
    setFormError("");
    try {
      const { ok, data } = await call(`/api/examens/${editingExamen.id}`, {
        method: "PUT",
        body: {
          titre: form.titre.trim(),
          specialite: form.specialite,
          niveau: form.niveau,
          typeExamen: form.typeExamen,
          instructions: form.instructions,
          duree: Number(form.duree),
          pointsTotaux: Number(form.pointsTotaux),
          pointsDePassage: Number(form.pointsDePassage),
          tentativeMax: Number(form.tentativeMax),
        },
      });
      if (ok) {
        patchExamen(editingExamen.id, data.examen);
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

  const setFormField = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));
  const effectiveTermine = filters.auteur === "moi" ? "" : filters.termine;
  const counts = {
    moi: examens.filter((ex) => ex.estProprietaire).length,
    confreres: examens.filter((ex) => !ex.estProprietaire).length,
    favoris: examens.filter((ex) => !ex.estProprietaire && ex.isFavori).length,
  };

  const filtered = useMemo(() => {
    const q = filters.search.toLowerCase();
    const result = examens.filter((ex) => {
      if (!ex.titre?.toLowerCase().includes(q)) return false;
      if (filters.specialite && ex.specialite !== filters.specialite) return false;
      if (filters.niveau && ex.niveau !== filters.niveau) return false;
      if (filters.type && ex.typeExamen !== filters.type) return false;
      if (effectiveTermine === "termine" && !ex.isTermine) return false;
      if (effectiveTermine === "non_termine" && ex.isTermine) return false;
      if (filters.auteur === "moi") return ex.estProprietaire;
      if (filters.auteur === "favoris") return !ex.estProprietaire && ex.isFavori;
      return !ex.estProprietaire;
    });
    if (!tri || filters.auteur !== "moi") return result;
    const [critere, ordre] = tri.split("_");
    const field = critere === "meilleure" ? "meilleureNote" : "noteMinimaleObtenue";
    return [...result].sort((a, b) => compareNotes(a, b, field, ordre));
  }, [examens, filters, effectiveTermine, tri]);

  const hasActiveFilters = Boolean(filters.search || filters.specialite || filters.niveau || filters.type || effectiveTermine || (filters.auteur === "moi" && tri));
  const resetFilters = () => {
    setFilters((prev) => ({ ...prev, search: "", specialite: "", niveau: "", type: "", termine: "" }));
    setTri("");
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedExamens = useMemo(
    () => filtered.slice((safeCurrentPage - 1) * ITEMS_PER_PAGE, safeCurrentPage * ITEMS_PER_PAGE),
    [filtered, safeCurrentPage]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-[#737873]">Chargement des examens...</p>
      </div>
    );
  }

  const emptyMessages = hasActiveFilters
    ? ["Aucun examen ne correspond à vos critères", "Essayez de modifier votre recherche ou vos filtres (spécialité, niveau, type)."]
    : {
        favoris: ["Aucun examen en favori", "Cliquez sur le cœur d'un examen d'un confrère pour l'ajouter ici."],
        confreres: ["Aucun examen publié par d'autres médecins", "Les examens validés par l'administrateur apparaîtront ici."],
        moi: ["Aucun examen pour le moment", "Commencez par créer votre premier examen."],
      }[filters.auteur];

  const goAdd = () => navigate("/dashboard/medecin/examens/ajouter");
  const notesData = notesModal.data;
  const nbTentativesMax = notesData?.tentativeMax ?? notesModal.examen?.tentativeMax ?? 1;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">Examens</h1>
          <p className="mt-1 text-sm text-[#737873]">Gérez vos examens, suivez les inscrits et consultez ceux validés des autres médecins</p>
        </div>
        <button type="button" onClick={goAdd} className={`${gradientBtn} px-5 py-3 text-sm font-semibold shadow-md shadow-emerald-600/25 transition hover:scale-[1.01]`}>
          <Plus size={18} /> Ajouter un examen
        </button>
      </div>

      <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="inline-flex flex-wrap rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-1 w-fit">
          {[["moi", `Mes examens (${counts.moi})`], ["confreres", `Confrères (${counts.confreres})`], ["favoris", `Favoris (${counts.favoris})`, true]].map(([key, label, withHeart]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter("auteur", key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition ${filters.auteur === key ? "bg-white text-[#0F3D3E] shadow-sm" : "text-[#737873] hover:text-[#0F3D3E]"}`}
            >
              {withHeart && <Heart size={14} className={filters.auteur === "favoris" ? "fill-red-500 text-red-500" : "text-[#737873]"} />}
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 w-full lg:w-auto">
          {[
            ["specialite", "Toutes les spécialités", referentiels.specialites],
            ["niveau", "Tous les niveaux", referentiels.niveaux],
            ["type", "Tous les types", referentiels.typesExamen],
          ].map(([key, placeholder, options]) => (
            <select key={key} value={filters[key]} onChange={(e) => setFilter(key, e.target.value)} className={selectClass}>
              <option value="">{placeholder}</option>
              {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          ))}

          {filters.auteur === "moi" && (
            <div className="relative">
              <ArrowUpDown size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]" />
              <select
                value={tri}
                onChange={(e) => {
                  setTri(e.target.value);
                  setCurrentPage(1);
                }}
                className={`w-full rounded-xl border border-[#E6E1D5] bg-white py-2.5 pl-9 pr-3.5 text-sm text-[#0F3D3E] ${FOCUS}`}
              >
                {TRI_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          )}

          {filters.auteur !== "moi" && (
            <select value={filters.termine} onChange={(e) => setFilter("termine", e.target.value)} className={selectClass}>
              <option value="">Tous les statuts</option>
              <option value="non_termine">Non terminés</option>
              <option value="termine">Terminés</option>
            </select>
          )}

          <div className="relative w-full sm:w-72">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]" />
            <input
              type="text"
              placeholder="Rechercher par titre..."
              value={filters.search}
              onChange={(e) => setFilter("search", e.target.value)}
              className={`w-full rounded-xl border border-[#E6E1D5] bg-white py-2.5 pl-10 pr-4 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] ${FOCUS}`}
            />
          </div>

          {hasActiveFilters && (
            <button type="button" onClick={resetFilters} className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm transition ${lightBtn}`}>
              <X size={16} /> Réinitialiser
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white p-12 text-center">
          <FileText size={40} className="mx-auto text-[#D4AF37] mb-4" />
          <p className="text-[#0F3D3E] font-medium">{emptyMessages[0]}</p>
          <p className="text-sm text-[#737873] mt-1">{emptyMessages[1]}</p>
          {!hasActiveFilters && filters.auteur === "moi" && (
            <button type="button" onClick={goAdd} className={`${gradientBtn} mt-6 px-5 py-2.5 text-sm font-semibold shadow-md transition`}>
              <Plus size={16} /> Créer un examen
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            {paginatedExamens.map((examen) => {
              const aUneTentative = !examen.estProprietaire && examen.maTentativeNumero != null;
              const estEnAttenteCorrection = aUneTentative && !examen.monCorrigee && examen.monEnAttenteCorrection;
              const tentativeMax = examen.tentativeMax ?? 1;
              const tentativesRestantes = examen.mesTentativesRestantes ?? tentativeMax;
              const maxTentativesAtteint = Boolean(examen.monMaxTentativesAtteint);
              const pluriel = tentativesRestantes > 1 ? "s" : "";
              const inscritsCount = examen.inscritsCount ?? 0;
              const resultCls = estEnAttenteCorrection
                ? "border-amber-200 bg-amber-50/70 text-amber-900"
                : examen.monReussi
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                : "border-red-200 bg-red-50/70 text-red-900";
              const actionBtn = "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition";

              return (
                <div key={examen.id} className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm hover:shadow-md transition">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      {examen.estProprietaire ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[#0F3D3E]/10 text-[#0F3D3E]"><UserCheck size={12} /> Mon examen</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 text-blue-700"><Users size={12} /> {examen.auteurNom ? `Dr. ${examen.auteurNom}` : "Confrère"}</span>
                      )}
                      <div className="flex items-center gap-2">
                        <StatutBadge statut={examen.statut} />
                        {!examen.estProprietaire && (
                          <button
                            type="button"
                            onClick={() => toggleBooleanFlag(examen.id, "favori", "isFavori", "favori")}
                            disabled={busy.favori === examen.id}
                            title={examen.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
                            className="rounded-full p-1.5 text-[#737873] hover:bg-red-50 hover:text-red-500 transition disabled:opacity-50"
                          >
                            <Heart size={18} className={examen.isFavori ? "fill-red-500 text-red-500" : "text-[#737873]"} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {examen.specialite && <Chip cls="bg-[#FAF8F5] border border-[#E6E1D5] text-[#0F3D3E]" icon={Stethoscope} iconCls="text-[#D4AF37]">{examen.specialite}</Chip>}
                      {examen.niveau && <Chip cls="bg-purple-50 text-purple-700" icon={Layers}>{examen.niveau}</Chip>}
                      {examen.typeExamen && <Chip cls="bg-teal-50 text-teal-700" icon={ListChecks}>{examen.typeExamen}</Chip>}
                    </div>

                    <h3 className="font-semibold text-[#0F3D3E] text-lg line-clamp-2">{examen.titre}</h3>

                    <div className="mt-4 space-y-2 text-sm text-[#737873]">
                      <Info icon={Clock}>{examen.duree} min</Info>
                      <Info icon={Award}>{examen.pointsTotaux} points (passage : {examen.pointsDePassage})</Info>
                      <Info icon={RotateCcw}>
                        {aUneTentative
                          ? maxTentativesAtteint
                            ? `Tentatives max atteintes (${tentativeMax}/${tentativeMax})`
                            : `${tentativesRestantes}/${tentativeMax} tentative(s) restante(s)`
                          : `Tentatives max : ${tentativeMax}`}
                      </Info>
                      <Info icon={FileText}>{examen.questionsCount} question(s)</Info>
                      {examen.estProprietaire && (
                        <Info icon={Users} cls="text-[#0F3D3E] font-medium"><span>{inscritsCount} inscrit{inscritsCount > 1 ? "s" : ""}</span></Info>
                      )}

                      {aUneTentative && (
                        <div className={`rounded-xl border p-3 text-xs ${resultCls}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Award size={14} />
                              {estEnAttenteCorrection ? "En attente de correction par le confrère" : `Ma note (tentative ${examen.maTentativeNumero}) : ${examen.maNote}/${examen.pointsTotaux}`}
                            </span>
                            {!estEnAttenteCorrection && examen.maNote !== null && (
                              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${examen.monReussi ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                                {examen.monReussi ? "Réussi" : "Échoué"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-[11px] font-medium opacity-90">
                            {maxTentativesAtteint
                              ? `Nombre maximal de tentatives atteint (${examen.mesTentativesUtilisees ?? examen.maTentativeNumero}/${tentativeMax}).`
                              : `Il vous reste ${tentativesRestantes} tentative${pluriel} sur ${tentativeMax}.`}
                          </p>
                          {maxTentativesAtteint && (
                            <p className="mt-1 text-[11px] font-semibold">
                              {examen.maCorrectionEnvoyee ? "Correction envoyée par le confrère." : "Correction en attente d'envoi par le confrère."}
                            </p>
                          )}
                          {examen.monCommentaire && (
                            <p className="mt-1.5 flex items-start gap-1.5 text-xs opacity-90">
                              <MessageSquare size={13} className="mt-0.5 shrink-0" />
                              <span>{examen.monCommentaire}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {(examen.noteMinimaleObtenue !== null || examen.meilleureNote !== null) && (
                        <div className="flex items-center gap-2 text-xs text-[#0F3D3E] bg-[#FAF8F5] rounded-lg px-2.5 py-1.5 border border-[#E6E1D5]/70">
                          <TrendingUp size={14} className="text-[#D4AF37]" />
                          <span>
                            Notes obtenues — Min : <strong>{examen.noteMinimaleObtenue ?? "-"}/{examen.pointsTotaux}</strong> | Max : <strong>{examen.meilleureNote ?? "-"}/{examen.pointsTotaux}</strong>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E6E1D5]/60">
                    <p className="text-xs text-[#A0A0A0]">Créé le {examen.dateCreation}</p>

                    {examen.estProprietaire && (
                      <div className="mt-3 space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" onClick={() => openInscritsModal(examen)} className={`${actionBtn} border border-[#0F3D3E]/20 bg-[#FAF8F5] text-[#0F3D3E] hover:bg-[#0F3D3E] hover:text-white`}>
                            <Users size={14} /> Inscrits ({inscritsCount})
                          </button>
                          <button type="button" onClick={() => openNotesModal(examen)} className={`${actionBtn} border border-emerald-600/25 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-600 hover:text-white`}>
                            <BarChart3 size={14} /> Voir les notes
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => openCorrectionModal(examen)}
                            className={`${actionBtn} border ${examen.correctionPrete ? "border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-600 hover:text-white" : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-600 hover:text-white"}`}
                          >
                            <BookCheck size={14} /> {examen.correctionPrete ? "Correction prête" : "Préparer correction"}
                          </button>
                          <button type="button" onClick={() => setSoumissionsExamen(examen)} className={`${actionBtn} border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#0F3D3E] hover:bg-[#D4AF37]`}>
                            <ClipboardCheck size={14} /> Soumissions &amp; noter
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => openEdit(examen)} disabled={busy.delete === examen.id} className={`${actionBtn} flex-1 border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 disabled:opacity-60`}>
                            <Pencil size={14} /> Modifier
                          </button>
                          <button type="button" onClick={() => handleDelete(examen)} disabled={busy.delete === examen.id} className={`${actionBtn} flex-1 border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-60`}>
                            <Trash2 size={14} /> {busy.delete === examen.id ? "..." : "Supprimer"}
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
                              onClick={() => navigate(`/dashboard/medecin/examens/${examen.id}/passer`)}
                              className={`${gradientBtn} w-full justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200 hover:scale-[1.01] hover:shadow-md`}
                            >
                              <PlayCircle size={15} />
                              {aUneTentative
                                ? maxTentativesAtteint
                                  ? examen.maCorrectionEnvoyee ? "Voir mes résultats & la correction" : "Voir mes résultats"
                                  : `Voir mes résultats / Repasser (${tentativesRestantes} restante${pluriel})`
                                : "Commencer l'examen"}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBooleanFlag(examen.id, "termine", "isTermine", "termine", "Impossible de mettre à jour le statut.")}
                              disabled={busy.termine === examen.id}
                              className={`w-full ${actionBtn} border disabled:opacity-60 ${examen.isTermine ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100" : "border-[#E6E1D5] bg-[#FAF8F5] text-[#0F3D3E] hover:bg-[#F0ECE1]"}`}
                            >
                              <CheckCheck size={14} /> {examen.isTermine ? "Terminé (annuler)" : "Marquer comme terminé"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleInscrire(examen.id)}
                            disabled={busy.inscrire === examen.id}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-4 py-2.5 text-xs font-bold text-[#0F3D3E] shadow-md shadow-amber-500/30 transition-all duration-200 hover:scale-[1.01] hover:from-amber-300 hover:to-yellow-400 hover:shadow-lg hover:shadow-amber-500/40 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {busy.inscrire === examen.id ? <><Loader2 size={15} className="animate-spin" /> Inscription...</> : <><UserPlus size={15} /> S'inscrire à l'examen</>}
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
                Page <span className="font-semibold text-[#0F3D3E]">{safeCurrentPage}</span> sur <span className="font-semibold text-[#0F3D3E]">{totalPages}</span> ({filtered.length} examen{filtered.length > 1 ? "s" : ""})
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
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
                      className={`h-9 w-9 rounded-xl text-sm font-semibold transition ${safeCurrentPage === page ? "bg-[#0F3D3E] text-white shadow-sm" : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"}`}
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
        </>
      )}

      {correctionModal.examen && (
        <Modal onClose={closeCorrectionModal} onSubmit={handleSaveCorrectionModele} cls="flex max-h-[90vh] max-w-3xl flex-col">
          <ModalHeader badge="Corrigé type de l'examen" badgeCls="bg-sky-50 text-sky-700" icon={BookCheck} title="Rédiger la correction avant envoi" onClose={closeCorrectionModal}>
            <ExamSub titre={correctionModal.examen.titre} />
          </ModalHeader>

          <div className="flex-1 overflow-y-auto pr-1 space-y-5">
            {correctionModal.loading ? (
              <Loading text="Chargement des questions..." py="py-14" />
            ) : (
              <>
                <div className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-4">
                  <label className="mb-1.5 block text-xs font-semibold text-[#0F3D3E]">Note / Remarque générale de correction (visible par le participant lors de l'envoi)</label>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={correctionModal.correctionGlobale}
                    onChange={(e) => setCorrectionModal((prev) => ({ ...prev, success: "", correctionGlobale: e.target.value }))}
                    placeholder="Rédigez les points clés attendus, conseils méthodologiques ou synthèse de correction..."
                    className={inputClass}
                  />
                </div>

                {correctionModal.questions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E6E1D5] p-6 text-center text-sm text-[#737873]">
                    Aucune question structurée détectée pour cet examen. La remarque générale de correction ci-dessus sera envoyée aux participants.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {correctionModal.questions.map((q, idx) => (
                      <div key={q.key} className="rounded-xl border border-[#E6E1D5] bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-[#0F3D3E]">{idx + 1}. {q.enonce}</p>
                          <span className="shrink-0 rounded-full bg-[#FAF8F5] border border-[#E6E1D5] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F3D3E]">{q.points} pt{q.points > 1 ? "s" : ""}</span>
                        </div>

                        <div className="mt-3">
                          <p className="mb-1.5 text-xs font-medium text-[#0F3D3E]">Bonne réponse attendue :</p>
                          {q.type === "choix" && Array.isArray(q.options) ? (
                            <div className="space-y-1.5">
                              {q.options.map((opt, optIdx) => {
                                const checked = Array.isArray(q.reponseAttendue) && q.reponseAttendue.includes(optIdx);
                                return (
                                  <label
                                    key={optIdx}
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${checked ? "border-emerald-400 bg-emerald-50/70 font-semibold text-emerald-900" : "border-[#E6E1D5] bg-[#FAF8F5]/50 text-[#0F3D3E]"}`}
                                  >
                                    <input type={q.multiple ? "checkbox" : "radio"} name={`corr-${q.key}`} checked={checked} onChange={() => toggleCorrectionChoice(q, optIdx)} className="h-3.5 w-3.5 accent-emerald-600" />
                                    <span><strong>{String.fromCharCode(65 + optIdx)}.</strong> {opt}</span>
                                  </label>
                                );
                              })}
                            </div>
                          ) : q.type === "vf" ? (
                            <div className="flex gap-2">
                              {["vrai", "faux"].map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => updateCorrectionQuestion(q.key, { reponseAttendue: val })}
                                  className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition ${String(q.reponseAttendue).toLowerCase() === val ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-[#E6E1D5] bg-[#FAF8F5] text-[#0F3D3E]"}`}
                                >
                                  {val === "vrai" ? "Vrai" : "Faux"}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <textarea
                              rows={3}
                              value={typeof q.reponseAttendue === "string" ? q.reponseAttendue : ""}
                              onChange={(e) => updateCorrectionQuestion(q.key, { reponseAttendue: e.target.value })}
                              placeholder="Saisissez la réponse type attendue pour cette question ouverte..."
                              className={inputClass}
                            />
                          )}
                        </div>

                        <div className="mt-3">
                          <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Explication / Justification détaillée</label>
                          <textarea
                            rows={2}
                            maxLength={3000}
                            value={q.explication || ""}
                            onChange={(e) => updateCorrectionQuestion(q.key, { explication: e.target.value })}
                            placeholder="Expliquez pourquoi cette réponse est correcte..."
                            className={inputClass}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {correctionModal.error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{correctionModal.error}</p>}
          {correctionModal.success && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">{correctionModal.success}</p>}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E1D5] pt-4">
            <button type="button" onClick={closeCorrectionModal} disabled={correctionModal.saving} className={`px-4 py-2 text-sm ${lightBtn}`}>Fermer</button>
            <button type="submit" disabled={correctionModal.loading || correctionModal.saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              {correctionModal.saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {correctionModal.saving ? "Enregistrement..." : "Enregistrer la correction"}
            </button>
          </div>
        </Modal>
      )}

      {notesModal.examen && (
        <Modal onClose={() => setNotesModal(NOTES0)} cls="flex max-h-[88vh] max-w-3xl flex-col">
          <ModalHeader badge="Relevé des notes" badgeCls="bg-emerald-50 text-emerald-700" icon={BarChart3} title="Notes des participants" onClose={() => setNotesModal(NOTES0)}>
            <ExamSub titre={notesModal.examen.titre} extra={` (seuil de passage : ${notesModal.examen.pointsDePassage}/${notesModal.examen.pointsTotaux})`} />
          </ModalHeader>

          {!notesModal.loading && !notesModal.error && notesData && (
            <>
              {!notesData.correctionPrete && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <span>Vous devez d'abord rédiger et enregistrer la correction de l'examen avant de pouvoir l'envoyer aux participants.</span>
                  <button
                    type="button"
                    onClick={() => {
                      const ex = notesModal.examen;
                      setNotesModal(NOTES0);
                      openCorrectionModal(ex);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    <BookCheck size={13} /> Rédiger la correction
                  </button>
                </div>
              )}

              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Copies notées" value={`${notesData.notesCount}/${notesData.totalParticipants}`} />
                <Stat label="Moyenne" value={notesData.moyenne !== null ? `${notesData.moyenne}/${notesData.pointsTotaux}` : "—"} />
                <Stat label="Min / Max" value={notesData.noteMin !== null && notesData.noteMax !== null ? `${notesData.noteMin} / ${notesData.noteMax}` : "—"} />
                <Stat label="Réussites" value={`${notesData.reussisCount}/${notesData.totalParticipants}`} cls="border-emerald-200 bg-emerald-50/70" labelCls="text-emerald-700" valueCls="text-emerald-800" />
              </div>

              {notesData.notes?.length > 0 && (
                <div className="mb-4 flex flex-col sm:flex-row gap-2.5">
                  <SearchBox value={notesModal.search} onChange={(v) => setNotesModal((prev) => ({ ...prev, search: v }))} placeholder="Rechercher par nom, email ou rôle..." />
                  <select
                    value={notesModal.statut}
                    onChange={(e) => setNotesModal((prev) => ({ ...prev, statut: e.target.value }))}
                    className="rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none"
                  >
                    <option value="tous">Tous ({notesData.notes.length})</option>
                    <option value="reussi">Réussis</option>
                    <option value="echoue">Échoués</option>
                    <option value="en_attente">En attente de correction</option>
                    <option value="non_passe">Non passés</option>
                  </select>
                </div>
              )}
            </>
          )}

          <div className="flex-1 overflow-y-auto pr-1">
            {notesModal.loading ? (
              <Loading text="Chargement des notes..." />
            ) : notesModal.error ? (
              <div className="rounded-xl bg-red-50 p-4 text-center text-sm text-red-700">{notesModal.error}</div>
            ) : !notesData?.notes?.length ? (
              <Empty icon={Award} title="Aucune note enregistrée pour le moment" text="Les notes des étudiants et confrères inscrits apparaîtront ici dès qu'ils auront passé l'examen." />
            ) : filteredNotes.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#737873]">Aucun participant ne correspond à votre filtre.</p>
            ) : (
              <div className="space-y-3">
                {filteredNotes.map((item) => (
                  <div key={item.userId} className="rounded-xl border border-[#E6E1D5] bg-[#FAF8F5]/60 p-4 hover:bg-white transition">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <Person item={item}>
                        <p className="mt-1 text-[11px] text-[#A0A0A0]">
                          {item.tentativesCount > 0
                            ? `${item.tentativesCount}/${nbTentativesMax} tentative${item.tentativesCount > 1 ? "s" : ""}${item.dateDerniereSoumission ? ` • Dernière soumission le ${item.dateDerniereSoumission}` : ""}`
                            : "Aucune tentative soumise"}
                        </p>
                      </Person>

                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                        {item.meilleureNote !== null ? (
                          <div className="text-right">
                            <p className="text-base font-bold tabular-nums text-[#0F3D3E]">{item.meilleureNote}/{notesData.pointsTotaux}</p>
                            {item.tentativesCount > 1 && item.derniereNote !== null && item.derniereNote !== item.meilleureNote && (
                              <p className="text-[11px] text-[#737873]">Dernière : {item.derniereNote}/{notesData.pointsTotaux}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm font-semibold text-[#A0A0A0]">—</span>
                        )}

                        {item.tentativesCount === 0 ? (
                          <Pill cls="bg-gray-100 text-gray-600">Non passé</Pill>
                        ) : item.enAttenteCorrection && item.meilleureNote === null ? (
                          <Pill cls="bg-amber-100 text-amber-700">À corriger</Pill>
                        ) : item.reussi ? (
                          <Pill cls="bg-emerald-100 text-emerald-700"><CheckCircle2 size={13} /> Réussi</Pill>
                        ) : (
                          <Pill cls="bg-red-100 text-red-700"><XCircle size={13} /> Échoué</Pill>
                        )}

                        {item.maxTentativesAtteint && (
                          <button
                            type="button"
                            onClick={() => handleEnvoyerCorrection(notesModal.examen.id, item.userId)}
                            disabled={sendingCorrectionUserId === item.userId || !notesData.correctionPrete}
                            title={!notesData.correctionPrete ? "Rédigez d'abord la correction de l'examen" : ""}
                            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${item.correctionEnvoyee ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-[#0F3D3E] text-white hover:bg-[#082829]"}`}
                          >
                            {sendingCorrectionUserId === item.userId ? <Loader2 size={13} className="animate-spin" /> : item.correctionEnvoyee ? <CheckCheck size={13} /> : <Send size={13} />}
                            {item.correctionEnvoyee ? "Correction envoyée" : "Envoyer correction"}
                          </button>
                        )}
                      </div>
                    </div>

                    {item.tentatives?.length > 1 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E6E1D5]/70 pt-2.5">
                        {item.tentatives.map((t) => (
                          <span
                            key={t.tentativeId}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${t.note === null ? "bg-amber-50 text-amber-700 border border-amber-200" : t.reussi ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`}
                          >
                            Tentative {t.numero} : {t.note !== null ? `${t.note}/${notesData.pointsTotaux}` : "En attente"}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <ModalFooter onClose={() => setNotesModal(NOTES0)} />
        </Modal>
      )}

      {inscritsModal.examen && (
        <Modal onClose={() => setInscritsModal(INSCRITS0)} cls="flex max-h-[85vh] max-w-2xl flex-col">
          <ModalHeader
            badge={`${inscritsModal.list.length} inscrit${inscritsModal.list.length > 1 ? "s" : ""}`}
            badgeCls="bg-emerald-50 text-emerald-700"
            icon={Users}
            title="Liste des inscrits"
            onClose={() => setInscritsModal(INSCRITS0)}
          >
            <ExamSub titre={inscritsModal.examen.titre} />
          </ModalHeader>

          {!inscritsModal.loading && !inscritsModal.error && inscritsModal.list.length > 0 && (
            <div className="mb-4 flex">
              <SearchBox value={inscritsModal.search} onChange={(v) => setInscritsModal((prev) => ({ ...prev, search: v }))} placeholder="Rechercher un inscrit par nom, email ou rôle..." />
            </div>
          )}

          <div className="flex-1 overflow-y-auto pr-1">
            {inscritsModal.loading ? (
              <Loading text="Chargement des inscrits..." />
            ) : inscritsModal.error ? (
              <div className="rounded-xl bg-red-50 p-4 text-center text-sm text-red-700">{inscritsModal.error}</div>
            ) : inscritsModal.list.length === 0 ? (
              <Empty icon={Users} title="Aucun inscrit pour le moment" text="Les étudiants et confrères inscrits à cet examen apparaîtront ici." />
            ) : filteredInscrits.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#737873]">Aucun inscrit ne correspond à votre recherche.</p>
            ) : (
              <div className="space-y-3">
                {filteredInscrits.map((inscrit) => (
                  <div key={inscrit.inscriptionId} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5]/60 p-4 hover:bg-white transition">
                    <Person item={inscrit}>
                      {inscrit.dateInscription && (
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#A0A0A0]">
                          <Calendar size={11} /> Inscrit le {inscrit.dateInscription}
                          {inscrit.dateSoumission && ` • Soumis le ${inscrit.dateSoumission}`}
                        </p>
                      )}
                    </Person>
                    <div className="self-start sm:self-center">
                      {inscrit.statut === "corrigé" ? (
                        <Pill cls="bg-emerald-100 text-emerald-700"><CheckCheck size={13} /> Noté / Corrigé</Pill>
                      ) : inscrit.statut === "soumis" || inscrit.isTermine ? (
                        <Pill cls="bg-green-100 text-green-700"><CheckCheck size={13} /> Soumis / Terminé</Pill>
                      ) : (
                        <Pill cls="bg-amber-100 text-amber-700">Inscrit</Pill>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <ModalFooter onClose={() => setInscritsModal(INSCRITS0)} />
        </Modal>
      )}

      {soumissionsExamen && (
        <SoumissionsExamen
          examen={soumissionsExamen}
          token={token}
          onOpenCorrection={() => {
            const ex = soumissionsExamen;
            setSoumissionsExamen(null);
            openCorrectionModal(ex);
          }}
          onClose={() => setSoumissionsExamen(null)}
        />
      )}

      {editingExamen && (
        <Modal onClose={closeEdit} onSubmit={handleSave} cls="max-h-[90vh] max-w-2xl overflow-y-auto">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">Modifier l'examen</h2>
              {editingExamen.statut === "publié" && <p className="mt-1 text-xs text-[#737873]">L'examen reste publié ; l'administrateur sera informé de la modification.</p>}
            </div>
            <CloseButton onClick={closeEdit} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Titre *</label>
              <input type="text" value={form.titre} onChange={setFormField("titre")} className={inputClass} required />
            </div>

            {[
              ["specialite", "Spécialité", referentiels.specialites],
              ["niveau", "Niveau", referentiels.niveaux],
              ["typeExamen", "Type d'examen", referentiels.typesExamen, "sm:col-span-2"],
            ].map(([key, label, options, span = ""]) => (
              <div key={key} className={span}>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">{label}</label>
                <select value={form[key]} onChange={setFormField(key)} className={inputClass}>
                  {options.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            ))}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">Instructions</label>
              <textarea rows={3} value={form.instructions} onChange={setFormField("instructions")} className={inputClass} />
            </div>

            {[["duree", "Durée (min)", 1], ["tentativeMax", "Tentatives max", 1], ["pointsTotaux", "Points totaux", 1], ["pointsDePassage", "Points de passage", 0]].map(([key, label, min]) => (
              <div key={key}>
                <label className="mb-1 block text-xs font-medium text-[#0F3D3E]">{label}</label>
                <input type="number" min={min} value={form[key]} onChange={setFormField(key)} className={inputClass} />
              </div>
            ))}
          </div>

          {formError && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={closeEdit} disabled={saving} className={`px-4 py-2.5 text-sm ${lightBtn}`}>Annuler</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              <Save size={16} /> {saving ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}