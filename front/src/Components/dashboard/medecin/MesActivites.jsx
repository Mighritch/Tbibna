import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import AvisActivite from "../shared/AvisActivite";
import {
  Plus, BookOpen, Clock, BarChart3, AlertCircle, Pencil, Trash2, X, Save, Eye,
  ChevronLeft, ChevronRight, CheckCircle2, XCircle, Hourglass, ArrowUpDown, Users,
  FileText, Send, Heart, Globe, Tag, Calendar, Coins, Award, UserPlus, UserMinus,
  GraduationCap, Stethoscope, Mail,
} from "lucide-react";

const ITEMS_PER_PAGE = 4;
const POLL_INTERVAL = 5000;

const CATEGORIES_LABELS = {
  premiers_secours: "Premiers secours", simulation_medicale: "Simulation médicale",
  anatomie: "Anatomie", cardiologie: "Cardiologie", chirurgie: "Chirurgie",
  pediatrie: "Pédiatrie", dermatologie: "Dermatologie", neurologie: "Neurologie",
  medecine_generale: "Médecine générale", sante_publique: "Santé publique",
  hygiene_hospitaliere: "Hygiène hospitalière", nutrition: "Nutrition",
  secourisme: "Secourisme", radiologie: "Radiologie", pharmacie: "Pharmacie",
  sante_mentale: "Santé mentale", gynecologie: "Gynécologie",
  ophtalmologie: "Ophtalmologie", medecine_urgence: "Médecine d'urgence",
  biologie_medicale: "Biologie médicale",
};
const LANGUES_LABELS = { francais: "Français", anglais: "Anglais", arabe: "Arabe" };

const CAT = Object.entries(CATEGORIES_LABELS);
const LANG = Object.entries(LANGUES_LABELS);
const DIFF = [["facile", "Facile"], ["moyen", "Moyen"], ["difficile", "Difficile"]];
const STATUTS = [["en_attente", "En attente"], ["accepte", "Acceptée"], ["refuse", "Refusée"]];
const FILTERS = [
  ["categorie", "Catégorie", CAT, "Toutes"],
  ["langue", "Langue", LANG, "Toutes"],
  ["difficulte", "Difficulté", DIFF, "Toutes"],
  ["statut", "Statut", STATUTS, "Tous"],
];
const NO_FILTERS = { categorie: "", langue: "", difficulte: "", statut: "" };
const EMPTY_FORM = {
  titre: "", description: "", objectifs: "", instructions: "", categorie: "", langue: "",
  difficulte: "", duree: "", note: "", maxParticipants: "", prix: "0", dateLimiteDepot: "",
};
const EMPTY_NOTE = { note: "", commentaireMedecin: "" };

const FORM_ROWS = [
  [{ name: "titre", label: "Titre *", type: "text", required: true, minLength: 3, maxLength: 150 }],
  [
    { name: "categorie", label: "Catégorie *", options: CAT, ph: "Choisir une catégorie", required: true },
    { name: "langue", label: "Langue *", options: LANG, ph: "Choisir une langue", required: true },
  ],
  [{ name: "description", label: "Description *", rows: 3, required: true }],
  [{ name: "objectifs", label: "Objectifs *", rows: 3, required: true }],
  [{ name: "instructions", label: "Instructions *", rows: 5, required: true }],
  [
    { name: "difficulte", label: "Difficulté *", options: DIFF, ph: "Choisir une difficulté", required: true },
    { name: "duree", label: "Durée (minutes) *", type: "number", required: true, min: 1 },
  ],
  [
    { name: "note", label: "Note / Barème (/20)", type: "number", min: 0, max: 20, step: 0.5 },
    { name: "prix", label: "Prix (DT) *", type: "number", required: true, min: 0, step: 0.5 },
  ],
  [
    { name: "maxParticipants", label: "Nombre max de participants", type: "number", min: 1, placeholder: "Illimité si vide" },
    { name: "dateLimiteDepot", label: "Date limite de dépôt", type: "datetime-local" },
  ],
];

// ===== Classes réutilisées =====
const INPUT = "w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10";
const NOTE_INPUT = "w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm outline-none focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10";
const FILTER_SEL = "rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-3 py-2 text-sm text-[#0F3D3E] outline-none focus:border-[#0F3D3E]";
const BTN = "rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]";
const B = "inline-flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium transition";
const OUTLINE = "border-[#E4DFD3] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]";
const ROSE = "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100";
const PG = "inline-flex items-center gap-1 rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:cursor-not-allowed disabled:opacity-40";
const STATUT_STYLE = {
  accepte: ["bg-emerald-50 text-emerald-700", CheckCircle2, "Acceptée"],
  refuse: ["bg-rose-50 text-rose-700", XCircle, "Refusée"],
  default: ["bg-amber-50 text-amber-700", Hourglass, "En attente"],
};

