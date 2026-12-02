import { useEffect, useState } from "react";
import { X, Clock, Globe, Calendar, Users, User, Stethoscope, Target, BookCheck, Star, FileText, FileType2, Video, Loader2, AlertCircle, CheckCircle2, Hourglass, Ban, MessageSquare, GraduationCap, Info } from "lucide-react";

const STATUT_CONFIG = {
  approuve: { Icon: CheckCircle2, label: "Approuvé", cls: "bg-emerald-100 text-emerald-800" },
  rejete: { Icon: Ban, label: "Rejeté", cls: "bg-red-100 text-red-800" },
  default: { Icon: Hourglass, label: "En attente", cls: "bg-amber-100 text-amber-800" },
};

const TYPE_CONFIG = {
  pdf: { Icon: FileText, label: "Document PDF" },
  word: { Icon: FileType2, label: "Document Word" },
  video: { Icon: Video, label: "Vidéo" },
};

function formatDate(value, withTime = false) {
  if (!value) return "—";
  const d = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

function Stars({ note, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          className={s <= Math.round(note || 0) ? "fill-amber-400 text-amber-400" : "text-gray-300"}
        />
      ))}
    </span>
  );
}

function InfoItem({ Icon, label, children }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-3">
      <Icon size={16} className="mt-0.5 shrink-0 text-[#0F3D3E]" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#737873]">{label}</p>
        <p className="mt-0.5 break-words text-sm font-medium text-[#3C3A34]">{children}</p>
      </div>
    </div>
  );
}

function Section({ Icon, title, children }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#0F3D3E]">
        <Icon size={15} />
        {title}
      </h3>
      {children}
    </section>
  );
}

