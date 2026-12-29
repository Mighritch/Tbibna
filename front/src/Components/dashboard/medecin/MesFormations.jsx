import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus, BookOpen, Clock, Eye, Pencil, Trash2, Loader2, AlertTriangle, Calendar, Search, X,
  ArrowUpDown, Filter, Heart, UserCheck, ChevronLeft, ChevronRight, Users, Globe, AlertCircle, Save,
  UserPlus, CheckCircle2, Check, Mail, MessageSquare, Lock, Award,
} from "lucide-react";
import FormationAvisSection, { StarRatingDisplay } from "../shared/FormationAvisSection";
import ModerationAvis from "../shared/ModerationAvis";
import CalendrierFormations from "../shared/CalendrierFormations";
import PaiementModal from "../shared/PaiementModal";
import ChatFormationModal from "../shared/ChatFormationModal";
import QrBilletFormationModal, { aUnBillet } from "../shared/QrBilletFormationModal";

const API = "http://localhost:8000/api/formations";
const ITEMS_PER_PAGE = 4;
const AUTH_MSG = "Non connecté. Veuillez vous reconnecter.";
const NIVEAUX = ["Débutant", "Intermédiaire", "Avancé"];
const LANGUES = ["Français", "Anglais", "Arabe"];
const PUBLICS_CIBLES = ["Étudiants en médecine", "Médecins généralistes", "Médecins spécialistes"];
const NIVEAUX_ORDRE = Object.fromEntries(NIVEAUX.map((n, i) => [n, i + 1]));
const TEXT_SORTS = ["specialite", "langue"];

const STATUT_UI = {
  en_attente: { label: "En attente de validation", cls: "bg-amber-100 text-amber-700" },
  acceptee: { label: "Acceptée", cls: "bg-green-100 text-green-700" },
  refusee: { label: "Refusée", cls: "bg-red-100 text-red-700" },
};

const PROFIL_CLS = { "Médecin": "bg-[#F3EFE6] text-[#0F3D3E]", "Étudiant": "bg-emerald-50 text-emerald-700" };

const SPECIALITES = [
  "Premiers secours", "Simulation médicale", "Anatomie", "Cardiologie", "Chirurgie", "Pédiatrie",
  "Dermatologie", "Neurologie", "Médecine générale", "Santé publique", "Hygiène hospitalière",
  "Nutrition", "Secourisme", "Radiologie", "Pharmacie", "Santé mentale", "Gynécologie",
  "Ophtalmologie", "Médecine d'urgence", "Biologie médicale",
];

const SORT_OPTIONS = [
  ["", "Trier par : Défaut"],
  ["note_desc", "Note : Mieux notées"],
  ["niveau_asc", "Niveau : Débutant → Avancé"],
  ["niveau_desc", "Niveau : Avancé → Débutant"],
  ["specialite_asc", "Spécialité : A → Z"],
  ["specialite_desc", "Spécialité : Z → A"],
  ["langue_asc", "Langue : A → Z"],
  ["langue_desc", "Langue : Z → A"],
  ["publicCible_asc", "Public cible : A → Z"],
  ["publicCible_desc", "Public cible : Z → A"],
  ["gratuit", "Tarif : Gratuit uniquement"],
  ["payant_asc", "Prix : Croissant"],
  ["payant_desc", "Prix : Décroissant"],
];

const TABS = [
  { key: "toutes", label: "Toutes", test: () => true },
  { key: "mine", label: "Mes formations", test: (f) => f.isMine },
  { key: "autres", label: "Formations confrères", test: (f) => !f.isMine },
  { key: "inscrits", label: "Mes inscriptions", test: (f) => f.isInscrit, Icon: CheckCircle2, on: "text-emerald-300", off: "text-[#2A6B59]" },
  { key: "favoris", label: "Mes favoris", test: (f) => f.isFavori, Icon: Heart, on: "fill-red-400 text-red-400", off: "text-red-500" },
];

const INITIAL_FILTERS = {
  search: "", statut: "", specialite: "", niveau: "", langue: "", publicCible: "", sort: "", dateDebut: "", dateFin: "",
};

const INITIAL_EDIT_FORM = {
  titre: "", description: "", specialite: "", niveau: "", langue: "Français", publicCible: [],
  programme: "", duree: "", capaciteMax: "", dateDebut: "", dateFin: "", heureDebut: "",
  heureFin: "", prix: "", gratuit: false, objectifs: "", rib: "",
};

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/10 disabled:opacity-50";
const labelClass = "block text-sm font-medium text-[#0F3D3E] mb-1.5";
const errBox = "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700";
const emptyBox = "rounded-2xl border border-dashed border-[#E6E1D5] bg-white py-16 text-center";
const pageBtn =
  "inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white";
const cardBtn = "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition";
const modalBtn = "rounded-xl border border-[#E6E1D5] bg-white px-6 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:opacity-60";
const closeBtn = "flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#F3EFE6] disabled:opacity-60";
const activeCls = "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]";
const idleCls = "border-[#E6E1D5] bg-white text-[#0F3D3E]";
const tagCls = "rounded-full px-2.5 py-0.5 text-xs font-medium";
const metaCls = "inline-flex items-center gap-1";
const grid2 = "grid gap-6 sm:grid-cols-2";

const toDateInput = (v) => (v ? String(v).slice(0, 10) : "");
const toTimeInput = (v) => (v ? String(v).slice(0, 5) : "");
const formatDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : null);
const isFull = (f) => f.capaciteMax != null && f.nombreInscrits >= f.capaciteMax;
const trimOrNull = (v) => v.trim() || null;
const patch = (setter) => (p) => setter((prev) => prev && { ...prev, ...p });

const normalizePublics = (v) =>
  Array.isArray(v)
    ? v.filter(Boolean)
    : typeof v === "string" && v.trim()
      ? v.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

const formatPublics = (v) => normalizePublics(v).join(", ");

const toYMD = (d) => {
  const dt = new Date(d);
  if (!d || Number.isNaN(dt.getTime())) return null;
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};

