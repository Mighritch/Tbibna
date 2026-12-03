import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen, Plus, Clock, Globe, Calendar, Loader2, AlertCircle, FileText, FileType2, Video,
  Eye, Pencil, Trash2, X, CheckCircle2, Hourglass, Ban, Filter, Search, RotateCcw,
  Users, ChevronLeft, ChevronRight, Heart, User, Stethoscope, ArrowUpDown, Star, MessageSquare,
  UserPlus, UserCheck, Lock, Download, MessageCircle, Mail, GraduationCap, NotebookPen, Info,
} from "lucide-react";
import DetailsCoursModal from "../shared/DetailsCoursModal";
import AvisCoursModal from "../shared/AvisCoursModal";
import ChatCours from "../shared/ChatCours";
import SecurePreviewModal from "../shared/SecurePreviewModal";
import NotesCoursModal from "../shared/NotesCoursModal";

const NIVEAUX = ["Débutant", "Intermédiaire", "Avancé"];
const LANGUES = ["Français", "Arabe", "Anglais"];
const SPECIALITES_COURS = [
  "Premiers secours", "Simulation médicale", "Anatomie", "Cardiologie", "Chirurgie",
  "Pédiatrie", "Dermatologie", "Neurologie", "Médecine générale", "Santé publique",
  "Hygiène hospitalière", "Nutrition", "Secourisme", "Radiologie", "Pharmacie",
  "Santé mentale", "Gynécologie", "Ophtalmologie", "Médecine d'urgence", "Biologie médicale",
];
const COURS_PAR_PAGE = 4;

const CONTENU_CONFIG = {
  pdf: { Icon: FileText, label: "Voir le PDF" },
  word: { Icon: FileType2, label: "Voir le document Word" },
  video: { Icon: Video, label: "Voir la vidéo" },
};

const STATUT_CONFIG = {
  approuve: { Icon: CheckCircle2, label: "Approuvé", cls: "bg-emerald-100 text-emerald-800" },
  rejete: { Icon: Ban, label: "Rejeté", cls: "bg-red-100 text-red-800" },
  default: { Icon: Hourglass, label: "En attente", cls: "bg-amber-100 text-amber-800" },
};

function StatutBadge({ statut }) {
  const { Icon, label, cls } = STATUT_CONFIG[statut] || STATUT_CONFIG.default;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      <Icon size={12} /> {label}
    </span>
  );
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { credentials: "include", ...options });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    console.error("Réponse non-JSON reçue :", text.slice(0, 500));
    throw new Error(`Erreur serveur (${res.status}). Réponse non JSON. Voir la console.`);
  }
  if (!res.ok) throw new Error(data.error || data.message || `Erreur serveur (${res.status}).`);
  return data;
}

