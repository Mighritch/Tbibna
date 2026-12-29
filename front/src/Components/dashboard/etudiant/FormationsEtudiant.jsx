import { useEffect, useRef, useState } from "react";
import {
  BookOpen, Clock, Eye, Calendar, Search, X, ArrowUpDown, Filter, CheckCircle2, Target, User, UserCheck,
  Heart, ChevronLeft, ChevronRight, Stethoscope, GraduationCap, Globe, Users, ListOrdered, UserPlus, Loader2, Check, Lock, Award
} from "lucide-react";
import FormationAvisSection, { StarRatingDisplay } from "../shared/FormationAvisSection";
import CalendrierFormations from "../shared/CalendrierFormations";
import PaiementModal from "../shared/PaiementModal";
import ChatFormationModal from "../shared/ChatFormationModal";
import QrBilletFormationModal, { aUnBillet } from "../shared/QrBilletFormationModal";

const API = "http://localhost:8000/api/formations";
const ITEMS_PER_PAGE = 4;

const SPECIALITES = [
  "Premiers secours", "Simulation médicale", "Anatomie", "Cardiologie", "Chirurgie", "Pédiatrie",
  "Dermatologie", "Neurologie", "Médecine générale", "Santé publique", "Hygiène hospitalière",
  "Nutrition", "Secourisme", "Radiologie", "Pharmacie", "Santé mentale", "Gynécologie",
  "Ophtalmologie", "Médecine d'urgence", "Biologie médicale",
];

const PUBLICS_CIBLES = [
  "Étudiants en médecine",
  "Médecins généralistes",
  "Médecins spécialistes",
];

const NIVEAUX_ORDRE = { "Débutant": 1, "Intermédiaire": 2, "Avancé": 3 };

const SORT_OPTIONS = [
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

const INITIAL_FILTERS = {
  search: "", specialite: "", niveau: "", langue: "", publicCible: "",
  sortBy: "", dateDebut: "", dateFin: "", onlyFavoris: false, onlyInscrits: false,
};

const formatDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : null);

const normalizePublics = (v) =>
  Array.isArray(v)
    ? v.filter(Boolean)
    : typeof v === "string" && v.trim()
      ? v.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

const formatPublics = (v) => normalizePublics(v).join(", ");

const toYMD = (d) => {
  if (!d) return null;
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

const isFull = (f) => f.capaciteMax != null && f.nombreInscrits >= f.capaciteMax;

const request = (path, method = "GET") =>
  fetch(`${API}${path}`, { method, credentials: "include", headers: { Accept: "application/json" } });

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
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  const pages = [1];
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
};

const getPrix = (f) => Number(f.prix) || 0;
const getTime = (d) => (d ? new Date(d).getTime() : 0);
const compareText = (a, b) => (a || "").localeCompare(b || "", "fr", { sensitivity: "base" });

const SORTERS = {
  note_desc: (a, b) => (Number(b.moyenneNote) || 0) - (Number(a.moyenneNote) || 0),
  payant_asc: (a, b) => getPrix(a) - getPrix(b),
  payant_desc: (a, b) => getPrix(b) - getPrix(a),
  niveau_asc: (a, b) => (NIVEAUX_ORDRE[a.niveau] || 99) - (NIVEAUX_ORDRE[b.niveau] || 99),
  niveau_desc: (a, b) => (NIVEAUX_ORDRE[b.niveau] || 0) - (NIVEAUX_ORDRE[a.niveau] || 0),
  publicCible_asc: (a, b) => compareText(formatPublics(a.publicCible), formatPublics(b.publicCible)),
  publicCible_desc: (a, b) => compareText(formatPublics(b.publicCible), formatPublics(a.publicCible)),
};
["specialite", "langue"].forEach((k) => {
  SORTERS[`${k}_asc`] = (a, b) => compareText(a[k], b[k]);
  SORTERS[`${k}_desc`] = (a, b) => compareText(b[k], a[k]);
});

const BTN_BASE = "rounded-xl border border-[#E6E1D5] bg-white text-sm font-medium text-[#0F3D3E] shadow-sm transition hover:bg-[#F3EFE6]";