// Durée = nombre de jours (début et fin inclus) × heures par jour
const calculerDuree = ({ dateDebut, dateFin, heureDebut, heureFin }) => {
  if (!dateDebut || !dateFin || !heureDebut || !heureFin) return "";
  const enMinutes = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const jours = Math.round((Date.parse(dateFin) - Date.parse(dateDebut)) / 86400000) + 1;
  const minutes = enMinutes(heureFin) - enMinutes(heureDebut);
  if (jours < 1 || minutes <= 0) return "";
  return Math.max(1, Math.round((jours * minutes) / 60));
};

const toEditForm = (f) => ({
  ...Object.fromEntries(Object.entries(INITIAL_EDIT_FORM).map(([k, def]) => [k, f[k] ?? def])),
  publicCible: normalizePublics(f.publicCible),
  dateDebut: toDateInput(f.dateDebut),
  dateFin: toDateInput(f.dateFin),
  heureDebut: toTimeInput(f.heureDebut),
  heureFin: toTimeInput(f.heureFin),
  prix: f.gratuit ? "" : f.prix ?? "",
  gratuit: Boolean(f.gratuit),
});

const api = async (url, { method = "GET", body, msgs = {}, fallback = "Une erreur est survenue.", parse = false } = {}) => {
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (res.ok) return res;

  let message = msgs[res.status] || fallback;
  if (parse && !msgs[res.status]) {
    try {
      const err = await res.json();
      message = err.error || err.message || message;
    } catch (parseError) {
      console.error(parseError);
    }
  }
  throw new Error(message);
};

const fetchFormations = async () => {
  const res = await api(`${API}/catalogue-medecin`, {
    msgs: { 401: AUTH_MSG, 403: "Accès réservé aux médecins." },
    fallback: "Erreur lors du chargement des formations.",
  });
  const data = await res.json();
  return Array.isArray(data) ? data : [];
};