export default function DetailsCoursModal({ coursId, coursInitial = null, onClose }) {
  const [fetchState, setFetchState] = useState({
    id: null,
    cours: null,
    avis: [],
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/cours/${coursId}/details`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (res) => {
        const text = await res.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error(`Erreur serveur (${res.status}).`);
        }
        if (!res.ok) {
          throw new Error(data.error || "Impossible de charger les détails du cours.");
        }
        return data;
      })
      .then((data) => {
        setFetchState({
          id: coursId,
          cours: data.cours,
          avis: Array.isArray(data.avis) ? data.avis : [],
          error: null,
        });
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setFetchState({
            id: coursId,
            cours: null,
            avis: [],
            error: err.message,
          });
        }
      });

    return () => controller.abort();
  }, [coursId]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const loading = fetchState.id !== coursId;
  const cours = fetchState.id === coursId && fetchState.cours ? fetchState.cours : coursInitial;
  const avis = fetchState.id === coursId ? fetchState.avis : [];
  const error = fetchState.id === coursId ? fetchState.error : null;

  const statut = STATUT_CONFIG[cours?.statut] || STATUT_CONFIG.default;
  const StatutIcon = statut.Icon;
  const type = TYPE_CONFIG[cours?.typeContenu] || { Icon: FileText, label: "Contenu" };
  const TypeIcon = type.Icon;
  const auteur = cours?.medecin
    ? `Dr. ${`${cours.medecin.prenom || ""} ${cours.medecin.nom || ""}`.trim()}`
    : "—";
  const publics = Array.isArray(cours?.publicsCibles) ? cours.publicsCibles : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Détails du cours"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        {/* En-tête */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4DFD3] bg-gradient-to-r from-[#0F3D3E]/[0.05] to-transparent px-6 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F3D3E]/10 text-[#0F3D3E]">
              <Info size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#737873]">
                Détails du cours
              </p>
              <h2 className="font-serif text-xl font-bold leading-snug text-[#0F3D3E]">
                {cours?.titre || "Chargement..."}
              </h2>
              {cours && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {cours.niveauCours && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E]/10 px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">
                      <GraduationCap size={12} />
                      {cours.niveauCours}
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statut.cls}`}>
                    <StatutIcon size={12} />
                    {statut.label}
                  </span>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1 text-[#5C5A54] transition hover:bg-[#FBF9F4] hover:text-[#0F3D3E]"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corps */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {loading && !cours && (
            <div className="flex flex-col items-center justify-center py-16 text-[#5C5A54]">
              <Loader2 className="mb-2 h-7 w-7 animate-spin text-[#0F3D3E]" />
              <p className="text-sm">Chargement des détails...</p>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          {cours && (
            <>
              {cours.statut === "rejete" && cours.motifRejet && (
                <div className="rounded-xl border-l-4 border-red-500 bg-red-50 p-3.5 text-sm text-red-800">
                  <p className="mb-1 font-semibold">Motif du rejet</p>
                  <p className="whitespace-pre-line">{cours.motifRejet}</p>
                </div>
              )}

              <Section Icon={FileText} title="Description">
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#5C5A54]">
                  {cours.description || "—"}
                </p>
              </Section>

              {Array.isArray(cours.specialites) && cours.specialites.length > 0 && (
                <Section Icon={Stethoscope} title="Spécialités">
                  <div className="flex flex-wrap gap-1.5">
                    {cours.specialites.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 rounded-md bg-[#EBF3F0] px-2 py-0.5 text-xs font-medium text-[#2A6B59]"
                      >
                        <Stethoscope size={11} />
                        {s}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InfoItem Icon={User} label="Auteur">{auteur}</InfoItem>
                <InfoItem Icon={Clock} label="Durée">{cours.duree ? `${cours.duree} min` : "—"}</InfoItem>
                <InfoItem Icon={Globe} label="Langue">{cours.langueCours || "—"}</InfoItem>
                <InfoItem Icon={Calendar} label="Date de création">{formatDate(cours.dateCreation)}</InfoItem>
                <InfoItem Icon={Users} label="Inscrits">
                  {cours.nombreInscrits || 0} inscrit{(cours.nombreInscrits || 0) > 1 ? "s" : ""}
                </InfoItem>
                <InfoItem Icon={TypeIcon} label="Type de contenu">
                  {type.label}
                  {cours.nomOriginalFichier ? ` — ${cours.nomOriginalFichier}` : ""}
                </InfoItem>
              </div>

              {publics.length > 0 && (
                <Section Icon={Users} title="Public cible">
                  <div className="flex flex-wrap gap-1.5">
                    {publics.map((p) => (
                      <span key={p} className="rounded-full border border-[#E4DFD3] bg-[#FBF9F4] px-2.5 py-1 text-xs font-medium text-[#3C3A34]">
                        {p}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              {Array.isArray(cours.objectifs) && cours.objectifs.length > 0 && (
                <Section Icon={Target} title={`Objectifs pédagogiques (${cours.objectifs.length})`}>
                  <ul className="list-inside list-disc space-y-1 rounded-xl bg-[#FBF9F4] p-3.5 text-sm text-[#5C5A54]">
                    {cours.objectifs.map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </Section>
              )}

              {cours.prerequis && (
                <Section Icon={BookCheck} title="Prérequis">
                  <p className="whitespace-pre-line text-sm text-[#5C5A54]">{cours.prerequis}</p>
                </Section>
              )}

              {/* Notes & avis */}
              <Section Icon={MessageSquare} title={`Avis (${avis.length})`}>
                <div className="mb-3 flex items-center gap-2 text-sm">
                  <Stars note={cours.moyenneNotes} size={16} />
                  <span className="font-semibold text-[#3C3A34]">
                    {cours.moyenneNotes ? `${cours.moyenneNotes}/5` : "Aucune note"}
                  </span>
                  {cours.moyenneNotes ? (
                    <span className="text-xs text-[#737873]">({cours.nombreNotes} note{cours.nombreNotes > 1 ? "s" : ""})</span>
                  ) : null}
                </div>

                {loading && avis.length === 0 ? (
                  <p className="flex items-center gap-2 text-xs text-[#737873]">
                    <Loader2 size={14} className="animate-spin" /> Chargement des avis...
                  </p>
                ) : avis.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E4DFD3] bg-[#FBF9F4] py-4 text-center text-xs text-[#737873]">
                    Aucun avis pour le moment.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {avis.map((a, i) => (
                      <li key={i} className="rounded-xl border border-[#E4DFD3] bg-white p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#0F3D3E]">
                              {a.role === "medecin" ? "Dr. " : ""}
                              {a.auteurNom || "Utilisateur"}
                              {a.estMoi ? " (moi)" : ""}
                            </span>
                            <span className="rounded-full bg-[#0F3D3E]/5 px-2 py-0.5 text-[10px] font-medium text-[#0F3D3E]">
                              {a.role === "medecin" ? "Médecin" : "Étudiant"}
                            </span>
                          </div>
                          <Stars note={a.note} size={13} />
                        </div>
                        {a.commentaire && (
                          <p className="mt-1.5 whitespace-pre-line text-sm text-[#5C5A54]">{a.commentaire}</p>
                        )}
                        <p className="mt-1.5 text-[11px] text-[#9A9790]">
                          {formatDate(a.dateModification || a.dateCreation)}
                          {a.dateModification ? " (modifié)" : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </>
          )}
        </div>

        {/* Pied */}
        <div className="border-t border-[#E4DFD3] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-[#F4C95D] transition hover:bg-[#082829]"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}