function Pagination({ currentPage, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;
  const from = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const to = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);
  const strong = (v) => <span className="font-semibold text-[#0F3D3E]">{v}</span>;
  const navCls = `inline-flex items-center gap-1 px-3 py-2 ${BTN_BASE} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white`;

  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
      <p className="text-sm text-[#737873]">
        Affichage de {strong(from)} à {strong(to)} sur {strong(totalItems)} formations
      </p>

      <nav className="flex items-center gap-1.5" aria-label="Pagination">
        <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}
          aria-label="Page précédente" className={navCls}>
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Précédent</span>
        </button>

        {getPageNumbers(currentPage, totalPages).map((p, idx) =>
          p === "..." ? (
            <span key={`dots-${idx}`} className="px-1.5 text-[#737873]">…</span>
          ) : (
            <button key={p} type="button" onClick={() => onPageChange(p)}
              aria-current={p === currentPage ? "page" : undefined}
              className={`h-9 min-w-[2.25rem] px-3 ${
                p === currentPage
                  ? "rounded-xl bg-[#0F3D3E] text-sm font-medium text-white shadow-sm"
                  : BTN_BASE
              }`}>
              {p}
            </button>
          )
        )}

        <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}
          aria-label="Page suivante" className={navCls}>
          <span className="hidden sm:inline">Suivant</span>
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

function PriceBadge({ f }) {
  return f.gratuit ? (
    <span className="rounded-full bg-[#EBF3F0] px-2.5 py-0.5 text-xs font-semibold text-[#2A6B59]">Gratuit</span>
  ) : (
    <span className="whitespace-nowrap rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-semibold text-[#0F3D3E]">
      {f.prix} DT
    </span>
  );
}