function ListeInscritsModal({ cours, onClose }) {
  const [inscrits, setInscrits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtreNom, setFiltreNom] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchJson(`/api/cours/${cours.id}/inscrits`, { signal: controller.signal })
      .then((data) => {
        setInscrits(Array.isArray(data.inscrits) ? data.inscrits : []);
        setError(null);
      })
      .catch((err) => { if (err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [cours.id]);

  const inscritsFiltres = useMemo(() => {
    const term = filtreNom.trim().toLowerCase();
    if (!term) return inscrits;
    return inscrits.filter((i) =>
      `${i.prenom || ""} ${i.nom || ""} ${i.email || ""} ${i.type || ""}`.toLowerCase().includes(term)
    );
  }, [inscrits, filtreNom]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E4DFD3] pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F3D3E]/10 text-[#0F3D3E]">
              <Users size={18} />
            </span>
            <div>
              <h2 className="font-serif text-lg font-bold text-[#0F3D3E]">Liste des inscrits</h2>
              <p className="line-clamp-1 text-xs text-[#5C5A54]">{cours.titre}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="rounded-lg p-1 text-[#5C5A54] transition hover:bg-[#FBF9F4] hover:text-[#0F3D3E]">
            <X size={20} />
          </button>
        </div>

        {!loading && !error && inscrits.length > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9A9790]" />
              <input
                type="text"
                value={filtreNom}
                onChange={(e) => setFiltreNom(e.target.value)}
                placeholder="Rechercher un inscrit (nom, email, rôle)..."
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] py-2 pl-9 pr-3 text-xs text-[#3C3A34] outline-none focus:border-[#0F3D3E] focus:bg-white"
              />
            </div>
            <span className="shrink-0 rounded-full bg-[#0F3D3E]/10 px-3 py-1.5 text-xs font-semibold text-[#0F3D3E]">
              {inscritsFiltres.length} / {inscrits.length}
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto pr-1">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-[#5C5A54]">
              <Loader2 className="mb-2 h-7 w-7 animate-spin text-[#0F3D3E]" />
              <p className="text-sm">Chargement des inscrits...</p>
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              <AlertCircle size={16} className="shrink-0" /> {error}
            </div>
          )}
          {!loading && !error && inscrits.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#E4DFD3] bg-[#FBF9F4] py-10 text-center">
              <Users size={28} className="mx-auto mb-2 text-[#0F3D3E]/40" />
              <p className="text-sm font-medium text-[#3C3A34]">Aucun inscrit pour le moment</p>
              <p className="mt-1 text-xs text-[#5C5A54]">Les étudiants et médecins inscrits à ce cours apparaîtront ici.</p>
            </div>
          )}
          {!loading && !error && inscrits.length > 0 && inscritsFiltres.length === 0 && (
            <p className="py-8 text-center text-xs text-[#5C5A54]">Aucun inscrit ne correspond à votre recherche.</p>
          )}
          {!loading && !error && inscritsFiltres.length > 0 && (
            <ul className="space-y-2.5">
              {inscritsFiltres.map((inscrit) => {
                const nomComplet = `${inscrit.prenom || ""} ${inscrit.nom || ""}`.trim() || "Utilisateur";
                const initiales = `${(inscrit.prenom || "?")[0]}${(inscrit.nom || "")[0] || ""}`.toUpperCase();
                const estMedecin = inscrit.type === "Médecin";
                return (
                  <li key={inscrit.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4]/60 p-3 transition hover:bg-[#FBF9F4]">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-xs font-bold text-[#F4C95D]">
                        {initiales}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F3D3E]">
                          {estMedecin ? `Dr. ${nomComplet}` : nomComplet}
                        </p>
                        {inscrit.email && (
                          <p className="flex items-center gap-1 truncate text-xs text-[#5C5A54]">
                            <Mail size={11} className="shrink-0" />
                            <span className="truncate">{inscrit.email}</span>
                          </p>
                        )}
                      </div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${estMedecin ? "bg-[#0F3D3E]/10 text-[#0F3D3E]" : "bg-amber-100/80 text-amber-900"}`}>
                      {estMedecin ? <Stethoscope size={11} /> : <GraduationCap size={11} />}
                      {inscrit.type}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mt-5 border-t border-[#E4DFD3] pt-4">
          <button type="button" onClick={onClose} className="w-full rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-[#F4C95D] transition hover:bg-[#082829]">
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

function ModifierCoursModal({ cours, onClose, onSaved }) {
  const [form, setForm] = useState({
    titre: cours.titre || "",
    description: cours.description || "",
    duree: cours.duree ?? "",
    langueCours: cours.langueCours || "",
    niveauCours: cours.niveauCours || "",
    specialites: Array.isArray(cours.specialites) ? cours.specialites : [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = ({ target: { name, value } }) => setForm((p) => ({ ...p, [name]: value }));
  const toggleSpecialite = (spec) =>
    setForm((p) => ({
      ...p,
      specialites: p.specialites.includes(spec) ? p.specialites.filter((s) => s !== spec) : [...p.specialites, spec],
    }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.specialites.length === 0) {
      setError("Veuillez sélectionner au moins une spécialité.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetchJson(`/api/cours/${cours.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, duree: Number(form.duree) }),
      });
      onSaved(
        res.cours || {
          ...cours,
          ...form,
          duree: Number(form.duree),
          statut: cours.statut === "rejete" ? "en_attente" : cours.statut,
        }
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-[#0F3D3E]">Modifier le cours</h2>
          <button onClick={onClose} aria-label="Fermer" className="text-[#5C5A54] hover:text-[#0F3D3E]"><X size={20} /></button>
        </div>

        {cours.statut === "approuve" && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600" />
            <span>
              Ce cours est déjà <strong>publié et approuvé</strong>. Vos modifications seront immédiatement visibles par tous les utilisateurs et inscrits.
            </span>
          </div>
        )}

        {error && <div className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">Titre du cours</label>
            <input type="text" name="titre" value={form.titre} onChange={handleChange} required className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">Description</label>
            <textarea name="description" value={form.description} onChange={handleChange} required rows={3} className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">Spécialités médicales</label>
            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-2.5">
              {SPECIALITES_COURS.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  onClick={() => toggleSpecialite(spec)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    form.specialites.includes(spec) ? "bg-[#0F3D3E] text-[#F4C95D]" : "border border-[#E4DFD3] bg-white text-[#5C5A54] hover:border-[#0F3D3E]/40"
                  }`}
                >
                  {spec}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">Durée (minutes)</label>
              <input type="number" name="duree" value={form.duree} onChange={handleChange} required min={1} className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">Niveau</label>
              <select name="niveauCours" value={form.niveauCours} onChange={handleChange} required className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]">
                <option value="">Choisir...</option>
                {NIVEAUX.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">Langue du cours</label>
            <select name="langueCours" value={form.langueCours} onChange={handleChange} required className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]">
              <option value="">Choisir...</option>
              {LANGUES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <p className="text-xs text-[#5C5A54]">
            Le fichier de contenu (PDF, Word ou vidéo) ne peut pas être remplacé depuis cette fenêtre. Supprimez le cours et recréez-le si besoin d'en changer.
          </p>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm font-semibold text-[#3C3A34] transition hover:bg-[#FBF9F4]">Annuler</button>
            <button type="submit" disabled={loading} className="flex-1 rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-[#F4C95D] transition hover:bg-[#082829] disabled:opacity-60">
              {loading ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SupprimerCoursModal({ cours, onClose, onDeleted }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleDelete = async () => {
    setError(null);
    setLoading(true);
    try {
      await fetchJson(`/api/cours/${cours.id}`, { method: "DELETE" });
      onDeleted(cours.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 size={20} /></span>
          <h2 className="font-serif text-lg font-bold text-[#0F3D3E]">Supprimer ce cours ?</h2>
        </div>
        <p className="mb-4 text-sm text-[#5C5A54]">
          Cette action est irréversible. Le cours <span className="font-semibold text-[#3C3A34]">« {cours.titre} »</span> et son fichier associé seront définitivement supprimés.
        </p>
        {cours.statut === "approuve" && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
            <span>
              Ce cours est actuellement publié{cours.nombreInscrits > 0 ? ` (${cours.nombreInscrits} inscrit${cours.nombreInscrits > 1 ? "s" : ""})` : ""}. Les inscrits perdront l'accès au contenu et seront notifiés.
            </span>
          </div>
        )}
        {error && <div className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</div>}
        <div className="flex gap-3">
          <button type="button" onClick={onClose} disabled={loading} className="flex-1 rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm font-semibold text-[#3C3A34] transition hover:bg-[#FBF9F4] disabled:opacity-60">Annuler</button>
          <button type="button" onClick={handleDelete} disabled={loading} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60">
            {loading ? "Suppression..." : "Supprimer"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MesCours() {
  const [cours, setCours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [vue, setVue] = useState("mes");
  const [togglingFavoriId, setTogglingFavoriId] = useState(null);
  const [avisCoursId, setAvisCoursId] = useState(null);
  const [chatCoursId, setChatCoursId] = useState(null);
  const [notesCoursId, setNotesCoursId] = useState(null);
  const [previewCours, setPreviewCours] = useState(null);
  const [detailsCoursId, setDetailsCoursId] = useState(null);
  const [inscritsCours, setInscritsCours] = useState(null);
  const [inscriptionLoadingId, setInscriptionLoadingId] = useState(null);
  const [termineLoadingId, setTermineLoadingId] = useState(null);
  const [coursAModifier, setCoursAModifier] = useState(null);
  const [coursASupprimer, setCoursASupprimer] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [filtres, setFiltres] = useState({
    search: "",
    specialite: "",
    langue: "",
    niveau: "",
    statutTermine: "", // "" | "termine" | "non_termine"
    tri: "defaut",
  });
  const [pageActuelle, setPageActuelle] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson(vue === "mes" ? "/api/cours/mes-cours" : "/api/cours/confreres", { signal: controller.signal })
      .then((data) => {
        setCours(Array.isArray(data) ? data : []);
        setError(null);
      })
      .catch((err) => { if (err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [vue]);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const updateCoursItem = (id, patch) => setCours((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const updateFiltre = (key, value) => {
    setFiltres((prev) => ({ ...prev, [key]: value }));
    setPageActuelle(1);
  };

  const handleToggleFavori = async (coursId) => {
    if (togglingFavoriId) return;
    const target = cours.find((c) => c.id === coursId);
    if (!target) return;
    setTogglingFavoriId(coursId);
    updateCoursItem(coursId, { isFavori: !target.isFavori });
    try {
      const data = await fetchJson(`/api/cours/${coursId}/favori`, { method: "POST" });
      updateCoursItem(coursId, { isFavori: data.isFavori });
      setSuccessMessage(data.message);
    } catch (err) {
      updateCoursItem(coursId, { isFavori: target.isFavori });
      setError(err.message || "Impossible de modifier les favoris.");
    } finally {
      setTogglingFavoriId(null);
    }
  };

  const handleInscription = async (coursId, sInscrire) => {
    if (inscriptionLoadingId) return;
    if (!sInscrire && !window.confirm("Voulez-vous vraiment vous désinscrire de ce cours ? Vous n'aurez plus accès au contenu.")) return;
    setInscriptionLoadingId(coursId);
    try {
      const data = await fetchJson(`/api/cours/${coursId}/inscription`, { method: sInscrire ? "POST" : "DELETE" });
      setCours((prev) =>
        prev.map((c) =>
          c.id === coursId
            ? { ...c, estInscrit: Boolean(data.estInscrit), estTermine: Boolean(data.estTermine), peutAcceder: Boolean(data.peutAcceder), nombreInscrits: data.nombreInscrits ?? c.nombreInscrits }
            : c
        )
      );
      setError(null);
      setSuccessMessage(data.message);
    } catch (err) {
      setError(err.message || "Erreur lors de la mise à jour de l'inscription.");
    } finally {
      setInscriptionLoadingId(null);
    }
  };

  const handleToggleTermine = async (coursId) => {
    if (termineLoadingId) return;
    setTermineLoadingId(coursId);
    try {
      const data = await fetchJson(`/api/cours/${coursId}/terminer`, { method: "POST" });
      updateCoursItem(coursId, { estTermine: Boolean(data.estTermine), nombreTermines: data.nombreTermines });
      setError(null);
      setSuccessMessage(data.message);
    } catch (err) {
      setError(err.message || "Impossible de mettre à jour l'état du cours.");
    } finally {
      setTermineLoadingId(null);
    }
  };

  const countInscrits = useMemo(() => cours.filter((c) => !c.estProprietaire && c.estInscrit).length, [cours]);
  const countFavoris = useMemo(() => cours.filter((c) => !c.estProprietaire && c.isFavori).length, [cours]);

  const coursFiltres = useMemo(() => {
    const { search, specialite, langue, niveau, statutTermine, tri } = filtres;
    const term = search.trim().toLowerCase();

    const filtered = cours.filter((c) => {
      if (vue !== "mes" && c.estProprietaire) return false;
      if (vue === "favoris" && (!c.isFavori || c.estProprietaire)) return false;
      if (vue === "inscrits" && (!c.estInscrit || c.estProprietaire)) return false;

      if (vue !== "mes") {
        if (statutTermine === "termine" && !c.estTermine) return false;
        if (statutTermine === "non_termine" && c.estTermine) return false;
      }

      const matchSearch =
        !term ||
        [c.titre, c.description, ...(Array.isArray(c.specialites) ? c.specialites : [])].some((v) => v?.toLowerCase().includes(term));
      return (
        matchSearch &&
        (!specialite || (Array.isArray(c.specialites) && c.specialites.includes(specialite))) &&
        (!langue || c.langueCours === langue) &&
        (!niveau || c.niveauCours === niveau)
      );
    });

    if (tri === "specialite_asc" || tri === "specialite_desc") {
      const getFirstSpec = (c) =>
        Array.isArray(c.specialites) && c.specialites.length > 0 ? [...c.specialites].sort((x, y) => x.localeCompare(y, "fr"))[0] : "zzzz";
      return [...filtered].sort((a, b) => {
        const cmp = getFirstSpec(a).localeCompare(getFirstSpec(b), "fr", { sensitivity: "base" });
        return cmp !== 0 ? (tri === "specialite_asc" ? cmp : -cmp) : (a.titre || "").localeCompare(b.titre || "", "fr");
      });
    }
    if (tri === "termine_desc") {
      return [...filtered].sort((a, b) => Number(Boolean(b.estTermine)) - Number(Boolean(a.estTermine)));
    }
    if (tri === "termine_asc") {
      return [...filtered].sort((a, b) => Number(Boolean(a.estTermine)) - Number(Boolean(b.estTermine)));
    }
    return tri === "duree_asc" ? [...filtered].sort((a, b) => (a.duree || 0) - (b.duree || 0)) : filtered;
  }, [cours, vue, filtres]);

  const totalPages = Math.ceil(coursFiltres.length / COURS_PAR_PAGE);
  const pageSecurisee = totalPages === 0 ? 1 : Math.min(pageActuelle, totalPages);
  const coursAffiches = useMemo(
    () => coursFiltres.slice((pageSecurisee - 1) * COURS_PAR_PAGE, pageSecurisee * COURS_PAR_PAGE),
    [coursFiltres, pageSecurisee]
  );

  const handleVueChange = (nouvelleVue) => {
    if (nouvelleVue === vue) return;
    if ((vue === "mes") !== (nouvelleVue === "mes")) {
      setLoading(true);
      setError(null);
      if (nouvelleVue === "mes") {
        setFiltres((prev) => ({
          ...prev,
          statutTermine: "",
          tri: prev.tri === "termine_desc" || prev.tri === "termine_asc" ? "defaut" : prev.tri,
        }));
      }
    }
    setVue(nouvelleVue);
    setPageActuelle(1);
  };

  const resetFiltres = () => {
    setFiltres({ search: "", specialite: "", langue: "", niveau: "", statutTermine: "", tri: "defaut" });
    setPageActuelle(1);
  };

  const hasActiveFilters = Boolean(
    filtres.search ||
      filtres.specialite ||
      filtres.langue ||
      filtres.niveau ||
      filtres.statutTermine ||
      filtres.tri !== "defaut"
  );

  const VUES_CONFIG = {
    mes: {
      titre: "Mes cours",
      sousTitre: "Gérez et publiez vos cours médicaux (validation admin requise)",
      emptyTitle: "Aucun cours pour le moment",
      emptyDesc: "Commencez par publier votre premier cours. Il sera visible sur la plateforme après validation par un administrateur.",
    },
    tous: {
      titre: "Cours des confrères",
      sousTitre: "Parcourez les cours approuvés publiés par les autres médecins",
      emptyTitle: "Aucun cours de confrères disponible",
      emptyDesc: "Il n'y a pas encore de cours approuvés publiés par d'autres médecins.",
    },
    favoris: {
      titre: "Mes cours favoris",
      sousTitre: "Retrouvez les cours de vos confrères enregistrés en favoris",
      emptyTitle: "Aucun cours favori",
      emptyDesc: "Cliquez sur le cœur d'un cours dans l'onglet « Cours Confrères » pour l'ajouter ici.",
    },
    inscrits: {
      titre: "Mes inscriptions",
      sousTitre: "Les cours auxquels vous êtes inscrit : consultez, téléchargez, prenez des notes et donnez votre avis",
      emptyTitle: "Aucune inscription",
      emptyDesc: "Inscrivez-vous à un cours dans l'onglet « Cours Confrères » pour y accéder.",
    },
  };

  const ONGLETS = [
    { id: "mes", label: "Mes cours", Icon: BookOpen },
    { id: "tous", label: "Cours Confrères", Icon: Users },
    { id: "favoris", label: `Favoris${vue !== "mes" && countFavoris > 0 ? ` (${countFavoris})` : ""}`, Icon: Heart, iconCls: vue === "favoris" ? "fill-red-500 text-red-500" : "" },
    { id: "inscrits", label: `Inscriptions${vue !== "mes" && countInscrits > 0 ? ` (${countInscrits})` : ""}`, Icon: UserCheck },
  ];

  const FILTER_SELECTS = [
    { key: "specialite", label: "Spécialité", Icon: Stethoscope, placeholder: "Toutes les spécialités", options: SPECIALITES_COURS.map((v) => ({ value: v, label: v })) },
    { key: "langue", label: "Langue", Icon: Globe, placeholder: "Toutes les langues", options: LANGUES.map((v) => ({ value: v, label: v })) },
    { key: "niveau", label: "Niveau", Icon: BookOpen, placeholder: "Tous les niveaux", options: NIVEAUX.map((v) => ({ value: v, label: v })) },
    ...(vue !== "mes"
      ? [
          {
            key: "statutTermine",
            label: "Progression",
            Icon: CheckCircle2,
            placeholder: "Tous les statuts",
            options: [
              { value: "termine", label: "Terminés uniquement" },
              { value: "non_termine", label: "Non terminés uniquement" },
            ],
          },
        ]
      : []),
    {
      key: "tri", label: "Trier par", Icon: ArrowUpDown,
      options: [
        { value: "defaut", label: "Plus récents" },
        ...(vue !== "mes"
          ? [
              { value: "termine_desc", label: "Terminés en premier" },
              { value: "termine_asc", label: "Non terminés en premier" },
            ]
          : []),
        { value: "specialite_asc", label: "Spécialité (A → Z)" },
        { value: "specialite_desc", label: "Spécialité (Z → A)" },
        { value: "duree_asc", label: "Durée (croissante)" },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">{VUES_CONFIG[vue].titre}</h1>
            <p className="mt-1 text-sm text-[#5C5A54]">{VUES_CONFIG[vue].sousTitre}</p>
          </div>
          {vue === "mes" && (
            <Link
              to="/dashboard/medecin/cours/ajouter"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] shadow-md transition hover:bg-[#FBF9F4] hover:shadow-lg"
            >
              <Plus size={16} /> Ajouter un cours
            </Link>
          )}
        </div>

        <div className="mb-6 flex gap-2 rounded-2xl border border-[#E4DFD3] bg-white p-1.5 shadow-sm">
          {ONGLETS.map(({ id, label, Icon, iconCls = "" }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleVueChange(id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                vue === id ? "bg-[#0F3D3E] text-[#F4C95D]" : "text-[#5C5A54] hover:bg-[#FBF9F4]"
              }`}
            >
              <Icon size={16} className={iconCls} /> {label}
            </button>
          ))}
        </div>

        {successMessage && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800 shadow-sm">
            <CheckCircle2 size={18} /> {successMessage}
          </div>
        )}

        {!loading && !error && cours.length > 0 && (
          <div className="mb-8 overflow-hidden rounded-2xl border border-[#E4DFD3] bg-white shadow-md">
            <div className="flex items-center justify-between border-b border-[#E4DFD3] bg-gradient-to-r from-[#0F3D3E]/[0.04] to-transparent px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F3D3E]/10 text-[#0F3D3E]"><Filter size={16} /></div>
                <div>
                  <p className="text-sm font-semibold text-[#0F3D3E]">Recherche, Filtres & Tri</p>
                  <p className="text-xs text-[#5C5A54]">Filtrez et triez les cours selon les spécialités et votre progression</p>
                </div>
              </div>
              {hasActiveFilters && (
                <button type="button" onClick={resetFiltres} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D3E]/5 px-3 py-1.5 text-xs font-medium text-[#0F3D3E] transition hover:bg-[#0F3D3E]/10">
                  <RotateCcw size={13} /> Réinitialiser
                </button>
              )}
            </div>

            <div className="space-y-5 p-5">
              <div className="relative group">
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#5C5A54] transition group-focus-within:text-[#0F3D3E]" />
                <input
                  type="text"
                  value={filtres.search}
                  onChange={(e) => updateFiltre("search", e.target.value)}
                  placeholder="Rechercher par titre, description ou spécialité..."
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] py-3.5 pl-12 pr-12 text-sm text-[#3C3A34] placeholder:text-[#9A9790] shadow-sm outline-none transition focus:border-[#0F3D3E] focus:bg-white focus:ring-2 focus:ring-[#0F3D3E]/15"
                />
                {filtres.search && (
                  <button
                    type="button"
                    onClick={() => updateFiltre("search", "")}
                    aria-label="Effacer la recherche"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#5C5A54] transition hover:bg-[#0F3D3E]/10 hover:text-[#0F3D3E]"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className={`grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 ${vue !== "mes" ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
                  {FILTER_SELECTS.map(({ key, label, Icon, placeholder, options }) => (
                    <div key={key}>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#5C5A54]">
                        <Icon size={12} /> {label}
                      </label>
                      <select
                        value={filtres[key]}
                        onChange={(e) => updateFiltre(key, e.target.value)}
                        className="w-full appearance-none rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#3C3A34] shadow-sm outline-none transition focus:border-[#0F3D3E] focus:bg-white focus:ring-2 focus:ring-[#0F3D3E]/15"
                      >
                        {placeholder && <option value="">{placeholder}</option>}
                        {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1.5 self-end rounded-full px-3.5 py-1.5 text-xs font-semibold ${hasActiveFilters ? "bg-[#0F3D3E] text-[#F4C95D]" : "bg-[#0F3D3E]/10 text-[#0F3D3E]"}`}>
                  {coursFiltres.length} cours{hasActiveFilters ? " trouvé(s)" : ""}
                </span>
              </div>
            </div>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#5C5A54]">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#0F3D3E]" />
            <p>Chargement des cours...</p>
          </div>
        )}

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
            <AlertCircle size={20} /> {error}
          </div>
        )}

        {!loading && !error && cours.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0F3D3E]/5 text-[#0F3D3E]"><BookOpen size={28} /></div>
            <h2 className="text-lg font-semibold text-[#0F3D3E]">{VUES_CONFIG[vue].emptyTitle}</h2>
            <p className="mt-2 text-sm text-[#5C5A54]">{VUES_CONFIG[vue].emptyDesc}</p>
            {vue === "mes" && (
              <Link to="/dashboard/medecin/cours/ajouter" className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FBF9F4]">
                <Plus size={16} /> Créer mon premier cours
              </Link>
            )}
          </div>
        )}

        {!loading && !error && cours.length > 0 && coursFiltres.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#E4DFD3] bg-white p-10 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#0F3D3E]/5 text-[#0F3D3E]">
              {(vue === "favoris" || vue === "inscrits") && !hasActiveFilters
                ? vue === "inscrits" ? <UserCheck size={22} /> : <Heart size={22} />
                : <Search size={22} />}
            </div>
            <p className="text-sm font-medium text-[#3C3A34]">
              {!hasActiveFilters && vue === "inscrits"
                ? "Vous n'êtes encore inscrit à aucun cours de vos confrères."
                : !hasActiveFilters && vue === "favoris"
                ? "Vous n'avez pas encore ajouté de cours de vos confrères en favoris."
                : "Aucun cours ne correspond à votre recherche ou aux filtres sélectionnés."}
            </p>
            {hasActiveFilters ? (
              <button type="button" onClick={resetFiltres} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D3E] underline-offset-2 hover:underline">
                <RotateCcw size={14} /> Réinitialiser la recherche et les filtres
              </button>
            ) : (vue === "favoris" || vue === "inscrits") && (
              <button type="button" onClick={() => handleVueChange("tous")} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D3E] underline-offset-2 hover:underline">
                Parcourir les cours des confrères
              </button>
            )}
          </div>
        )}

        {!loading && !error && coursFiltres.length > 0 && (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {coursAffiches.map((c) => {
                const canPreview = Boolean(c.peutAcceder && c.contenuCours);
                const { Icon: TypeIcon, label: typeLabel } = CONTENU_CONFIG[c.typeContenu] || { Icon: FileText, label: "Voir le contenu" };
                const peutNoter = Boolean(c.estInscrit) && !c.estProprietaire;
                const peutPrendreNotes = Boolean(!c.estProprietaire && c.statut === "approuve" && c.estInscrit);
                const inscriptionEnCours = inscriptionLoadingId === c.id;
                const auteurNom = c.medecin ? `${c.medecin.prenom || ""} ${c.medecin.nom || ""}`.trim() : "";

                return (
                  <article key={c.id} className="flex flex-col rounded-2xl border border-[#E4DFD3] bg-white p-5 shadow-sm transition hover:shadow-md">
                    {Array.isArray(c.specialites) && c.specialites.length > 0 && (
                      <div className="mb-2.5 flex flex-wrap gap-1.5">
                        {c.specialites.map((spec) => {
                          const isSelected = filtres.specialite === spec;
                          return (
                            <button
                              key={spec}
                              type="button"
                              onClick={() => updateFiltre("specialite", isSelected ? "" : spec)}
                              title={isSelected ? "Retirer le filtre" : `Filtrer par ${spec}`}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                                isSelected ? "bg-[#0F3D3E] text-[#F4C95D]" : "bg-[#0F3D3E]/5 text-[#0F3D3E] hover:bg-[#0F3D3E]/15"
                              }`}
                            >
                              <Stethoscope size={11} /> {spec}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="mb-3 flex items-start justify-between gap-2">
                      <h3 className="font-serif text-lg font-semibold leading-snug text-[#0F3D3E]">{c.titre}</h3>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <div className="flex flex-col items-end gap-1">
                          <span className="rounded-full bg-[#0F3D3E]/10 px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">{c.niveauCours}</span>
                          {vue === "mes" && <StatutBadge statut={c.statut} />}
                          {vue !== "mes" && !c.estProprietaire && c.estInscrit && c.estTermine && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                              <CheckCircle2 size={12} /> Terminé
                            </span>
                          )}
                        </div>
                        {vue !== "mes" && !c.estProprietaire && (
                          <button
                            type="button"
                            onClick={() => handleToggleFavori(c.id)}
                            disabled={togglingFavoriId === c.id}
                            title={c.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
                            className="rounded-full p-1.5 text-[#5C5A54] transition hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                          >
                            <Heart size={18} className={c.isFavori ? "fill-red-500 text-red-500" : "text-[#5C5A54]"} />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mb-4 line-clamp-2 flex-1 text-sm text-[#5C5A54]">{c.description}</p>

                    <div className="space-y-2 border-t border-[#E4DFD3] pt-4 text-xs text-[#737873]">
                      {vue !== "mes" && (
                        <div className="flex items-center gap-2 font-medium text-[#0F3D3E]">
                          <User size={14} />
                          <span>{c.estProprietaire ? "Mon cours" : auteurNom ? `Dr. ${auteurNom}` : "Confrère"}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2"><Clock size={14} /><span>{c.duree} min</span></div>
                      <div className="flex items-center gap-2"><Globe size={14} /><span>{c.langueCours}</span></div>
                      {c.statut === "approuve" && (
                        <div className="flex items-center gap-2">
                          <Users size={14} />
                          {c.estProprietaire ? (
                            <button type="button" onClick={() => setInscritsCours(c)} className="font-semibold text-[#0F3D3E] underline-offset-2 hover:underline">
                              {c.nombreInscrits || 0} inscrit{(c.nombreInscrits || 0) > 1 ? "s" : ""} (voir la liste)
                            </button>
                          ) : (
                            <span>{c.nombreInscrits || 0} inscrit{(c.nombreInscrits || 0) > 1 ? "s" : ""}</span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Calendar size={14} />
                        <span>{c.dateCreation ? new Date(c.dateCreation).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailsCoursId(c.id)}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                      <Info size={16} /> Voir les détails
                    </button>

                    {canPreview && (
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewCours(c)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-3 py-2.5 text-xs font-semibold text-[#0F3D3E] transition hover:border-[#0F3D3E]/40 hover:bg-[#0F3D3E]/5"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <TypeIcon size={16} />
                            <span className="truncate">{typeLabel}{c.nomOriginalFichier ? ` — ${c.nomOriginalFichier}` : ""}</span>
                          </span>
                          <Eye size={14} className="shrink-0" />
                        </button>
                        <a
                          href={`/api/cours/${c.id}/telecharger`}
                          title="Télécharger le cours"
                          aria-label="Télécharger le cours"
                          className="flex shrink-0 items-center justify-center rounded-xl border border-[#0F3D3E] bg-white px-3 text-[#0F3D3E] transition hover:bg-[#FBF9F4]"
                        >
                          <Download size={16} />
                        </a>
                      </div>
                    )}

                    {/* Notes personnelles : uniquement sur un cours de confrère approuvé, après inscription */}
                    {peutPrendreNotes && (
                      <button
                        type="button"
                        onClick={() => setNotesCoursId(c.id)}
                        className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition ${
                          c.aNotePersonnelle
                            ? "bg-amber-600 hover:bg-amber-700"
                            : "bg-amber-500 hover:bg-amber-600"
                        }`}
                      >
                        <NotebookPen size={16} />
                        {c.aNotePersonnelle ? "Mes notes personnelles" : "Prendre des notes"}
                        {c.aNotePersonnelle && (
                          <span className="h-2 w-2 rounded-full bg-white" title="Note enregistrée" />
                        )}
                      </button>
                    )}

                    {/* Marquer comme terminé : uniquement sur un cours de confrère approuvé, après inscription */}
                    {peutPrendreNotes && (
                      <button
                        type="button"
                        onClick={() => handleToggleTermine(c.id)}
                        disabled={termineLoadingId === c.id}
                        title={c.estTermine ? "Cliquez pour remettre ce cours en cours" : "Marquer ce cours comme terminé"}
                        className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          c.estTermine
                            ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                            : "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        {termineLoadingId === c.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                        {c.estTermine ? "Cours terminé" : "Marquer comme terminé"}
                      </button>
                    )}

                    {vue !== "mes" && c.statut === "approuve" && !c.estProprietaire && (
                      c.estInscrit ? (
                        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700"><UserCheck size={14} /> Vous êtes inscrit</span>
                          <button
                            type="button"
                            onClick={() => handleInscription(c.id, false)}
                            disabled={inscriptionEnCours}
                            className="font-medium text-[#737873] underline-offset-2 transition hover:text-red-600 hover:underline disabled:opacity-60"
                          >
                            {inscriptionEnCours ? "Désinscription..." : "Se désinscrire"}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-4 space-y-2">
                          <p className="flex items-center gap-1.5 text-xs text-[#737873]"><Lock size={13} /> Inscrivez-vous pour voir, télécharger et noter ce cours.</p>
                          <button
                            type="button"
                            onClick={() => handleInscription(c.id, true)}
                            disabled={inscriptionEnCours}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-3 py-2.5 text-sm font-semibold text-[#F4C95D] transition hover:bg-[#0c3132] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {inscriptionEnCours ? <><Loader2 size={16} className="animate-spin" /> Inscription en cours...</> : <><UserPlus size={16} /> S'inscrire au cours</>}
                          </button>
                        </div>
                      )
                    )}

                    {c.statut === "approuve" && c.estProprietaire && (
                      <button
                        type="button"
                        onClick={() => setInscritsCours(c)}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-3 py-2 text-xs font-semibold text-[#0F3D3E] transition hover:border-[#0F3D3E]/40 hover:bg-[#0F3D3E]/5"
                      >
                        <Users size={14} /> Voir les inscrits ({c.nombreInscrits || 0})
                      </button>
                    )}

                    {c.statut === "approuve" && (c.estProprietaire || c.estInscrit) && (
                      <button
                        type="button"
                        onClick={() => setChatCoursId(c.id)}
                        className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                      >
                        <MessageCircle size={16} /> {c.estProprietaire ? "Messages des inscrits" : "Discuter avec le médecin"}
                      </button>
                    )}

                    {c.statut === "approuve" && (
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E4DFD3] pt-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737873]">
                          <Star size={14} className="fill-amber-400 text-amber-400" />
                          {c.moyenneNotes ? `${c.moyenneNotes}/5 (${c.nombreNotes})` : "Aucune note"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAvisCoursId(c.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-50/60 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100/70"
                        >
                          <MessageSquare size={14} />
                          {!peutNoter ? "Voir les avis" : c.monAvis ? "Modifier mon avis" : "Donner mon avis"}
                          <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[11px]">{c.nombreAvis || 0}</span>
                        </button>
                      </div>
                    )}

                    {vue === "mes" && (
                      <div className="mt-3 flex gap-2">
                        <button type="button" onClick={() => setCoursAModifier(c)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4DFD3] px-3 py-2 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#0F3D3E]/5">
                          <Pencil size={14} /> Modifier
                        </button>
                        <button type="button" onClick={() => setCoursASupprimer(c)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50">
                          <Trash2 size={14} /> Supprimer
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex flex-col items-center justify-center gap-4">
                <div className="text-sm text-[#5C5A54]">
                  Page <span className="font-semibold text-[#0F3D3E]">{pageSecurisee}</span> sur <span className="font-semibold text-[#0F3D3E]">{totalPages}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPageActuelle((p) => Math.max(p - 1, 1))}
                    disabled={pageSecurisee === 1}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:bg-[#FBF9F4] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={17} /> Précédent
                  </button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setPageActuelle(page)}
                        className={`flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-semibold transition ${
                          pageSecurisee === page ? "bg-[#0F3D3E] text-[#F4C95D] shadow-sm" : "border border-[#E4DFD3] bg-white text-[#0F3D3E] hover:bg-[#FBF9F4]"
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPageActuelle((p) => Math.min(p + 1, totalPages))}
                    disabled={pageSecurisee === totalPages}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:bg-[#FBF9F4] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Suivant <ChevronRight size={17} />
                  </button>
                </div>
                <p className="text-xs text-[#737873]">{coursFiltres.length} cours au total — 4 cours maximum par page</p>
              </div>
            )}
          </>
        )}
      </div>

      {coursAModifier && (
        <ModifierCoursModal
          cours={coursAModifier}
          onClose={() => setCoursAModifier(null)}
          onSaved={(updated) => {
            updateCoursItem(updated.id, updated);
            setCoursAModifier(null);
            setSuccessMessage("Cours modifié avec succès.");
          }}
        />
      )}
      {coursASupprimer && (
        <SupprimerCoursModal
          cours={coursASupprimer}
          onClose={() => setCoursASupprimer(null)}
          onDeleted={(id) => {
            setCours((prev) => prev.filter((c) => c.id !== id));
            setCoursASupprimer(null);
            setSuccessMessage("Cours supprimé avec succès.");
          }}
        />
      )}
      {avisCoursId && (
        <AvisCoursModal
          cours={cours.find((c) => c.id === avisCoursId)}
          onClose={() => setAvisCoursId(null)}
          onChange={updateCoursItem}
        />
      )}
      {chatCoursId && <ChatCours cours={cours.find((c) => c.id === chatCoursId)} onClose={() => setChatCoursId(null)} />}
      {notesCoursId && (
        <NotesCoursModal
          cours={cours.find((c) => c.id === notesCoursId)}
          onClose={() => setNotesCoursId(null)}
          onSaved={updateCoursItem}
        />
      )}
      {inscritsCours && <ListeInscritsModal cours={inscritsCours} onClose={() => setInscritsCours(null)} />}
      {detailsCoursId && (
        <DetailsCoursModal
          coursId={detailsCoursId}
          coursInitial={cours.find((c) => c.id === detailsCoursId) || null}
          onClose={() => setDetailsCoursId(null)}
        />
      )}
      {previewCours && <SecurePreviewModal cours={previewCours} onClose={() => setPreviewCours(null)} />}
    </div>
  );
}