// ===== Utilitaires =====
const request = async (url, { method = "GET", body, error = "Une erreur est survenue", fixed } = {}) => {
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: { Accept: "application/json", ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(fixed ? error : data.message || error);
  return data;
};

const withBusy = async (current, set, id, fn) => {
  if (current) return;
  set(id);
  try {
    await fn();
  } catch (err) {
    console.error(err);
    alert(err.message || "Une erreur est survenue");
  } finally {
    set(null);
  }
};

const formatDateTimeLocal = (iso) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const fmtDate = (d, month) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month, year: "numeric", hour: "2-digit", minute: "2-digit" });

const isComplet = (a) => a.maxParticipants != null && (a.nbParticipants ?? 0) >= a.maxParticipants;

// ===== Petits composants =====
const Spin = ({ c = "border-current" }) => (
  <span className={`h-4 w-4 animate-spin rounded-full border-2 ${c} border-t-transparent`} />
);

const Big = ({ py }) => (
  <div className={`flex justify-center ${py}`}>
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0F3D3E] border-t-transparent" />
  </div>
);

const Alert = ({ big, className = "", children }) => (
  <div
    className={`flex items-center gap-3 border border-rose-200 bg-rose-50 text-rose-800 ${
      big ? "rounded-2xl px-5 py-4" : "rounded-xl px-4 py-3 text-sm"
    } ${className}`}
  >
    <AlertCircle size={big ? 20 : 18} />
    {big ? <p>{children}</p> : children}
  </div>
);

const Empty = ({ modal, icon: CustomIcon, title, text, children }) => {
  const I = CustomIcon || (modal ? FileText : BookOpen);
  const T = modal ? "p" : "h3";
  return (
    <div
      className={`border border-dashed border-[#E4DFD3] text-center ${
        modal ? "rounded-xl py-12" : "rounded-2xl bg-white py-16"
      }`}
    >
      <I size={modal ? 36 : 40} className={`mx-auto text-[#0F3D3E]/40 ${modal ? "mb-3" : "mb-4"}`} />
      <T className={modal ? "font-medium text-[#0F3D3E]" : "text-lg font-semibold text-[#0F3D3E]"}>{title}</T>
      <p className={`text-sm text-[#5C5A54] ${modal ? "mt-1" : "mt-2"}`}>{text}</p>
      {children}
    </div>
  );
};

const StatutBadge = ({ statut }) => {
  const [cls, Icon, label] = STATUT_STYLE[statut] || STATUT_STYLE.default;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>
      <Icon size={13} />
      {label}
    </span>
  );
};

const Chip = ({ icon: I, cls, children }) => (
  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs ${cls}`}>
    <I size={11} />
    {children}
  </span>
);

const Meta = ({ icon: I, cls = "", children }) => (
  <span className={`flex items-center gap-1 ${cls}`}>
    <I size={14} />
    {children}
  </span>
);

const TextBlock = ({ label, c = "text-[#5C5A54]", children }) => (
  <div className="mb-3">
    <p className="mb-1 text-xs font-medium text-[#5C5A54]">{label}</p>
    <p className={`whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-white px-4 py-3 text-sm ${c}`}>{children}</p>
  </div>
);

const Field = ({ label, options, ph, rows, ...p }) => (
  <div>
    <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">{label}</label>
    {options ? (
      <select {...p} className={INPUT}>
        <option value="">{ph}</option>
        {options.map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
    ) : rows ? (
      <textarea {...p} rows={rows} className={INPUT} />
    ) : (
      <input {...p} className={INPUT} />
    )}
  </div>
);

const Modal = ({ title, sub, onClose, wide, footer, children }) => {
  const h = <h2 className="text-xl font-semibold text-[#0F3D3E]">{title}</h2>;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className={`max-h-[90vh] w-full ${wide ? "max-w-3xl" : "max-w-2xl"} overflow-y-auto rounded-2xl border border-[#E4DFD3] bg-white shadow-xl`}>
        <div className="sticky top-0 flex items-center justify-between border-b border-[#E4DFD3] bg-white px-6 py-4">
          {sub ? (
            <div>
              {h}
              <p className="mt-0.5 text-sm text-[#5C5A54]">{sub}</p>
            </div>
          ) : (
            h
          )}
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#5C5A54] transition hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>
        {children}
        {footer && (
          <div className="sticky bottom-0 flex justify-end border-t border-[#E4DFD3] bg-white px-6 py-4">
            <button type="button" onClick={onClose} className={BTN}>Fermer</button>
          </div>
        )}
      </div>
    </div>
  );
};