function FilterSelect({ value, onChange, label, allLabel, options, width }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none ${width} ${
        value ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]" : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
      }`}
    >
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
}

function FilterToggle({ active, onClick, icon: Icon, label, count, activeCls, activeCountCls, activeIconCls, idleIconCls }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition sm:w-auto ${
        active ? activeCls : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
      }`}
    >
      <Icon size={15} className={active ? activeIconCls : idleIconCls} />
      <span>{label}</span>
      <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${active ? activeCountCls : "bg-[#FAF8F5] text-[#737873]"}`}>
        {count}
      </span>
    </button>
  );
}

function DateFilter({ prefix, placeholder, value, onChange }) {
  const inputRef = useRef(null);

  const openCalendar = () => {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === "function") el.showPicker();
    else {
      el.focus();
      el.click();
    }
  };

  return (
    <div className="relative w-full sm:w-auto">
      <button
        type="button"
        onClick={openCalendar}
        className={`inline-flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition sm:w-44 ${
          value
            ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
            : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
        }`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Calendar size={15} className="shrink-0 text-[#737873]" />
          <span className="truncate">{value ? `${prefix} : ${formatDate(value)}` : placeholder}</span>
        </span>
        {value && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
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

function InscriptionButton({ f, busy, onClick, variant }) {
  const card = variant === "card";
  const complet = isFull(f);
  let cls, content;

  if (f.isInscrit) {
    cls = card
      ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-red-50 hover:border-red-200 hover:text-red-600"
      : "border border-red-200 bg-red-50 text-red-600 hover:bg-red-100";
    content = card ? <><CheckCircle2 size={15} /> Inscrit (Annuler)</> : "Se désinscrire";
  } else if (complet) {
    cls = "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100";
    content = (
      <>
        <Clock size={card ? 15 : 16} />
        {f.positionListeAttente
          ? `Quitter la liste d'attente (n°${f.positionListeAttente})`
          : "S'inscrire en liste d'attente"}
      </>
    );
  } else {
    cls = "bg-[#0F3D3E] text-white hover:bg-[#082829]";
    content = (
      <>
        <UserPlus size={card ? 15 : 16} /> {card ? "S'inscrire" : "S'inscrire à cette formation"}
      </>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        card ? "flex-1 px-4 py-2.5 text-xs" : "gap-2 px-5 py-2.5 text-sm"
      } ${cls}`}
    >
      {busy ? <Loader2 size={card ? 15 : 16} className="animate-spin" /> : content}
    </button>
  );
}

function FormationCard({ f, busyFavori, busyInscription, busyCertificat, onFavori, onInscription, onCertificat, onDetails, onBillet, onChat }) {
  const complet = isFull(f);
  const favLabel = f.isFavori ? "Retirer des favoris" : "Ajouter aux favoris";
  const publicsLabel = formatPublics(f.publicCible);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
              <CheckCircle2 size={12} /> Validée
            </span>
            {f.isInscrit && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-0.5 text-xs font-medium text-white">
                <Check size={12} /> Inscrit
              </span>
            )}
            {f.specialite && (
              <span className="rounded-full bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">{f.specialite}</span>
            )}
            {f.niveau && (
              <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-medium text-[#737873]">{f.niveau}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <PriceBadge f={f} />
            <button
              type="button"
              onClick={(e) => onFavori(e, f)}
              disabled={busyFavori}
              aria-label={favLabel}
              title={favLabel}
              className={`rounded-full border p-1.5 transition ${
                f.isFavori
                  ? "border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100"
                  : "border-[#E6E1D5] bg-white text-[#737873] hover:border-rose-200 hover:text-rose-500"
              }`}
            >
              <Heart size={15} className={f.isFavori ? "fill-rose-500" : ""} />
            </button>
          </div>
        </div>

        <h3 className="line-clamp-2 font-semibold text-[#0F3D3E]">{f.titre}</h3>

        <div className="mt-1.5">
          <StarRatingDisplay note={f.moyenneNote} count={f.nombreAvis ?? 0} />
        </div>

        <p className="mt-2 line-clamp-3 text-sm text-[#737873]">{f.description}</p>

        <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#737873]">
          <span className="inline-flex items-center gap-1"><Clock size={14} /> {f.duree}h</span>
          {f.langue && (
            <span className="inline-flex items-center gap-1"><Globe size={14} /> {f.langue}</span>
          )}
          {publicsLabel && (
            <span className="inline-flex items-center gap-1"><UserCheck size={14} /> {publicsLabel}</span>
          )}
          <span className={`inline-flex items-center gap-1 ${complet ? "font-semibold text-red-600" : ""}`}>
            <Users size={14} />
            {f.capaciteMax != null
              ? `${f.nombreInscrits ?? 0}/${f.capaciteMax} inscrits`
              : `${f.nombreInscrits ?? 0} inscrits`}
          </span>
          {f.dateDebut && (
            <span className="inline-flex items-center gap-1">
              <Calendar size={14} /> {formatDate(f.dateDebut)}
              {f.dateFin && ` → ${formatDate(f.dateFin)}`}
              {(f.heureDebut || f.heureFin) && ` (${f.heureDebut || "?"} - ${f.heureFin || "?"})`}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 border-t border-[#E6E1D5] pt-4 sm:flex-row">
        <button
          type="button"
          onClick={() => onDetails(f)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6E1D5] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
        >
          {f.canViewDetails ? <Eye size={15} /> : <Lock size={15} />}
          {f.canViewDetails ? `Détails & Avis (${f.nombreAvis ?? 0})` : "Aperçu"}
        </button>
        {f.paiementValide && (
          <button
            type="button"
            onClick={(e) => onCertificat(e, f)}
            disabled={busyCertificat}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#F3EFE6] disabled:opacity-50"
          >
            {busyCertificat ? <Loader2 size={15} className="animate-spin" /> : <><Award size={15} className="text-[#D4AF37]" /> Certificat PDF</>}
          </button>
        )}
        <InscriptionButton f={f} busy={busyInscription} onClick={(e) => onInscription(e, f)} variant="card" />
        {f.paiementValide && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onChat(f); }} className="w-full rounded-xl border border-[#0F3D3E] px-4 py-2 text-xs font-semibold text-[#0F3D3E] hover:bg-[#F3EFE6]">
            Chat du groupe
          </button>
        )}
        {aUnBillet(f) && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onBillet(f); }} className="w-full rounded-xl border border-[#0F3D3E] px-4 py-2 text-xs font-semibold text-[#0F3D3E] hover:bg-[#F3EFE6]">
            Voir mon billet (QR code)
          </button>
        )}
        {f.isInscrit && !f.paiementValide && (
          <p className="w-full text-xs text-amber-700">Paiement en attente. Référence : {f.paiement?.reference}{f.paiement?.methode === "virement" && f.rib && <span className="block break-all">RIB : {f.rib}</span>}</p>
        )}
      </div>
    </div>
  );
}

function FormationModal({ f, busyFavori, busyInscription, busyCertificat, onFavori, onInscription, onCertificat, onClose, onUpdated, onBillet, onChat }) {
  const periode = f.dateDebut
    ? `${formatDate(f.dateDebut)}${f.dateFin ? ` au ${formatDate(f.dateFin)}` : ""}`
    : "Non précisée";
  const horaires =
    (f.heureDebut || f.heureFin) ? ` • ${f.heureDebut || "?"} - ${f.heureFin || "?"}` : "";
  const publicsLabel = formatPublics(f.publicCible);

  const infos = [
    [Stethoscope, "Spécialité", f.specialite],
    [GraduationCap, "Niveau", f.niveau],
    [Globe, "Langue", f.langue],
    [Clock, "Durée", `${f.duree}h`],
    [Users, "Places", f.capaciteMax != null
      ? `${f.nombreInscrits ?? 0} / ${f.capaciteMax} inscrits`
      : `${f.nombreInscrits ?? 0} inscrits (illimité)`],
    [Users, "Publics cibles", publicsLabel],
    [Calendar, "Période", periode + horaires, true],
    [User, "Formateur", f.canViewDetails ? f.createdBy : null, true],
  ].filter((row) => row[2]);

  const sections = [
    [null, "Description", f.description, "Description"],
    [Target, "Objectifs pédagogiques", f.canViewDetails ? f.objectifs : null],
    [ListOrdered, "Programme détaillé", f.canViewDetails ? f.programme : null],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E1D5] pb-4">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                <CheckCircle2 size={12} /> Formation validée
              </span>
              {f.isInscrit && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-0.5 text-xs font-medium text-white">
                  <Check size={12} /> Vous êtes inscrit(e)
                </span>
              )}
              <PriceBadge f={f} />
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#0F3D3E] sm:text-2xl">{f.titre}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#737873] transition hover:bg-[#FAF8F5] hover:text-[#0F3D3E]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          <div className="grid gap-3 rounded-xl bg-[#FAF8F5] p-4 sm:grid-cols-2">
            {infos.map(([Icon, label, value, full]) => (
              <div key={label} className={`flex items-center gap-2 text-[#0F3D3E] ${full ? "sm:col-span-2" : ""}`}>
                <Icon size={16} className="text-[#2A6B59]" />
                <span><strong>{label} :</strong> {value}</span>
              </div>
            ))}
          </div>

          {sections.map(([Icon, title, content]) =>
            (Icon === null || content) && (
              <div key={title}>
                <h3 className="inline-flex items-center gap-1.5 font-semibold text-[#0F3D3E]">
                  {Icon && <Icon size={16} className="text-[#2A6B59]" />}
                  {title}
                </h3>
                <p className="mt-1.5 whitespace-pre-line leading-relaxed text-[#4A4D4A]">{content}</p>
              </div>
            )
          )}

          {f.isInscrit && !f.paiementValide && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Paiement en attente de confirmation. Référence : {f.paiement?.reference}
              {f.paiement?.methode === "virement" && f.rib && <span className="block break-all">RIB : {f.rib}</span>}
            </p>
          )}

          {f.canViewDetails ? (
            <FormationAvisSection formation={f} onFormationUpdated={onUpdated} />
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-dashed border-[#E6E1D5] bg-[#FAF8F5] p-4 text-[#0F3D3E]">
              <Lock size={18} className="mt-0.5 shrink-0 text-[#2A6B59]" />
              <div>
                <p className="font-semibold">Contenu réservé aux inscrits</p>
                <p className="mt-1 text-xs text-[#737873]">
                  Inscrivez-vous à cette formation pour consulter les objectifs, le programme détaillé, le formateur et les avis, et pour donner votre note.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E1D5] pt-4">
          <button
            type="button"
            onClick={(e) => onFavori(e, f)}
            disabled={busyFavori}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
              f.isFavori
                ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                : "border-[#E6E1D5] bg-white text-[#0F3D3E] hover:bg-[#FAF8F5]"
            }`}
          >
            <Heart size={16} className={f.isFavori ? "fill-rose-500 text-rose-500" : ""} />
            {f.isFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {f.paiementValide && (
              <button
                type="button"
                onClick={(e) => onCertificat(e, f)}
                disabled={busyCertificat}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#F3EFE6] disabled:opacity-50"
              >
                {busyCertificat ? <Loader2 size={16} className="animate-spin" /> : <><Award size={16} className="text-[#D4AF37]" /> Télécharger certificat PDF</>}
              </button>
            )}
            <InscriptionButton f={f} busy={busyInscription} onClick={(e) => onInscription(e, f)} variant="modal" />
            {f.paiementValide && (
              <button type="button" onClick={() => onChat(f)} className="rounded-xl border border-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] hover:bg-[#F3EFE6]">
                Chat du groupe
              </button>
            )}
            {aUnBillet(f) && (
              <button type="button" onClick={() => onBillet(f)} className="rounded-xl border border-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] hover:bg-[#F3EFE6]">
                Voir mon billet
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E6E1D5] px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const EmptyState = ({ icon: Icon, iconCls, children }) => (
  <div className="rounded-2xl border border-dashed border-[#E6E1D5] bg-white py-16 text-center">
    <Icon className={`mx-auto ${iconCls}`} />
    <p className="mt-4 text-[#737873]">{children}</p>
  </div>
);

export default function FormationsEtudiant() {
  const [formations, setFormations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [togglingIds, setTogglingIds] = useState({});
  const [inscribingIds, setInscribingIds] = useState({});
  const [paiementFormation, setPaiementFormation] = useState(null);
  const [billet, setBillet] = useState(null);
  const [chat, setChat] = useState(null);
  const [certificatIds, setCertificatIds] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedFormation, setSelectedFormation] = useState(null);

  useEffect(() => {
    let cancelled = false;

    request("")
      .then((res) => {
        if (!res.ok) throw new Error("Erreur lors du chargement des formations.");
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setFormations((Array.isArray(data) ? data : []).filter((f) => f.statut === "acceptee"));
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Affiche l'avis et le chat dès que le paiement est confirmé, sans recharger la page
  const attentePaiement = formations.some((f) => f.isInscrit && !f.paiementValide);
  useEffect(() => {
    if (!attentePaiement) return;
    let actif = true;
    const actualiser = async () => {
      try {
        const res = await request("");
        if (!res.ok) return;
        const data = (await res.json()).filter((f) => f.statut === "acceptee");
        if (!actif) return;
        setFormations(data);
        // La fenêtre ouverte n'est remplacée que si l'accès change, pour ne pas effacer une saisie
        setSelectedFormation((prev) => {
          const maj = prev && data.find((f) => f.id === prev.id);
          return maj && maj.paiementValide !== prev.paiementValide ? maj : prev;
        });
      } catch (err) {
        console.error(err);
      }
    };
    const minuteur = setInterval(actualiser, 10000);
    window.addEventListener("focus", actualiser);
    return () => {
      actif = false;
      clearInterval(minuteur);
      window.removeEventListener("focus", actualiser);
    };
  }, [attentePaiement]);

  const syncFormationState = (updated) => {
    setFormations((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    setSelectedFormation((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  };

  const withBusy = async (setter, id, fn) => {
    setter((prev) => ({ ...prev, [id]: true }));
    try {
      await fn();
    } finally {
      setter((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
  };

  const handleToggleFavori = async (e, formation) => {
    if (e) e.stopPropagation();
    if (togglingIds[formation.id]) return;

    const previousState = Boolean(formation.isFavori);
    syncFormationState({ id: formation.id, isFavori: !previousState });

    await withBusy(setTogglingIds, formation.id, async () => {
      try {
        const res = await request(`/${formation.id}/favori`, "POST");
        if (res.status === 401 || res.status === 403) {
          throw new Error("Veuillez vous connecter pour ajouter aux favoris.");
        }
        if (!res.ok) throw new Error("Impossible de mettre à jour les favoris.");
        syncFormationState(await res.json());
      } catch (err) {
        console.error(err);
        syncFormationState({ id: formation.id, isFavori: previousState });
        alert(err.message);
      }
    });
  };

  const confirmerPaiement = async (payload) => {
    const res = await fetch(`${API}/${paiementFormation.id}/inscription`, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || "Impossible de finaliser l'inscription.");
    syncFormationState(data);
    setPaiementFormation(null);
    if (aUnBillet(data)) setBillet(data);
  };

  const handleToggleInscription = async (e, formation) => {
    if (e) e.stopPropagation();
    if (inscribingIds[formation.id]) return;

    const isAlreadyInscrit = Boolean(formation.isInscrit);
    if (!isAlreadyInscrit && isFull(formation)) {
      await withBusy(setInscribingIds, formation.id, async () => {
        try {
          const res = await request(
            `/${formation.id}/liste-attente`,
            formation.positionListeAttente ? "DELETE" : "POST"
          );
          if (res.status === 401) throw new Error("Veuillez vous connecter pour rejoindre la liste d'attente.");
          if (!res.ok) {
            let msg = "Impossible de mettre à jour la liste d'attente.";
            try {
              const errData = await res.json();
              msg = errData.error || errData.message || msg;
            } catch (parseErr) {
              console.error(parseErr);
            }
            throw new Error(msg);
          }
          syncFormationState(await res.json());
        } catch (err) {
          console.error(err);
          alert(err.message);
        }
      });
      return;
    }
    if (!isAlreadyInscrit && !formation.gratuit && getPrix(formation) > 0 && formation.paiement?.statut !== "paye") {
      setPaiementFormation(formation);
      return;
    }

    await withBusy(setInscribingIds, formation.id, async () => {
      try {
        const res = await request(`/${formation.id}/inscription`, isAlreadyInscrit ? "DELETE" : "POST");
        if (res.status === 401) throw new Error("Veuillez vous connecter pour vous inscrire.");
        if (!res.ok) {
          let msg = isAlreadyInscrit
            ? "Impossible d'annuler votre inscription."
            : "Impossible de finaliser l'inscription.";
          try {
            const errData = await res.json();
            msg = errData.error || errData.message || msg;
          } catch (parseErr) {
            console.error(parseErr);
          }
          throw new Error(msg);
        }
        syncFormationState(await res.json());
      } catch (err) {
        console.error(err);
        alert(err.message);
      }
    });
  };

  const handleDownloadCertificat = async (e, formation) => {
    if (e) e.stopPropagation();
    if (certificatIds[formation.id] || !formation.isInscrit) return;

    await withBusy(setCertificatIds, formation.id, async () => {
      try {
        await downloadCertificatPdf(formation);
      } catch (err) {
        console.error(err);
        alert(err.message);
      }
    });
  };

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const resetAllFilters = () => {
    setFilters(INITIAL_FILTERS);
    setCurrentPage(1);
  };

  const { search, specialite, niveau, langue, publicCible, sortBy, dateDebut, dateFin, onlyFavoris, onlyInscrits } = filters;
  const hasActiveFilter = Object.values(filters).some(Boolean);

  const unique = (getter) => [...new Set(formations.map(getter).filter(Boolean))];
  const favorisCount = formations.filter((f) => f.isFavori).length;
  const inscritsCount = formations.filter((f) => f.isInscrit).length;
  const niveaux = unique((f) => f.niveau);
  const langues = unique((f) => f.langue);

  const q = search.trim().toLowerCase();
  const sortedFormations = formations
    .filter((f) => {
      if (onlyFavoris && !f.isFavori) return false;
      if (onlyInscrits && !f.isInscrit) return false;

      const publics = normalizePublics(f.publicCible);
      const publicsText = publics.join(", ");

      const matchText =
        !q ||
        f.titre?.toLowerCase().includes(q) ||
        f.specialite?.toLowerCase().includes(q) ||
        publicsText.toLowerCase().includes(q);
      if (!matchText) return false;

      if (specialite && f.specialite !== specialite) return false;
      if (niveau && f.niveau !== niveau) return false;
      if (langue && f.langue !== langue) return false;
      if (publicCible && !publics.includes(publicCible)) return false;

      if (sortBy === "gratuit" && !f.gratuit) return false;
      if ((sortBy === "payant_asc" || sortBy === "payant_desc") && f.gratuit) return false;

      if (dateDebut) {
        const d = toYMD(f.dateDebut);
        if (!d || d < dateDebut) return false;
      }
      if (dateFin) {
        const d = toYMD(f.dateFin);
        if (!d || d > dateFin) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (SORTERS[sortBy]) return SORTERS[sortBy](a, b);
      if (dateDebut) return getTime(a.dateDebut) - getTime(b.dateDebut);
      if (dateFin) return getTime(a.dateFin) - getTime(b.dateFin);
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(sortedFormations.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedFormations = sortedFormations.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-[#737873]">
        Chargement des formations disponibles...
      </div>
    );
  }

  const emptyMessage =
    onlyInscrits && inscritsCount === 0
      ? "Vous n'êtes inscrit(e) à aucune formation pour le moment."
      : onlyFavoris && favorisCount === 0
        ? "Vous n'avez pas encore ajouté de formation à vos favoris."
        : "Aucune formation trouvée avec les critères sélectionnés.";

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Formations médicales</h1>
          <p className="text-sm text-[#737873]">
            Découvrez toutes les formations validées, inscrivez-vous et partagez votre avis
          </p>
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
          <div className="mb-6 flex flex-col gap-3">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="relative w-full xl:max-w-xs">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737873]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setFilter("search", e.target.value)}
                  placeholder="Rechercher par titre, spécialité, public..."
                  className="w-full rounded-xl border border-[#E6E1D5] bg-white py-2.5 pl-10 pr-10 text-sm text-[#0F3D3E] placeholder-[#737873] shadow-sm transition focus:border-[#0F3D3E] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setFilter("search", "")}
                    aria-label="Effacer la recherche"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737873] hover:text-[#0F3D3E]"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <FilterToggle
                  active={onlyInscrits}
                  onClick={() => setFilter("onlyInscrits", !onlyInscrits)}
                  icon={CheckCircle2}
                  label="Mes inscriptions"
                  count={inscritsCount}
                  activeCls="border-[#0F3D3E] bg-[#0F3D3E] text-white"
                  activeCountCls="bg-white/20 text-white"
                  activeIconCls="text-white"
                  idleIconCls="text-[#2A6B59]"
                />

                <FilterToggle
                  active={onlyFavoris}
                  onClick={() => setFilter("onlyFavoris", !onlyFavoris)}
                  icon={Heart}
                  label="Mes favoris"
                  count={favorisCount}
                  activeCls="border-rose-300 bg-rose-50 text-rose-700"
                  activeCountCls="bg-rose-200/70 text-rose-800"
                  activeIconCls="fill-rose-500 text-rose-500"
                  idleIconCls="text-[#737873]"
                />

                <FilterSelect
                  value={specialite}
                  onChange={(v) => setFilter("specialite", v)}
                  label="Filtrer par spécialité"
                  allLabel="Spécialité : Toutes"
                  options={SPECIALITES}
                  width="sm:w-44"
                />

                <FilterSelect
                  value={niveau}
                  onChange={(v) => setFilter("niveau", v)}
                  label="Filtrer par niveau"
                  allLabel="Niveau : Tous"
                  options={niveaux.length > 0 ? niveaux : ["Débutant", "Intermédiaire", "Avancé"]}
                  width="sm:w-44"
                />

                <FilterSelect
                  value={langue}
                  onChange={(v) => setFilter("langue", v)}
                  label="Filtrer par langue"
                  allLabel="Langue : Toutes"
                  options={langues.length > 0 ? langues : ["Français", "Anglais", "Arabe"]}
                  width="sm:w-40"
                />

                <FilterSelect
                  value={publicCible}
                  onChange={(v) => setFilter("publicCible", v)}
                  label="Filtrer par public cible"
                  allLabel="Public cible : Tous"
                  options={PUBLICS_CIBLES}
                  width="sm:w-52"
                />

                <div className="relative w-full sm:w-auto">
                  <ArrowUpDown
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => setFilter("sortBy", e.target.value)}
                    aria-label="Trier les formations"
                    className={`w-full appearance-none rounded-xl border py-2.5 pl-9 pr-8 text-sm font-medium shadow-sm transition focus:border-[#0F3D3E] focus:outline-none sm:w-56 ${
                      sortBy
                        ? "border-[#0F3D3E] bg-[#F3EFE6] text-[#0F3D3E]"
                        : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                    }`}
                  >
                    <option value="">Trier par : Défaut</option>
                    {SORT_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#737873]">
                    ▼
                  </span>
                </div>

                <DateFilter prefix="Début" placeholder="Date début" value={dateDebut} onChange={(v) => setFilter("dateDebut", v)} />
                <DateFilter prefix="Fin" placeholder="Date fin" value={dateFin} onChange={(v) => setFilter("dateFin", v)} />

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
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {showCalendar ? (
          !error && <CalendrierFormations formations={formations} onDetails={setSelectedFormation} />
        ) : !error && formations.length === 0 ? (
          <EmptyState icon={BookOpen} iconCls="h-12 w-12 text-[#D4AF37]">
            Aucune formation disponible pour le moment.
          </EmptyState>
        ) : !error && sortedFormations.length === 0 ? (
          <EmptyState icon={Filter} iconCls="h-10 w-10 text-[#737873]">
            {emptyMessage}
            {hasActiveFilter && (
              <>
                <br />
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-3 text-sm font-semibold text-[#0F3D3E] hover:underline"
                >
                  Réinitialiser les filtres
                </button>
              </>
            )}
          </EmptyState>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2">
              {paginatedFormations.map((f) => (
                <FormationCard
                  key={f.id}
                  f={f}
                  busyFavori={Boolean(togglingIds[f.id])}
                  busyInscription={Boolean(inscribingIds[f.id])}
                  busyCertificat={Boolean(certificatIds[f.id])}
                  onFavori={handleToggleFavori}
                  onInscription={handleToggleInscription} onBillet={setBillet} onChat={setChat}
                  onCertificat={handleDownloadCertificat}
                  onDetails={setSelectedFormation}
                />
              ))}
            </div>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={sortedFormations.length}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>

      {chat && <ChatFormationModal formation={chat} onClose={() => setChat(null)} />}

      {billet && <QrBilletFormationModal formation={billet} onClose={() => setBillet(null)} />}

      {paiementFormation && (
        <PaiementModal formation={paiementFormation} onClose={() => setPaiementFormation(null)} onConfirm={confirmerPaiement} />
      )}

      {selectedFormation && (
        <FormationModal
          f={selectedFormation}
          busyFavori={Boolean(togglingIds[selectedFormation.id])}
          busyInscription={Boolean(inscribingIds[selectedFormation.id])}
          busyCertificat={Boolean(certificatIds[selectedFormation.id])}
          onFavori={handleToggleFavori}
          onInscription={handleToggleInscription} onBillet={setBillet} onChat={setChat}
          onCertificat={handleDownloadCertificat}
          onClose={() => setSelectedFormation(null)}
          onUpdated={syncFormationState}
        />
      )}
    </div>
  );
}