const downloadCertificatPdf = async (f) => {
  const res = await fetch(`${API}/${f.id}/certificat`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/pdf, application/json" },
  });
  if (!res.ok) {
    let msg = "Impossible de télécharger le certificat PDF.";
    try {
      const err = await res.json();
      msg = err.error || err.message || msg;
    } catch {
      console.warn("Réponse non JSON");
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `certificat-${f.certificatNumero || f.id}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

const getPageNumbers = (current, total) => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
};

const Tag = ({ cls = "", children }) => <span className={`${tagCls} ${cls}`}>{children}</span>;

const CardBtn = ({ cls, ...props }) => <button type="button" {...props} className={`${cardBtn} ${cls}`} />;

const Loading = ({ text, height }) => (
  <div className={`flex ${height} items-center justify-center gap-2 text-sm text-[#737873]`}>
    <Loader2 size={18} className="animate-spin" />
    {text}
  </div>
);

const Options = ({ list, empty }) => (
  <>
    {empty && <option value="">{empty}</option>}
    {list.map((o) => {
      const [v, l = v] = [].concat(o);
      return <option key={v} value={v}>{l}</option>;
    })}
  </>
);

function SearchBox({ value, onChange, placeholder, wrapCls = "", inputCls, size = 18 }) {
  return (
    <div className={`relative ${wrapCls}`}>
      <Search size={size} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-[#E6E1D5] text-sm text-[#0F3D3E] placeholder-[#737873] focus:border-[#0F3D3E] focus:outline-none ${inputCls}`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Effacer la recherche"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737873] hover:text-[#0F3D3E]"
        >
          <X size={size - 2} />
        </button>
      )}
    </div>
  );
}

function Modal({ title, subtitle, onClose, closeDisabled, wide, toolbar, footer, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-[#E6E1D5] bg-white shadow-2xl ${
          wide ? "max-h-[90vh] max-w-3xl" : "max-h-[85vh] max-w-2xl"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">{title}</h2>
            <p className="mt-0.5 line-clamp-1 text-xs text-[#737873]">{subtitle}</p>
          </div>
          <button type="button" disabled={closeDisabled} onClick={onClose} aria-label="Fermer" className={closeBtn}>
            <X size={18} />
          </button>
        </div>
        {toolbar}
        <div className={`flex-1 overflow-y-auto p-6 ${wide ? "sm:p-8" : ""}`}>{children}</div>
        <div className="flex flex-wrap justify-end gap-3 border-t border-[#E6E1D5] bg-[#FAF8F5] px-6 py-4">
          {footer || (
            <button type="button" onClick={onClose} className={modalBtn}>Fermer</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Pagination({ currentPage, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;
  const from = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const to = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);
  const bold = (v) => <span className="font-semibold text-[#0F3D3E]">{v}</span>;

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
      <p className="text-sm text-[#737873]">
        Affichage de {bold(from)} à {bold(to)} sur {bold(totalItems)} formations
      </p>
      <nav className="flex items-center gap-1.5" aria-label="Pagination">
        <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} aria-label="Page précédente" className={pageBtn}>
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Précédent</span>
        </button>
        {getPageNumbers(currentPage, totalPages).map((p, idx) =>
          p === "..." ? (
            <span key={`dots-${idx}`} className="px-1.5 text-[#737873]">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === currentPage ? "page" : undefined}
              className={`h-9 min-w-[2.25rem] rounded-xl px-3 text-sm font-medium transition ${
                p === currentPage
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}
            >
              {p}
            </button>
          )
        )}
        <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} aria-label="Page suivante" className={pageBtn}>
          <span className="hidden sm:inline">Suivant</span>
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

function FilterSelect({ value, onChange, label, all, width, Icon, opts }) {
  const select = (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`w-full rounded-xl border text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none ${width} ${
        Icon ? "appearance-none py-2.5 pl-9 pr-8" : "px-3.5 py-2.5"
      } ${value ? activeCls : idleCls}`}
    >
      <Options list={opts} empty={all} />
    </select>
  );
  if (!Icon) return select;
  return (
    <div className="relative w-full sm:w-auto">
      <Icon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]" />
      {select}
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#737873]">▼</span>
    </div>
  );
}

function DateFilter({ inputRef, value, onChange, label }) {
  const open = () => {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === "function") el.showPicker();
    else {
      el.focus();
      el.click();
    }
  };
  const prefix = label[0].toUpperCase() + label.slice(1);

  return (
    <div className="relative w-full sm:w-auto">
      <button
        type="button"
        onClick={open}
        className={`inline-flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition sm:w-44 ${
          value ? activeCls : `${idleCls} hover:bg-[#FAF8F5]`
        }`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Calendar size={15} className="shrink-0 text-[#737873]" />
          <span className="truncate">{value ? `${prefix} : ${formatDate(value)}` : `Date ${label}`}</span>
        </span>
        {value && (
          <span
            role="button"
            tabIndex={0}
            aria-label={`Effacer la date de ${label}`}
            onClick={(e) => { e.stopPropagation(); onChange(""); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); onChange(""); }
            }}
            className="rounded-full p-0.5 text-[#737873] hover:bg-white hover:text-[#0F3D3E]"
          >
            <X size={14} />
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}

function FormationCard({
  f,
  busyFavori,
  busyInscription,
  busyCertificat,
  onFavori,
  onInscription,
  onCertificat,
  onAvis,
  onInscrits,
  onBillet,
  onChat,
  onEdit,
  onDelete,
}) {
  const statut = STATUT_UI[f.statut] || STATUT_UI.en_attente;
  const accepted = f.statut === "acceptee";
  const full = isFull(f);
  const favLabel = f.isFavori ? "Retirer des favoris" : "Ajouter aux favoris";
  const count = `${f.nombreInscrits ?? 0}${f.capaciteMax != null ? `/${f.capaciteMax}` : ""} inscrits`;
  const inscribing = busyInscription === f.id;
  const downloadingCert = busyCertificat === f.id;
  const canView = f.isMine || f.canViewDetails;
  const publicsLabel = formatPublics(f.publicCible);

  return (
    <div className="flex flex-col rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:shadow-md">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {f.isMine ? (
            <Tag cls={statut.cls}>{statut.label}</Tag>
          ) : (
            <Tag cls="inline-flex items-center gap-1 bg-[#F3EFE6] text-[#0F3D3E]">
              <UserCheck size={12} /> Confrère
            </Tag>
          )}
          {f.isInscrit && (
            <Tag cls="inline-flex items-center gap-1 bg-[#0F3D3E] text-white">
              <Check size={12} /> Inscrit
            </Tag>
          )}
          {f.specialite && <Tag cls="bg-[#F3EFE6] text-[#0F3D3E]">{f.specialite}</Tag>}
          {f.niveau && <Tag cls="bg-[#FAF8F5] text-[#737873]">{f.niveau}</Tag>}
        </div>

        {accepted && (
          <button
            type="button"
            disabled={busyFavori === f.id}
            onClick={() => onFavori(f)}
            title={favLabel}
            aria-label={favLabel}
            className={`rounded-full p-2 transition disabled:opacity-50 ${
              f.isFavori
                ? "bg-red-50 text-red-600 hover:bg-red-100"
                : "bg-[#FAF8F5] text-[#737873] hover:bg-[#F3EFE6] hover:text-red-500"
            }`}
          >
            <Heart size={16} className={f.isFavori ? "fill-red-500 text-red-500" : ""} />
          </button>
        )}
      </div>

      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 font-semibold text-[#0F3D3E]">{f.titre}</h3>
        {f.gratuit ? (
          <Tag cls="bg-green-100 text-green-700">Gratuit</Tag>
        ) : (
          <Tag cls="whitespace-nowrap bg-[#FAF8F5] text-[#0F3D3E]">{f.prix} DT</Tag>
        )}
      </div>

      {accepted && (
        <div className="mt-1.5">
          <StarRatingDisplay note={f.moyenneNote} count={f.nombreAvis ?? 0} />
        </div>
      )}

      {!f.isMine && f.createdBy && (
        <p className="mt-1 truncate text-xs text-[#737873]">
          Proposée par : <span className="font-medium text-[#0F3D3E]">{f.createdBy}</span>
        </p>
      )}

      <p className="mt-2 line-clamp-2 text-sm text-[#737873]">{f.description}</p>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#737873]">
        <span className={metaCls}><Clock size={14} /> {f.duree}h</span>
        {f.langue && <span className={metaCls}><Globe size={14} /> {f.langue}</span>}
        {publicsLabel && <span className={metaCls}><UserCheck size={14} /> {publicsLabel}</span>}
        {f.isMine ? (
          <button
            type="button"
            onClick={() => onInscrits(f)}
            className={`${metaCls} underline decoration-dotted underline-offset-2 transition hover:text-[#0F3D3E] ${
              full ? "font-semibold text-red-600" : "font-medium text-[#0F3D3E]"
            }`}
          >
            <Users size={14} />
            {count}
          </button>
        ) : (
          <span className={`${metaCls} ${full ? "font-semibold text-red-600" : ""}`}>
            <Users size={14} />
            {count}
          </span>
        )}
        {f.dateDebut && (
          <span className={metaCls}>
            <Calendar size={14} /> {formatDate(f.dateDebut)}
            {f.dateFin && ` → ${formatDate(f.dateFin)}`}
            {(f.heureDebut || f.heureFin) && ` (${f.heureDebut || "?"}-${f.heureFin || "?"})`}
          </span>
        )}
      </div>

      {f.isMine && f.statut === "refusee" && f.motifRefus && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p className="flex items-center gap-1 font-semibold">
            <AlertCircle size={13} /> Motif du refus :
          </p>
          <p className="mt-1">{f.motifRefus}</p>
        </div>
      )}

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap gap-2 border-t border-[#E6E1D5] pt-4">
          {canView ? (
            <Link to={`/dashboard/medecin/formations/${f.id}`} className={`${cardBtn} border-[#E6E1D5] text-[#0F3D3E] hover:bg-[#FAF8F5]`}>
              <Eye size={14} /> Voir
            </Link>
          ) : (
            <span
              title="Inscrivez-vous pour voir les détails et les avis"
              className={`${cardBtn} cursor-not-allowed border-[#E6E1D5] bg-[#FAF8F5] text-[#737873]`}
            >
              <Lock size={14} /> Détails verrouillés
            </span>
          )}

          {accepted && canView && (
            <CardBtn onClick={() => onAvis(f)} cls="border-amber-200 bg-amber-50/60 text-[#0F3D3E] hover:bg-amber-50">
              <MessageSquare size={14} className="text-amber-500" /> Avis ({f.nombreAvis ?? 0})
            </CardBtn>
          )}

          {!f.isMine && accepted && f.paiementValide && (
            <CardBtn
              onClick={() => onCertificat(f)}
              disabled={downloadingCert}
              cls="border-[#D4AF37] bg-[#FAF8F5] text-[#0F3D3E] hover:bg-[#F3EFE6] disabled:opacity-50"
            >
              {downloadingCert ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <><Award size={14} className="text-[#D4AF37]" /> Certificat PDF</>
              )}
            </CardBtn>
          )}

          {!f.isMine && f.isInscrit && !f.paiementValide && (
            <p className="w-full text-xs text-amber-700">Paiement en attente. Référence : {f.paiement?.reference}{f.paiement?.methode === "virement" && f.rib && <span className="block break-all">RIB : {f.rib}</span>}</p>
          )}

          {accepted && (f.isMine || f.paiementValide) && (
            <CardBtn onClick={() => onChat(f)} cls="border-[#0F3D3E] text-[#0F3D3E] hover:bg-[#F3EFE6]">
              <MessageSquare size={14} /> Chat du groupe
            </CardBtn>
          )}

          {!f.isMine && aUnBillet(f) && (
            <CardBtn onClick={() => onBillet(f)} cls="border-[#0F3D3E] text-[#0F3D3E] hover:bg-[#F3EFE6]">
              Mon billet
            </CardBtn>
          )}

          {!f.isMine && accepted && (
            <CardBtn
              onClick={() => onInscription(f)}
              disabled={inscribing}
              cls={`disabled:cursor-not-allowed disabled:opacity-50 ${
                f.isInscrit
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  : full
                    ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    : "border-[#0F3D3E] bg-[#0F3D3E] text-white hover:bg-[#082829]"
              }`}
            >
              {inscribing ? (
                <Loader2 size={14} className="animate-spin" />
              ) : f.isInscrit ? (
                <><CheckCircle2 size={14} /> Inscrit (Annuler)</>
              ) : full ? (
                <>
                  <Clock size={14} />
                  {f.positionListeAttente
                    ? `Quitter la liste d'attente (n°${f.positionListeAttente})`
                    : "S'inscrire en liste d'attente"}
                </>
              ) : (
                <><UserPlus size={14} /> S'inscrire</>
              )}
            </CardBtn>
          )}

          {f.isMine && (
            <>
              <CardBtn onClick={() => onInscrits(f)} cls="border-[#0F3D3E]/20 bg-[#F3EFE6]/60 text-[#0F3D3E] hover:bg-[#F3EFE6]">
                <Users size={14} /> Inscrits ({f.nombreInscrits ?? 0})
              </CardBtn>
              <CardBtn onClick={() => onEdit(f)} cls="border-[#E6E1D5] text-[#0F3D3E] hover:bg-[#FAF8F5]">
                <Pencil size={14} /> Modifier
              </CardBtn>
              <CardBtn onClick={() => onDelete(f)} cls="border-red-200 text-red-600 hover:bg-red-50">
                <Trash2 size={14} /> Supprimer
              </CardBtn>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MesFormations() {
  const [formations, setFormations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [activeTab, setActiveTab] = useState("toutes");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [busyFavori, setBusyFavori] = useState(null);
  const [busyInscription, setBusyInscription] = useState(null);
  const [paiementFormation, setPaiementFormation] = useState(null);
  const [billet, setBillet] = useState(null);
  const [chat, setChat] = useState(null);
  const [busyCertificat, setBusyCertificat] = useState(null);

  const [del, setDel] = useState(null);
  const [edit, setEdit] = useState(null);
  const [ins, setIns] = useState(null);
  const [busyPaiement, setBusyPaiement] = useState(null);
  const [avisFormation, setAvisFormation] = useState(null);

  const dateRefs = { dateDebut: useRef(null), dateFin: useRef(null) };
  const patchDel = patch(setDel);
  const patchEdit = patch(setEdit);
  const patchIns = patch(setIns);

  useEffect(() => {
    let cancelled = false;
    fetchFormations()
      .then((data) => !cancelled && setFormations(data))
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError(err.message);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  // Affiche l'avis et le chat dès que le paiement est confirmé, sans recharger la page
  const attentePaiement = formations.some((f) => f.isInscrit && !f.paiementValide);
  useEffect(() => {
    if (!attentePaiement) return;
    let actif = true;
    const actualiser = () =>
      fetchFormations()
        .then((data) => actif && setFormations(data))
        .catch(console.error);
    const minuteur = setInterval(actualiser, 10000);
    window.addEventListener("focus", actualiser);
    return () => {
      actif = false;
      clearInterval(minuteur);
      window.removeEventListener("focus", actualiser);
    };
  }, [attentePaiement]);

  const syncFormation = (updated) => {
    setFormations((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    setAvisFormation((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  };

  const setFilter = (key) => (value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const changeTab = (key) => {
    setPage(1);
    setActiveTab(key);
  };

  const resetAllFilters = () => {
    setPage(1);
    setActiveTab("toutes");
    setFilters(INITIAL_FILTERS);
  };

  const changePage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openInscrits = async (formation) => {
    setIns({
      formation,
      list: Array.isArray(formation.inscritsDetails) ? formation.inscritsDetails : [],
      loading: true,
      error: null,
      search: "",
    });
    try {
      const res = await api(`${API}/${formation.id}/inscrits`, {
        msgs: { 403: "Accès réservé au créateur de la formation.", 404: "Formation introuvable." },
        fallback: "Erreur lors du chargement de la liste des inscrits.",
      });
      const data = await res.json();
      patchIns({ list: Array.isArray(data.inscrits) ? data.inscrits : [] });
    } catch (err) {
      patchIns({ error: err.message });
    } finally {
      patchIns({ loading: false });
    }
  };

  const openEdit = async (formation) => {
    setEdit({ formation, form: toEditForm(formation), loading: true, saving: false, error: null, failed: false });
    try {
      const res = await api(`${API}/${formation.id}`, {
        msgs: { 404: "Formation introuvable." },
        fallback: "Erreur lors du chargement de la formation.",
      });
      patchEdit({ form: toEditForm(await res.json()) });
    } catch (err) {
      patchEdit({ error: err.message, failed: true });
    } finally {
      patchEdit({ loading: false });
    }
  };

  const closeEdit = () => !edit.saving && setEdit(null);

  const handleEditChange = ({ target: { name, value, type, checked } }) =>
    setEdit((prev) => ({
      ...prev,
      form: {
        ...prev.form,
        [name]: type === "checkbox" ? checked : value,
        ...(name === "gratuit" && checked ? { prix: "", rib: "" } : {}),
      },
    }));

  const toggleEditPublicCible = (item) =>
    setEdit((prev) => {
      const current = prev.form.publicCible;
      const exists = current.includes(item);
      return {
        ...prev,
        form: {
          ...prev.form,
          publicCible: exists ? current.filter((v) => v !== item) : [...current, item],
        },
      };
    });

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const { formation, form } = edit;
    const { dateDebut, dateFin, heureDebut, heureFin } = form;

    if (!form.publicCible || form.publicCible.length === 0) {
      return patchEdit({ error: "Veuillez sélectionner au moins un public cible." });
    }
    if (dateDebut && dateFin && dateFin < dateDebut) {
      return patchEdit({ error: "La date de fin ne peut pas être antérieure à la date de début." });
    }
    const duree = calculerDuree(form);
    if (duree === "") {
      return patchEdit({ error: "Vérifiez les dates et les heures : la fin doit être après le début." });
    }

    const rib = (form.rib || "").replace(/\s/g, "");
    if (!form.gratuit && rib && !/^\d{20}$/.test(rib)) {
      return patchEdit({ error: "Le RIB doit contenir exactement 20 chiffres." });
    }

    patchEdit({ error: null, saving: true });
    try {
      await api(`${API}/${formation.id}`, {
        method: "PUT",
        body: {
          titre: form.titre.trim(),
          description: form.description.trim(),
          specialite: form.specialite || null,
          niveau: form.niveau || null,
          langue: form.langue || "Français",
          publicCible: form.publicCible,
          programme: trimOrNull(form.programme),
          duree,
          capaciteMax: form.capaciteMax !== "" ? Number(form.capaciteMax) : null,
          dateDebut: dateDebut || null,
          dateFin: dateFin || null,
          heureDebut: heureDebut || null,
          heureFin: heureFin || null,
          prix: form.gratuit ? 0 : Number(form.prix || 0),
          gratuit: form.gratuit,
          rib: form.gratuit ? "" : rib,
          objectifs: trimOrNull(form.objectifs),
        },
        msgs: { 401: AUTH_MSG, 403: "Vous ne pouvez pas modifier cette formation.", 404: "Formation introuvable." },
        fallback: "Erreur lors de la modification.",
        parse: true,
      });
      setFormations(await fetchFormations());
      setEdit(null);
    } catch (err) {
      patchEdit({ error: err.message });
    } finally {
      patchEdit({ saving: false });
    }
  };

  const toggleFavori = async (f) => {
    if (busyFavori || f.statut !== "acceptee") return;
    setBusyFavori(f.id);
    try {
      const res = await api(`${API}/${f.id}/favori`, { method: "POST", fallback: "Impossible de mettre à jour les favoris." });
      syncFormation(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setBusyFavori(null);
    }
  };

  const confirmerInscription = async (payload) => {
    const res = await api(`${API}/${paiementFormation.id}/inscription`, {
      method: "POST",
      body: payload,
      fallback: "Impossible de finaliser l'inscription.",
      parse: true,
    });
    const data = await res.json();
    syncFormation(data);
    setPaiementFormation(null);
    if (aUnBillet(data)) setBillet(data);
  };

  const validerPaiement = async (email) => {
    if (busyPaiement) return;
    if (!window.confirm(`Confirmez-vous avoir reçu le paiement de ${email} ?`)) return;
    setBusyPaiement(email);
    try {
      const res = await api(`${API}/${ins.formation.id}/paiement`, {
        method: "PATCH",
        body: { email },
        fallback: "Impossible de confirmer le paiement.",
        parse: true,
      });
      const data = await res.json();
      patchIns({ list: data.inscrits });
      syncFormation({ ...ins.formation, inscritsDetails: data.inscrits });
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyPaiement(null);
    }
  };

  const toggleInscription = async (f) => {
    if (busyInscription || f.isMine || f.statut !== "acceptee") return;
    const already = Boolean(f.isInscrit);
    if (!already && isFull(f)) {
      setBusyInscription(f.id);
      try {
        const res = await api(`${API}/${f.id}/liste-attente`, {
          method: f.positionListeAttente ? "DELETE" : "POST",
          fallback: "Impossible de mettre à jour la liste d'attente.",
          parse: true,
        });
        syncFormation(await res.json());
      } catch (err) {
        console.error(err);
        alert(err.message);
      } finally {
        setBusyInscription(null);
      }
      return;
    }
    if (!already && !f.gratuit && Number(f.prix) > 0 && f.paiement?.statut !== "paye") return setPaiementFormation(f);

    setBusyInscription(f.id);
    try {
      const res = await api(`${API}/${f.id}/inscription`, {
        method: already ? "DELETE" : "POST",
        fallback: already ? "Impossible d'annuler votre inscription." : "Impossible de finaliser l'inscription.",
        parse: true,
      });
      syncFormation(await res.json());
    } catch (err) {
      console.error(err);
      alert(err.message);
    } finally {
      setBusyInscription(null);
    }
  };

  const handleDownloadCertificat = async (f) => {
    if (busyCertificat || !f.isInscrit) return;
    setBusyCertificat(f.id);
    try {
      await downloadCertificatPdf(f);
    } catch (err) {
      console.error(err);
      alert(err.message);
    } finally {
      setBusyCertificat(null);
    }
  };

  const confirmDelete = async () => {
    const { item } = del;
    patchDel({ busy: true, error: null });
    try {
      await api(`${API}/${item.id}`, {
        method: "DELETE",
        msgs: { 401: AUTH_MSG, 403: "Vous ne pouvez pas supprimer cette formation.", 404: "Formation introuvable." },
        fallback: "Erreur lors de la suppression.",
      });
      setFormations((prev) => prev.filter((f) => f.id !== item.id));
      setDel(null);
    } catch (err) {
      patchDel({ error: err.message });
    } finally {
      patchDel({ busy: false });
    }
  };

  const { search, statut, specialite, niveau, langue, publicCible, sort, dateDebut, dateFin } = filters;
  const q = search.trim().toLowerCase();
  const tabTest = TABS.find((t) => t.key === activeTab).test;
  const unique = (fn) => [...new Set(formations.map(fn).filter(Boolean))];
  const orDefault = (list, def) => (list.length ? list : def);

  const filtered = formations.filter((f) => {
    const d1 = toYMD(f.dateDebut);
    const d2 = toYMD(f.dateFin);
    const publics = normalizePublics(f.publicCible);
    const publicsText = publics.join(", ");
    return (
      tabTest(f) &&
      (!q || [f.titre, f.specialite, publicsText].some((v) => v?.toLowerCase().includes(q))) &&
      (!statut || (f.statut || "en_attente") === statut) &&
      (!specialite || f.specialite === specialite) &&
      (!niveau || f.niveau === niveau) &&
      (!langue || f.langue === langue) &&
      (!publicCible || publics.includes(publicCible)) &&
      !(sort === "gratuit" && !f.gratuit) &&
      !(["payant_asc", "payant_desc"].includes(sort) && f.gratuit) &&
      (!dateDebut || (d1 && d1 >= dateDebut)) &&
      (!dateFin || (d2 && d2 <= dateFin))
    );
  });

  const num = (v) => Number(v) || 0;
  const time = (d) => (d ? new Date(d).getTime() : 0);
  const cmp = (a, b) => (a || "").localeCompare(b || "", "fr", { sensitivity: "base" });

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case "note_desc": return num(b.moyenneNote) - num(a.moyenneNote);
      case "payant_asc": return num(a.prix) - num(b.prix);
      case "payant_desc": return num(b.prix) - num(a.prix);
      case "niveau_asc": return (NIVEAUX_ORDRE[a.niveau] || 99) - (NIVEAUX_ORDRE[b.niveau] || 99);
      case "niveau_desc": return (NIVEAUX_ORDRE[b.niveau] || 0) - (NIVEAUX_ORDRE[a.niveau] || 0);
      case "publicCible_asc": return cmp(formatPublics(a.publicCible), formatPublics(b.publicCible));
      case "publicCible_desc": return cmp(formatPublics(b.publicCible), formatPublics(a.publicCible));
      default: break;
    }
    const [key, dir] = sort.split("_");
    if (TEXT_SORTS.includes(key) && (dir === "asc" || dir === "desc")) {
      return dir === "asc" ? cmp(a[key], b[key]) : cmp(b[key], a[key]);
    }
    if (dateDebut) return time(a.dateDebut) - time(b.dateDebut);
    if (dateFin) return time(a.dateFin) - time(b.dateFin);
    return 0;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visible = sorted.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);
  const hasActiveFilter = activeTab !== "toutes" || Object.values(filters).some(Boolean);

  const selects = [
    { key: "statut", label: "Filtrer par statut", all: "Statut : Tous", width: "sm:w-44", Icon: Filter,
      opts: [["acceptee", "Acceptée"], ["en_attente", "En attente"], ["refusee", "Refusée"]] },
    { key: "specialite", label: "Filtrer par spécialité", all: "Spécialité : Toutes", width: "sm:w-48", opts: SPECIALITES },
    { key: "niveau", label: "Filtrer par niveau", all: "Niveau : Tous", width: "sm:w-44",
      opts: orDefault(unique((f) => f.niveau), NIVEAUX) },
    { key: "langue", label: "Filtrer par langue", all: "Langue : Toutes", width: "sm:w-44",
      opts: orDefault(unique((f) => f.langue), LANGUES) },
    { key: "publicCible", label: "Filtrer par public cible", all: "Public cible : Tous", width: "sm:w-52",
      opts: PUBLICS_CIBLES },
    { key: "sort", label: "Trier les formations", width: "sm:w-56", Icon: ArrowUpDown, opts: SORT_OPTIONS },
  ];

  const iq = ins?.search.trim().toLowerCase();
  const filteredInscrits = (ins?.list || []).filter(
    (p) => !iq || ["email", "nom", "prenom", "profil"].some((k) => p[k]?.toLowerCase().includes(iq))
  );

  const field = (name, label, { as: As = "input", ...props } = {}) => (
    <div>
      <label className={labelClass}>{label}</label>
      <As name={name} value={edit.form[name]} onChange={handleEditChange} className={inputClass} {...props} />
    </div>
  );

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-[#737873]">Chargement des formations...</div>;
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Formations médicales</h1>
            <p className="text-sm text-[#737873]">
              Gérez vos propres formations et inscrivez-vous à celles validées de vos confrères
            </p>
          </div>
          <Link
            to="/dashboard/medecin/formations/ajouter"
            className="inline-flex items-center gap-2 rounded-xl border border-[#0F3D3E] bg-white px-5 py-3 text-sm font-semibold text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6]"
          >
            <Plus size={18} />
            Nouvelle formation
          </Link>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {[[false, "Liste des formations"], [true, "Mon calendrier"]].map(([val, label]) => (
            <button key={label} type="button" onClick={() => setShowCalendar(val)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                showCalendar === val
                  ? "bg-[#0F3D3E] text-white shadow-sm"
                  : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
              }`}>
              {label}
            </button>
          ))}
        </div>

        {!showCalendar && !error && formations.length > 0 && (
          <>
            <div className="mb-6 flex flex-wrap gap-2 border-b border-[#E6E1D5] pb-4">
              {TABS.map(({ key, label, test, Icon, on, off }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => changeTab(key)}
                  className={`rounded-xl px-4 py-2 text-sm font-medium transition ${Icon ? "inline-flex items-center gap-1.5" : ""} ${
                    activeTab === key
                      ? "bg-[#0F3D3E] text-white shadow-sm"
                      : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#F3EFE6]"
                  }`}
                >
                  {Icon && <Icon size={15} className={activeTab === key ? on : off} />}
                  {label} ({formations.filter(test).length})
                </button>
              ))}
            </div>

            <div className="mb-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <SearchBox
                value={search}
                onChange={setFilter("search")}
                placeholder="Rechercher par titre, spécialité, public..."
                wrapCls="w-full xl:max-w-xs"
                inputCls="bg-white py-2.5 pl-10 pr-10 shadow-sm transition"
              />

              <div className="flex flex-wrap items-center gap-3">
                {selects.filter((s) => s.opts.length > 0).map(({ key, ...s }) => (
                  <FilterSelect key={key} value={filters[key]} onChange={setFilter(key)} {...s} />
                ))}

                {[["dateDebut", "début"], ["dateFin", "fin"]].map(([key, label]) => (
                  <DateFilter key={key} inputRef={dateRefs[key]} value={filters[key]} onChange={setFilter(key)} label={label} />
                ))}

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-medium text-[#737873] transition hover:bg-[#F3EFE6] hover:text-[#0F3D3E]"
                  >
                    <X size={15} />
                    Réinitialiser
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {error && <div className={`mb-6 ${errBox}`}>{error}</div>}

        {showCalendar ? (
          !error && <CalendrierFormations formations={formations} />
        ) : !error && formations.length === 0 ? (
          <div className={emptyBox}>
            <BookOpen className="mx-auto h-12 w-12 text-[#D4AF37]" />
            <p className="mt-4 text-[#737873]">Aucune formation pour le moment</p>
            <Link to="/dashboard/medecin/formations/ajouter" className="mt-4 inline-block text-sm font-semibold text-[#0F3D3E] hover:underline">
              Créer votre première formation →
            </Link>
          </div>
        ) : !error && sorted.length === 0 ? (
          <div className={emptyBox}>
            <Filter className="mx-auto h-10 w-10 text-[#737873]" />
            <p className="mt-4 text-[#737873]">Aucune formation trouvée avec les critères sélectionnés.</p>
            {hasActiveFilter && (
              <button type="button" onClick={resetAllFilters} className="mt-3 text-sm font-semibold text-[#0F3D3E] hover:underline">
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2">
              {visible.map((f) => (
                <FormationCard
                  key={f.id}
                  f={f}
                  busyFavori={busyFavori}
                  busyInscription={busyInscription}
                  busyCertificat={busyCertificat}
                  onFavori={toggleFavori}
                  onInscription={toggleInscription}
                  onCertificat={handleDownloadCertificat}
                  onAvis={setAvisFormation}
                  onInscrits={openInscrits}
                  onBillet={setBillet}
                  onChat={setChat}
                  onEdit={openEdit}
                  onDelete={(item) => setDel({ item, busy: false, error: null })}
                />
              ))}
            </div>
            <Pagination currentPage={safePage} totalPages={totalPages} totalItems={sorted.length} onPageChange={changePage} />
          </>
        )}
      </div>

      {avisFormation && (
        <Modal title="Notes & Avis" subtitle={avisFormation.titre} onClose={() => setAvisFormation(null)}>
          <FormationAvisSection formation={avisFormation} onFormationUpdated={syncFormation} />
          <ModerationAvis formation={avisFormation} onFormationUpdated={syncFormation} />
        </Modal>
      )}

      {ins && (
        <Modal
          title="Liste des inscrits"
          onClose={() => setIns(null)}
          subtitle={
            <>
              {ins.formation.titre} •{" "}
              <span className="font-semibold text-[#0F3D3E]">
                {ins.formation.capaciteMax != null
                  ? `${ins.list.length} / ${ins.formation.capaciteMax} places`
                  : `${ins.list.length} inscrit(s)`}
              </span>
            </>
          }
          toolbar={
            !ins.loading && !ins.error && ins.list.length > 0 && (
              <div className="border-b border-[#E6E1D5] bg-white px-6 py-3">
                <SearchBox
                  value={ins.search}
                  onChange={(v) => patchIns({ search: v })}
                  placeholder="Rechercher un participant par nom, email ou profil..."
                  size={16}
                  inputCls="bg-[#FAF8F5] py-2 pl-9 pr-9 focus:bg-white"
                />
              </div>
            )
          }
        >
          {ins.loading ? (
            <Loading height="h-40" text="Chargement de la liste des inscrits..." />
          ) : ins.error ? (
            <div className={errBox}>{ins.error}</div>
          ) : ins.list.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-[#FAF8F5] py-12 text-center">
              <Users className="mx-auto h-10 w-10 text-[#737873]" />
              <p className="mt-3 text-sm font-medium text-[#0F3D3E]">Aucun inscrit pour le moment</p>
              <p className="mt-1 text-xs text-[#737873]">
                Les participants apparaîtront ici dès leur inscription à votre formation.
              </p>
            </div>
          ) : filteredInscrits.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#737873]">Aucun inscrit ne correspond à votre recherche.</p>
          ) : (
            <ul className="divide-y divide-[#E6E1D5] rounded-xl border border-[#E6E1D5] bg-white">
              {filteredInscrits.map((p, i) => {
                const fullName = `${p.prenom || ""} ${p.nom || ""}`.trim();
                return (
                  <li
                    key={p.email || i}
                    className="flex flex-col justify-between gap-3 px-4 py-3.5 transition hover:bg-[#FAF8F5] sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-sm font-semibold text-white">
                        {(fullName || p.email || "?").charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F3D3E]">{fullName || p.email}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#737873]">
                          <Mail size={12} className="shrink-0" />
                          <span className="truncate">{p.email}</span>
                        </p>
                      </div>
                    </div>
                    <span className={`self-start rounded-full px-3 py-1 text-xs font-medium sm:self-center ${PROFIL_CLS[p.profil] || "bg-gray-100 text-gray-700"}`}>
                      {p.profil}
                    </span>
                    {p.paiement && (
                      <div className="flex items-center gap-2 text-xs text-[#737873]">
                        <span>
                          {{ espece: "Espèces", carte: "Carte", virement: "Virement" }[p.paiement.methode]}, {p.paiement.montant} DT, {p.paiement.reference}
                        </span>
                        {p.paiement.statut === "paye" ? (
                          <span className="font-semibold text-emerald-700">Payé</span>
                        ) : (
                          <button type="button" disabled={Boolean(busyPaiement)} onClick={() => validerPaiement(p.email)} className="rounded-lg bg-[#0F3D3E] px-3 py-1.5 font-semibold text-white disabled:opacity-60">
                            {busyPaiement === p.email ? "Confirmation..." : "Confirmer le paiement"}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Modal>
      )}

      {chat && <ChatFormationModal formation={chat} onClose={() => setChat(null)} />}

      {billet && <QrBilletFormationModal formation={billet} onClose={() => setBillet(null)} />}

      {paiementFormation && (
        <PaiementModal formation={paiementFormation} onClose={() => setPaiementFormation(null)} onConfirm={confirmerInscription} />
      )}

      {edit && (
        <Modal
          wide
          title="Modifier la formation"
          subtitle="Après modification, la formation sera de nouveau soumise à validation"
          onClose={closeEdit}
          closeDisabled={edit.saving}
          footer={
            <>
              <button type="button" disabled={edit.saving} onClick={closeEdit} className={modalBtn}>
                Annuler
              </button>
              {!edit.loading && !edit.failed && (
                <button
                  type="submit"
                  form="edit-formation-form"
                  disabled={edit.saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829] disabled:opacity-60"
                >
                  {edit.saving ? (
                    <><Loader2 size={18} className="animate-spin" /> Enregistrement...</>
                  ) : (
                    <><Save size={18} /> Enregistrer les modifications</>
                  )}
                </button>
              )}
            </>
          }
        >
          {edit.loading ? (
            <Loading height="h-48" text="Chargement des détails de la formation..." />
          ) : edit.failed ? (
            <div className={errBox}>{edit.error}</div>
          ) : (
            <form id="edit-formation-form" onSubmit={handleEditSubmit} className="space-y-6">
              {edit.error && <div className={errBox}>{edit.error}</div>}

              {field("titre", "Titre de la formation *", { type: "text", required: true, placeholder: "Ex: Gestes d'urgence et réanimation cardio-pulmonaire" })}

              <div className="grid gap-6 sm:grid-cols-3">
                {field("specialite", "Spécialité", { as: "select", children: <Options list={SPECIALITES} empty="Sélectionner..." /> })}
                {field("niveau", "Niveau", { as: "select", children: <Options list={NIVEAUX} empty="Sélectionner..." /> })}
                {field("langue", "Langue", { as: "select", children: <Options list={LANGUES} /> })}
              </div>

              <div>
                <label className="mb-2 flex items-center gap-1.5 text-sm font-medium text-[#0F3D3E]">
                  <Users size={15} className="text-[#0F3D3E]" />
                  <span>Publics cibles * (plusieurs choix possibles)</span>
                </label>
                <div
                  role="group"
                  aria-label="Publics cibles"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-5 py-3"
                >
                  {PUBLICS_CIBLES.map((item) => {
                    const selected = edit.form.publicCible.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleEditPublicCible(item)}
                        aria-pressed={selected}
                        className={`rounded-full px-4 py-1.5 text-sm transition ${
                          selected
                            ? "bg-[#0F3D3E] font-medium text-white shadow-sm"
                            : "font-normal text-[#1E2320] hover:bg-[#F3EFE6] hover:text-[#0F3D3E]"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              {field("description", "Description *", { as: "textarea", rows: 4, required: true, placeholder: "Décrivez le contenu de la formation..." })}
              {field("programme", "Programme détaillé", { as: "textarea", rows: 5, placeholder: "Module 1 : ...\nModule 2 : ..." })}

              <div className={grid2}>
                {field("duree", "Durée (heures)", {
                  type: "number", readOnly: true, value: calculerDuree(edit.form),
                  title: "Calculée automatiquement : nombre de jours × heures par jour", placeholder: "Remplissez les dates et les heures",
                })}
                {field("capaciteMax", "Capacité maximale (places)", { type: "number", min: "1", placeholder: "Ex: 30" })}
              </div>

              <div className={grid2}>
                {field("dateDebut", "Date de début *", { required: true, type: "date" })}
                {field("dateFin", "Date de fin *", { required: true, type: "date", min: edit.form.dateDebut || undefined })}
              </div>

              <div className={grid2}>
                {field("heureDebut", "Heure de début *", { required: true, type: "time" })}
                {field("heureFin", "Heure de fin *", { required: true, type: "time" })}
              </div>

              <div className={grid2}>
                {field("prix", "Prix (DT)", { type: "number", min: "0", step: "0.01", disabled: edit.form.gratuit, placeholder: "0.00" })}
                <div className="flex items-end">
                  <label className="flex cursor-pointer select-none items-center gap-3">
                    <input
                      type="checkbox"
                      name="gratuit"
                      checked={edit.form.gratuit}
                      onChange={handleEditChange}
                      className="h-5 w-5 rounded border-[#E6E1D5] text-[#0F3D3E] focus:ring-[#0F3D3E]"
                    />
                    <span className="text-sm font-medium text-[#0F3D3E]">Formation gratuite</span>
                  </label>
                </div>
              </div>

              {!edit.form.gratuit &&
                field("rib", "RIB bancaire (pour le virement)", { type: "text", inputMode: "numeric", maxLength: 30, placeholder: "20 chiffres" })}

              {field("objectifs", "Objectifs pédagogiques", { as: "textarea", rows: 3, placeholder: "Ce que l'étudiant saura faire à la fin de la formation..." })}
            </form>
          )}
        </Modal>
      )}

      {del && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="font-semibold text-[#0F3D3E]">Supprimer la formation ?</h2>
                <p className="mt-1 text-sm text-[#737873]">
                  « {del.item.titre} » sera définitivement supprimée. Cette action est irréversible.
                </p>
              </div>
            </div>

            {del.error && <div className={`mt-4 ${errBox}`}>{del.error}</div>}

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" disabled={del.busy} onClick={() => setDel(null)} className={`${modalBtn} px-5`}>
                Annuler
              </button>
              <button
                type="button"
                disabled={del.busy}
                onClick={confirmDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {del.busy ? (
                  <><Loader2 size={16} className="animate-spin" /> Suppression...</>
                ) : (
                  "Supprimer"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}