const InscrireBtn = ({ a, busy, onClick, modal }) => {
  const complet = isComplet(a);
  const size = modal ? 16 : 15;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || (!a.isParticipant && complet)}
      className={`inline-flex flex-1 items-center justify-center rounded-xl px-4 py-2.5 text-sm transition ${
        modal ? "gap-2 font-semibold" : "gap-1.5 font-medium"
      } ${
        a.isParticipant ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100" : "bg-[#0F3D3E] text-white hover:bg-[#082829]"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {busy ? (
        <Spin />
      ) : a.isParticipant ? (
        <>
          <UserMinus size={size} />
          {modal ? "Se désinscrire de l'activité" : "Se désinscrire"}
        </>
      ) : !modal && complet ? (
        "Complet"
      ) : (
        <>
          <UserPlus size={size} />
          {modal ? "S'inscrire à cette activité" : "S'inscrire"}
        </>
      )}
    </button>
  );
};

const FavBtn = ({ a, busy, onClick, modal }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy}
    title={a.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
    className={`${B} ${modal ? "px-4" : "px-3"} ${
      a.isFavori ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100" : OUTLINE
    } disabled:opacity-60`}
  >
    {busy ? <Spin /> : <Heart size={16} className={a.isFavori ? "fill-current" : ""} />}
    {modal && (a.isFavori ? "Retirer des favoris" : "Ajouter aux favoris")}
  </button>
);

const N = ({ children }) => <span className="font-medium text-[#0F3D3E]">{children}</span>;

function Pagination({ currentPage, totalPages, totalItems, onPageChange }) {
  if (totalItems <= ITEMS_PER_PAGE) return null;
  const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const end = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E4DFD3] bg-white p-4 shadow-sm sm:flex-row">
      <p className="text-sm text-[#5C5A54]">
        Affichage de <N>{start}</N> à <N>{end}</N> sur <N>{totalItems}</N> activités
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className={PG}>
          <ChevronLeft size={16} />
          Précédent
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`h-9 min-w-9 rounded-xl px-3 text-sm font-medium transition ${
              p === currentPage ? "bg-[#0F3D3E] text-white" : "border border-[#E4DFD3] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            {p}
          </button>
        ))}
        <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className={PG}>
          Suivant
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

// ===== Page principale =====
export default function MesActivites() {
  const [activites, setActivites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [favoritingId, setFavoritingId] = useState(null);
  const [participatingId, setParticipatingId] = useState(null);
  const [vue, setVue] = useState("mes");
  const [editingActivite, setEditingActivite] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [viewingActivite, setViewingActivite] = useState(null);
  const [soumissionsModal, setSoumissionsModal] = useState(null);
  const [participantsModal, setParticipantsModal] = useState(null);
  const [participantsTab, setParticipantsTab] = useState("all");
  const [notingId, setNotingId] = useState(null);
  const [noteForm, setNoteForm] = useState(EMPTY_NOTE);
  const [filters, setFilters] = useState(NO_FILTERS);

  const isMounted = useRef(true);
  const isPolling = useRef(false);
  const mes = vue === "mes";

  const loadActivites = useCallback(
    async (silent = false) => {
      try {
        if (!silent) {
          setLoading(true);
          setError(null);
        }
        const data = await request(vue === "mes" ? "/api/medecin/activites" : "/api/activites/accepte", {
          fixed: true,
          error: vue === "mes" ? "Impossible de charger vos activités" : "Impossible de charger les activités des médecins",
        });
        if (isMounted.current) {
          const list = Array.isArray(data) ? data : [];
          setActivites(list);
          setViewingActivite((p) => p && (list.find((a) => a.id === p.id) || p));
        }
      } catch (err) {
        console.error(err);
        if (isMounted.current && !silent) setError(err.message || "Une erreur est survenue");
      } finally {
        if (isMounted.current && !silent) setLoading(false);
      }
    },
    [vue]
  );

  useEffect(() => {
    isMounted.current = true;
    loadActivites(false);
    return () => {
      isMounted.current = false;
    };
  }, [loadActivites]);

  useEffect(() => {
    if (vue !== "mes") return;
    const id = setInterval(() => {
      if (isPolling.current) return;
      isPolling.current = true;
      loadActivites(true).finally(() => {
        isPolling.current = false;
      });
    }, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [vue, loadActivites]);

  const activitesFiltrees = useMemo(() => {
    const ordre = { facile: 1, moyen: 2, difficile: 3 };
    return activites
      .filter(
        (a) =>
          ["categorie", "langue", "difficulte"].every((k) => !filters[k] || a[k] === filters[k]) &&
          (!filters.statut || vue !== "mes" || a.statut === filters.statut)
      )
      .sort((a, b) => (ordre[a.difficulte] || 99) - (ordre[b.difficulte] || 99));
  }, [activites, filters, vue]);

  const totalPages = Math.max(1, Math.ceil(activitesFiltrees.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginated = activitesFiltrees.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const handlePageChange = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const setFilter = (k, v) => {
    setFilters((p) => ({ ...p, [k]: v }));
    setPage(1);
  };
  const resetFilters = () => {
    setFilters(NO_FILTERS);
    setPage(1);
  };

  const patchActivite = (id, patch) => {
    setActivites((p) => p.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    setViewingActivite((p) => (p && p.id === id ? { ...p, ...patch } : p));
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cette activité ?")) return;
    setDeletingId(id);
    try {
      await request(`/api/medecin/activites/${id}`, { method: "DELETE", error: "Erreur lors de la suppression" });
      setActivites((p) => p.filter((a) => a.id !== id));
    } catch (err) {
      console.error(err);
      setError(err.message || "Erreur lors de la suppression");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleFavori = (a) =>
    withBusy(favoritingId, setFavoritingId, a.id, async () => {
      const d = await request(`/api/medecin/activites/${a.id}/favori`, {
        method: "POST",
        error: "Erreur lors de la mise à jour des favoris",
      });
      patchActivite(a.id, { isFavori: d.isFavori });
    });

  const toggleParticiper = (a) =>
    withBusy(participatingId, setParticipatingId, a.id, async () => {
      const d = await request(`/api/medecin/activites/${a.id}/participer`, {
        method: a.isParticipant ? "DELETE" : "POST",
        error: "Erreur lors de l'inscription",
      });
      patchActivite(a.id, {
        isParticipant: d.isParticipant,
        ...(d.nbParticipants != null && { nbParticipants: d.nbParticipants }),
      });
    });

  const openEditModal = (act) => {
    setEditingActivite(act);
    setForm({
      ...Object.fromEntries(Object.entries(EMPTY_FORM).map(([k, def]) => [k, act[k] == null ? def : String(act[k])])),
      dateLimiteDepot: formatDateTimeLocal(act.dateLimiteDepot),
    });
    setFormError(null);
  };

  const closeEditModal = () => {
    setEditingActivite(null);
    setFormError(null);
  };

  const handleChange = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingActivite) return;
    setSaving(true);
    setFormError(null);
    try {
      const duree = parseInt(form.duree, 10);
      if (Number.isNaN(duree) || duree < 1) throw new Error("La durée doit être un nombre supérieur à 0.");
      const payload = {
        ...form,
        duree,
        note: form.note !== "" ? parseFloat(form.note) : null,
        maxParticipants: form.maxParticipants !== "" ? parseInt(form.maxParticipants, 10) : null,
        prix: form.prix !== "" ? parseFloat(form.prix) : 0,
        dateLimiteDepot: form.dateLimiteDepot || null,
      };
      const d = await request(`/api/medecin/activites/${editingActivite.id}`, {
        method: "PUT",
        body: payload,
        error: "Erreur lors de la modification",
      });
      setActivites((p) => p.map((a) => (a.id === editingActivite.id ? { ...a, ...(d.activite || payload) } : a)));
      closeEditModal();
    } catch (err) {
      console.error(err);
      setFormError(err.message || "Erreur lors de la modification");
    } finally {
      setSaving(false);
    }
  };

  // ===== Participants (Étudiants & Médecins) =====
  const openParticipantsModal = async (act) => {
    setParticipantsTab("all");
    setParticipantsModal({
      activite: act,
      etudiants: [],
      medecins: [],
      totalEtudiants: 0,
      totalMedecins: 0,
      total: 0,
      loading: true,
      error: null,
    });
    try {
      const d = await request(`/api/medecin/activites/${act.id}/participants`, {
        error: "Impossible de charger la liste des inscrits",
      });
      setParticipantsModal({
        activite: act,
        etudiants: d.etudiants || [],
        medecins: d.medecins || [],
        totalEtudiants: d.totalEtudiants ?? (d.etudiants?.length || 0),
        totalMedecins: d.totalMedecins ?? (d.medecins?.length || 0),
        total: d.total ?? 0,
        loading: false,
        error: null,
      });
    } catch (err) {
      console.error(err);
      setParticipantsModal((p) => ({ ...p, loading: false, error: err.message || "Une erreur est survenue" }));
    }
  };

  const closeParticipantsModal = () => {
    setParticipantsModal(null);
    setParticipantsTab("all");
  };

  // ===== Soumissions =====
  const openSoumissionsModal = async (act) => {
    setSoumissionsModal({ activite: act, soumissions: [], total: 0, loading: true, error: null });
    try {
      const d = await request(`/api/medecin/activites/${act.id}/soumissions`, {
        error: "Impossible de charger les soumissions",
      });
      setSoumissionsModal({ activite: act, soumissions: d.soumissions || [], total: d.total || 0, loading: false, error: null });
    } catch (err) {
      console.error(err);
      setSoumissionsModal((p) => ({ ...p, loading: false, error: err.message || "Une erreur est survenue" }));
    }
  };

  const closeNote = () => {
    setNotingId(null);
    setNoteForm(EMPTY_NOTE);
  };

  const closeSoumissionsModal = () => {
    setSoumissionsModal(null);
    closeNote();
  };

  const openNoteForm = (s) => {
    setNotingId(s.id);
    setNoteForm({ note: s.note != null ? String(s.note) : "", commentaireMedecin: s.commentaireMedecin || "" });
  };

  const handleNoter = async (e) => {
    e.preventDefault();
    if (!notingId) return;
    try {
      const d = await request(`/api/medecin/soumissions/${notingId}/noter`, {
        method: "PUT",
        error: "Erreur lors de l'enregistrement de la note",
        body: {
          note: noteForm.note !== "" ? parseFloat(noteForm.note) : null,
          commentaireMedecin: noteForm.commentaireMedecin || null,
        },
      });
      setSoumissionsModal(
        (p) =>
          p && {
            ...p,
            soumissions: p.soumissions.map((s) =>
              s.id === notingId ? { ...s, note: d.note, commentaireMedecin: d.commentaireMedecin } : s
            ),
          }
      );
      closeNote();
    } catch (err) {
      console.error(err);
      alert(err.message || "Une erreur est survenue");
    }
  };

  const v = viewingActivite;
  const sm = soumissionsModal;
  const pm = participantsModal;
  const maxNote = sm?.activite?.note ?? 20;
  const addLink = "/dashboard/medecin/activites/ajouter";

  const participantsAffiches = useMemo(() => {
    if (!pm) return [];
    if (participantsTab === "etudiants") return pm.etudiants;
    if (participantsTab === "medecins") return pm.medecins;
    return [...pm.medecins, ...pm.etudiants];
  }, [pm, participantsTab]);

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
              {mes ? "Mes activités" : "Activités confrères"}
            </h1>
            <p className="mt-1 text-[#5C5A54]">
              {mes
                ? "Gérez les activités que vous proposez aux étudiants. Elles ne seront visibles sur la plateforme qu’après validation par un administrateur."
                : "Parcourez les activités acceptées publiées par les autres médecins et inscrivez-vous à celles qui vous intéressent."}
            </p>
          </div>
          {mes && (
            <Link
              to={addLink}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-5 py-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:bg-gray-50 hover:shadow-md"
            >
              <Plus size={18} />
              Ajouter une activité
            </Link>
          )}
        </div>

        {/* Onglets */}
        <div className="mb-6 flex gap-2 rounded-2xl border border-[#E4DFD3] bg-white p-1.5 shadow-sm">
          {[["mes", BookOpen, "Mes activités"], ["tous", Users, "Activités confrères"]].map(([k, Icon, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setVue(k);
                resetFilters();
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                vue === k ? "bg-[#0F3D3E] text-[#F4C95D]" : "text-[#5C5A54] hover:bg-[#FBF9F4]"
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* Filtres */}
        {!loading && !error && activites.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-[#E4DFD3] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F3D3E]">
              <ArrowUpDown size={16} />
              Filtrer :
            </div>
            {FILTERS.filter(([k]) => k !== "statut" || mes).map(([k, label, opts, all]) => (
              <div key={k} className="flex items-center gap-2">
                <label className="text-xs text-[#5C5A54]">{label}</label>
                <select value={filters[k]} onChange={(e) => setFilter(k, e.target.value)} className={FILTER_SEL}>
                  <option value="">{all}</option>
                  {opts.map(([val, l]) => (
                    <option key={val} value={val}>{l}</option>
                  ))}
                </select>
              </div>
            ))}
            {Object.values(filters).some(Boolean) && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto text-xs font-medium text-[#0F3D3E] underline hover:no-underline"
              >
                Réinitialiser
              </button>
            )}
          </div>
        )}

        {/* Contenu */}
        {loading ? (
          <Big py="py-20" />
        ) : error ? (
          <Alert big>{error}</Alert>
        ) : activites.length === 0 ? (
          <Empty
            title={mes ? "Aucune activité pour le moment" : "Aucune activité acceptée pour le moment"}
            text={mes ? "Commencez par créer votre première activité." : "Les activités acceptées par l’administrateur apparaîtront ici."}
          >
            {mes && (
              <Link
                to={addLink}
                className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:bg-gray-50"
              >
                <Plus size={16} />
                Créer une activité
              </Link>
            )}
          </Empty>
        ) : activitesFiltrees.length === 0 ? (
          <Empty title="Aucune activité ne correspond aux filtres" text="Essayez de modifier ou de réinitialiser les filtres." />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              {paginated.map((act) => (
                <div
                  key={act.id}
                  className="rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-sm transition hover:border-[#0F3D3E]/25 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="line-clamp-2 text-lg font-semibold text-[#0F3D3E]">{act.titre}</h2>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {mes && <StatutBadge statut={act.statut} />}
                      {!mes && act.isOwnActivite && (
                        <span className="inline-flex items-center rounded-full bg-[#0F3D3E]/10 px-2.5 py-1 text-xs font-medium text-[#0F3D3E]">
                          Votre activité
                        </span>
                      )}
                      {!mes && !act.isOwnActivite && act.isParticipant && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700">
                          <UserPlus size={12} />
                          Inscrit
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {act.categorie && (
                      <Chip icon={Tag} cls="border border-[#E4DFD3] bg-[#FBF9F4] font-medium text-[#0F3D3E]">
                        {CATEGORIES_LABELS[act.categorie] || act.categorie}
                      </Chip>
                    )}
                    {act.langue && (
                      <Chip icon={Globe} cls="border border-[#E4DFD3] bg-[#FBF9F4] font-medium text-[#5C5A54]">
                        {LANGUES_LABELS[act.langue] || act.langue}
                      </Chip>
                    )}
                    <Chip icon={Coins} cls="bg-emerald-50 font-semibold text-emerald-700">
                      {act.prix > 0 ? `${act.prix} DT` : "Gratuit"}
                    </Chip>
                  </div>

                  {!mes && act.medecin && (
                    <p className="mt-2 text-xs font-medium text-[#0F3D3E]/70">
                      Par Dr. {act.medecin.prenom} {act.medecin.nom}
                    </p>
                  )}

                  <p className="mt-3 line-clamp-2 text-sm text-[#5C5A54]">{act.description}</p>

                  {mes && act.statut === "refuse" && act.motifRefus && (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      <span className="font-semibold">Motif du refus :</span> {act.motifRefus}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[#737873]">
                    <Meta icon={Clock}>{act.duree} min</Meta>
                    <Meta icon={BarChart3}>{act.difficulte}</Meta>
                    {mes ? (
                      <button
                        type="button"
                        onClick={() => openParticipantsModal(act)}
                        title="Voir les étudiants et médecins inscrits"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D3E]/5 px-2 py-1 font-medium text-[#0F3D3E] underline-offset-2 transition hover:bg-[#0F3D3E]/15 hover:underline"
                      >
                        <Users size={14} />
                        {act.nbParticipants ?? 0}
                        {act.maxParticipants ? ` / ${act.maxParticipants}` : ""} inscrit
                        {(act.nbParticipants ?? 0) > 1 ? "s" : ""}
                      </button>
                    ) : (
                      <Meta icon={Users} cls="font-medium text-[#0F3D3E]">
                        {act.nbParticipants ?? 0}
                        {act.maxParticipants ? ` / ${act.maxParticipants}` : ""} participant
                        {(act.nbParticipants ?? 0) > 1 ? "s" : ""}
                      </Meta>
                    )}
                    {act.note != null && (
                      <Meta icon={Award} cls="text-[#0F3D3E]">/{act.note}</Meta>
                    )}
                  </div>

                  {act.dateLimiteDepot && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#5C5A54]">
                      <Calendar size={13} />
                      Limite dépôt : {fmtDate(act.dateLimiteDepot, "short")}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E4DFD3] pt-4">
                    <button type="button" onClick={() => setViewingActivite(act)} className={`${B} flex-1 px-3 ${OUTLINE}`}>
                      <Eye size={16} />
                      Voir
                    </button>

                    {!mes && !act.isOwnActivite && (
                      <>
                        <InscrireBtn a={act} busy={participatingId === act.id} onClick={() => toggleParticiper(act)} />
                        <FavBtn a={act} busy={favoritingId === act.id} onClick={() => toggleFavori(act)} />
                      </>
                    )}

                    {mes && (
                      <>
                        <button
                          type="button"
                          onClick={() => openParticipantsModal(act)}
                          title="Voir les étudiants et médecins inscrits"
                          className={`${B} flex-1 px-3 border-sky-200 bg-sky-50/70 text-sky-800 hover:bg-sky-100`}
                        >
                          <Users size={16} />
                          Inscrits ({act.nbParticipants ?? 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => openSoumissionsModal(act)}
                          className={`${B} flex-1 px-3 border-[#0F3D3E]/20 bg-[#0F3D3E]/5 text-[#0F3D3E] hover:bg-[#0F3D3E]/10`}
                        >
                          <FileText size={16} />
                          Soumissions
                        </button>
                        <button type="button" onClick={() => openEditModal(act)} className={`${B} px-3 ${OUTLINE}`}>
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(act.id)}
                          disabled={deletingId === act.id}
                          className={`${B} px-3 ${ROSE} disabled:opacity-60`}
                        >
                          {deletingId === act.id ? <Spin c="border-rose-700" /> : <Trash2 size={16} />}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={activitesFiltrees.length}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>

      {/* Modal visualisation */}
      {v && (
        <Modal title="Détails de l'activité" onClose={() => setViewingActivite(null)} footer>
          <div className="space-y-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-semibold text-[#0F3D3E]">{v.titre}</h3>
              {mes && <StatutBadge statut={v.statut} />}
            </div>

            {!mes && v.medecin && (
              <p className="text-sm font-medium text-[#0F3D3E]/80">
                Publié par Dr. {v.medecin.prenom} {v.medecin.nom}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-4 text-xs sm:grid-cols-3">
              {[
                ["Catégorie", CATEGORIES_LABELS[v.categorie] || v.categorie || "—"],
                ["Langue", LANGUES_LABELS[v.langue] || v.langue || "—"],
                ["Difficulté", v.difficulte, "capitalize text-[#0F3D3E]"],
                ["Durée", `${v.duree} min`],
                ["Participants", `${v.nbParticipants ?? 0}${v.maxParticipants ? ` / ${v.maxParticipants}` : " (illimité)"}`],
                ["Prix", v.prix > 0 ? `${v.prix} DT` : "Gratuit", "text-emerald-700"],
                ["Note / Barème", v.note != null ? `/${v.note}` : "Non noté"],
                ["Date limite de dépôt", v.dateLimiteDepot ? new Date(v.dateLimiteDepot).toLocaleString("fr-FR") : "Aucune limite", "text-[#0F3D3E]", "col-span-2"],
              ].map(([label, value, c = "text-[#0F3D3E]", span = ""]) => (
                <div key={label} className={span}>
                  <span className="text-[#737873]">{label} :</span>
                  <p className={`font-semibold ${c}`}>{value}</p>
                </div>
              ))}
            </div>

            {mes && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const target = v;
                    setViewingActivite(null);
                    openParticipantsModal(target);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800 transition hover:bg-sky-100"
                >
                  <Users size={16} />
                  Voir la liste des inscrits ({v.nbParticipants ?? 0})
                </button>
              </div>
            )}

            {mes && v.statut === "en_attente" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Cette activité est en attente de validation par un administrateur. Elle n’est pas encore visible sur la plateforme.
              </div>
            )}

            {mes && v.statut === "refuse" && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <p className="font-semibold">Cette activité a été refusée par un administrateur.</p>
                {v.motifRefus && (
                  <p className="mt-1">
                    <span className="font-medium">Motif :</span> {v.motifRefus}
                  </p>
                )}
              </div>
            )}

            {[["Description", "description"], ["Objectifs", "objectifs"], ["Instructions", "instructions"]].map(([label, k]) => (
              <div key={k}>
                <h4 className="mb-2 text-sm font-medium text-[#0F3D3E]">{label}</h4>
                <p className="whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
                  {v[k] || "—"}
                </p>
              </div>
            ))}

            {!mes && !v.isOwnActivite && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <InscrireBtn modal a={v} busy={participatingId === v.id} onClick={() => toggleParticiper(v)} />
                <FavBtn modal a={v} busy={favoritingId === v.id} onClick={() => toggleFavori(v)} />
              </div>
            )}

            {/* Notes et commentaires (étudiants & médecins inscrits) */}
            {v.statut === "accepte" && <AvisActivite key={v.id} activiteId={v.id} isParticipant={v.isParticipant} />}
          </div>
        </Modal>
      )}

      {/* Modal Participants (Étudiants & Médecins inscrits) */}
      {pm && (
        <Modal
          title="Participants inscrits à l'activité"
          sub={pm.activite?.titre}
          wide
          onClose={closeParticipantsModal}
          footer
        >
          <div className="p-6">
            {pm.loading ? (
              <Big py="py-12" />
            ) : pm.error ? (
              <Alert>{pm.error}</Alert>
            ) : pm.total === 0 ? (
              <Empty
                modal
                icon={Users}
                title="Aucun participant inscrit pour le moment"
                text="Les étudiants et médecins qui s'inscriront à cette activité apparaîtront ici."
              />
            ) : (
              <div className="space-y-5">
                {/* Compteurs & Filtres par rôle */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      ["all", `Tous (${pm.total})`],
                      ["etudiants", `Étudiants (${pm.totalEtudiants})`],
                      ["medecins", `Médecins (${pm.totalMedecins})`],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setParticipantsTab(key)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          participantsTab === key
                            ? "bg-[#0F3D3E] text-white"
                            : "border border-[#E4DFD3] bg-[#FAF8F5] text-[#0F3D3E] hover:bg-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {pm.activite?.maxParticipants && (
                    <span className="text-xs font-medium text-[#5C5A54]">
                      Capacité : {pm.total} / {pm.activite.maxParticipants} places
                    </span>
                  )}
                </div>

                {/* Liste des inscrits */}
                {participantsAffiches.length === 0 ? (
                  <Empty
                    modal
                    icon={Users}
                    title="Aucun inscrit dans cette catégorie"
                    text="Sélectionnez un autre onglet ci-dessus."
                  />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {participantsAffiches.map((p) => {
                      const isMedecin = p.type === "medecin";
                      return (
                        <div
                          key={`${p.type}-${p.id}`}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-[#E4DFD3] bg-[#FAF8F5] p-4"
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isMedecin
                                  ? "bg-[#0F3D3E] text-[#F4C95D]"
                                  : "bg-sky-100 text-sky-700"
                              }`}
                            >
                              {isMedecin ? <Stethoscope size={17} /> : <GraduationCap size={17} />}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#0F3D3E]">{p.nom}</p>
                              {p.detail && (
                                <p className="mt-0.5 text-xs text-[#5C5A54]">{p.detail}</p>
                              )}
                              {p.email && (
                                <p className="mt-1 flex items-center gap-1 text-xs text-[#737873]">
                                  <Mail size={12} />
                                  {p.email}
                                </p>
                              )}
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              isMedecin
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-sky-50 text-sky-700"
                            }`}
                          >
                            {isMedecin ? "Médecin" : "Étudiant"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Modal soumissions */}
      {sm && (
        <Modal title="Soumissions des étudiants" sub={sm.activite?.titre} wide onClose={closeSoumissionsModal} footer>
          <div className="p-6">
            {sm.loading ? (
              <Big py="py-12" />
            ) : sm.error ? (
              <Alert>{sm.error}</Alert>
            ) : sm.soumissions.length === 0 ? (
              <Empty modal title="Aucune soumission pour le moment" text="Les travaux des étudiants apparaîtront ici." />
            ) : (
              <div className="space-y-5">
                <p className="text-sm text-[#5C5A54]">
                  {sm.total} soumission{sm.total > 1 ? "s" : ""}
                </p>

                {sm.soumissions.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F5] p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#0F3D3E]">{s.etudiant?.nom || "Étudiant"}</p>
                        <p className="text-xs text-[#737873]">
                          Soumis le {s.createdAt ? fmtDate(s.createdAt, "long") : "—"}
                        </p>
                      </div>
                      {s.note != null ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                          Note : {s.note}/{maxNote}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                          Non noté
                        </span>
                      )}
                    </div>

                    <TextBlock label="Travail de l’étudiant" c="text-[#0F3D3E]">{s.contenu || "—"}</TextBlock>
                    {s.commentaireEtudiant && <TextBlock label="Commentaire de l’étudiant">{s.commentaireEtudiant}</TextBlock>}
                    {s.commentaireMedecin && notingId !== s.id && (
                      <TextBlock label="Votre commentaire">{s.commentaireMedecin}</TextBlock>
                    )}

                    {notingId === s.id ? (
                      <form onSubmit={handleNoter} className="mt-4 space-y-3 border-t border-[#E4DFD3] pt-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-[#5C5A54]">Note (/{maxNote})</label>
                            <input
                              type="number"
                              min={0}
                              max={maxNote}
                              step={0.5}
                              value={noteForm.note}
                              onChange={(e) => setNoteForm((p) => ({ ...p, note: e.target.value }))}
                              className={NOTE_INPUT}
                              placeholder="Ex : 15"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#5C5A54]">Commentaire (optionnel)</label>
                          <textarea
                            rows={2}
                            value={noteForm.commentaireMedecin}
                            onChange={(e) => setNoteForm((p) => ({ ...p, commentaireMedecin: e.target.value }))}
                            className={NOTE_INPUT}
                            placeholder="Votre retour à l’étudiant..."
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#082829]"
                          >
                            <Send size={14} />
                            Enregistrer la note
                          </button>
                          <button
                            type="button"
                            onClick={closeNote}
                            className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                          >
                            Annuler
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openNoteForm(s)}
                        className="mt-2 inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-white/80"
                      >
                        <Pencil size={14} />
                        {s.note != null ? "Modifier la note" : "Noter ce travail"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Modal édition */}
      {editingActivite && (
        <Modal title="Modifier l'activité" onClose={closeEditModal}>
          <form onSubmit={handleUpdate} className="p-6">
            {formError && <Alert className="mb-5">{formError}</Alert>}

            <div className="space-y-5">
              {FORM_ROWS.map((row) => {
                const fields = row.map((f) => <Field key={f.name} {...f} value={form[f.name]} onChange={handleChange} />);
                return row.length > 1 ? (
                  <div key={row[0].name} className="grid gap-5 sm:grid-cols-2">{fields}</div>
                ) : (
                  fields
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
              <button type="button" onClick={closeEditModal} className={BTN}>Annuler</button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#082829] disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Spin c="border-white" />
                    Enregistrement...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Enregistrer
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}