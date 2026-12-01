import { useEffect, useState } from "react";
import {
  X,
  Star,
  Loader2,
  MessageSquare,
  Trash2,
  Send,
  Stethoscope,
  GraduationCap,
} from "lucide-react";

const MAX_LENGTH = 1000;

function StarPicker({ value, onChange, size = 26, readOnly = false }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;

  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          onMouseEnter={() => !readOnly && setHover(star)}
          onClick={() => onChange?.(star)}
          title={`${star}/5`}
          className="transition hover:scale-110 disabled:cursor-default disabled:hover:scale-100"
        >
          <Star
            size={size}
            className={
              shown >= star
                ? "fill-amber-400 text-amber-400"
                : "text-gray-300"
            }
          />
        </button>
      ))}
    </div>
  );
}

function formatDate(str) {
  if (!str) return "";
  const d = new Date(str.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Fenêtre d'avis et de notation d'un cours.
 * Props :
 *  - cours     : le cours concerné (id, titre, estProprietaire, ...)
 *  - onClose   : fermeture de la fenêtre
 *  - onChange  : (coursId, patch) => void — met à jour la carte du cours
 *                (moyenneNotes, nombreNotes, nombreAvis, maNote, monAvis)
 */
export default function AvisCoursModal({ cours, onClose, onChange }) {
  const [avis, setAvis] = useState([]);
  const [stats, setStats] = useState({
    moyenneNotes: cours.moyenneNotes ?? null,
    nombreNotes: cours.nombreNotes ?? 0,
  });
  const [monAvis, setMonAvis] = useState(null);

  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const peutDonnerAvis = !cours.estProprietaire;

  const appliquerPayload = (data, { prefill = false } = {}) => {
    setAvis(Array.isArray(data.avis) ? data.avis : []);
    setStats({
      moyenneNotes: data.moyenneNotes ?? null,
      nombreNotes: data.nombreNotes ?? 0,
    });
    setMonAvis(data.monAvis || null);

    if (prefill || !data.monAvis) {
      setNote(data.monAvis?.note ?? data.maNote ?? 0);
      setCommentaire(data.monAvis?.commentaire ?? "");
    }

    onChange?.(cours.id, {
      moyenneNotes: data.moyenneNotes ?? null,
      nombreNotes: data.nombreNotes ?? 0,
      nombreAvis: data.nombreAvis ?? 0,
      maNote: data.maNote ?? null,
      monAvis: data.monAvis || null,
    });
  };

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/cours/${cours.id}/avis`, {
          credentials: "include",
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Impossible de charger les avis.");
        appliquerPayload(data, { prefill: true });
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cours.id]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);
    setSuccess(null);

    if (note < 1) {
      setError("Veuillez choisir une note entre 1 et 5 étoiles.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/cours/${cours.id}/avis`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note, commentaire: commentaire.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impossible d'enregistrer votre avis.");

      appliquerPayload(data, { prefill: true });
      setSuccess(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (deleting || !window.confirm("Supprimer votre avis et votre note ?")) return;

    setError(null);
    setSuccess(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/cours/${cours.id}/avis`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impossible de supprimer votre avis.");

      appliquerPayload(data);
      setNote(0);
      setCommentaire("");
      setSuccess(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD3] bg-[#FBF9F4] shadow-xl">
        {/* En-tête */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E4DFD3] bg-white px-6 py-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#737873]">
              <MessageSquare size={14} />
              Avis et notes
            </p>
            <h2 className="mt-1 truncate font-serif text-xl font-semibold text-[#0F3D3E]">
              {cours.titre}
            </h2>
            <div className="mt-2 flex items-center gap-2">
              <StarPicker
                value={Math.round(stats.moyenneNotes || 0)}
                readOnly
                size={16}
              />
              <span className="text-sm font-medium text-[#5C5A54]">
                {stats.moyenneNotes
                  ? `${stats.moyenneNotes}/5 · ${stats.nombreNotes} note${
                      stats.nombreNotes > 1 ? "s" : ""
                    }`
                  : "Aucune note"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#737873] transition hover:bg-[#0F3D3E]/5 hover:text-[#0F3D3E]"
            aria-label="Fermer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Formulaire */}
          {peutDonnerAvis ? (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#E4DFD3] bg-white p-4"
            >
              <p className="mb-3 text-sm font-semibold text-[#0F3D3E]">
                {monAvis ? "Modifier mon avis" : "Donner mon avis"}
              </p>

              <StarPicker value={note} onChange={setNote} />

              <textarea
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                maxLength={MAX_LENGTH}
                rows={4}
                placeholder="Partagez votre expérience sur ce cours (facultatif)…"
                className="mt-3 w-full resize-none rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#0F3D3E] outline-none transition focus:border-[#0F3D3E]/50 focus:ring-2 focus:ring-[#0F3D3E]/10"
              />
              <div className="mt-1 text-right text-[11px] text-[#737873]">
                {commentaire.length}/{MAX_LENGTH}
              </div>

              {error && (
                <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}
              {success && (
                <div className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  {success}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                {monAvis && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting || submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                  >
                    {deleting ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                    Supprimer
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting || deleting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D3E] px-4 py-2 text-xs font-semibold text-[#F4C95D] transition hover:bg-[#0c3132] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  {monAvis ? "Mettre à jour" : "Publier mon avis"}
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl border border-[#E4DFD3] bg-white px-4 py-3 text-sm text-[#5C5A54]">
              C’est votre cours : vous ne pouvez pas le noter, mais vous pouvez
              consulter les avis ci-dessous.
              {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
            </div>
          )}

          {/* Liste des avis */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-[#0F3D3E]">
              Avis des utilisateurs ({avis.length})
            </h3>

            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 size={24} className="animate-spin text-[#0F3D3E]" />
              </div>
            ) : avis.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E4DFD3] bg-white px-4 py-6 text-center text-sm text-[#737873]">
                Aucun avis pour le moment. Soyez le premier à donner le vôtre !
              </p>
            ) : (
              <ul className="space-y-3">
                {avis.map((a, idx) => {
                  const estMedecin = a.role === "medecin";
                  return (
                    <li
                      key={`${a.auteurNom}-${a.dateCreation}-${idx}`}
                      className={`rounded-xl border bg-white p-4 ${
                        a.estMoi ? "border-[#0F3D3E]/40" : "border-[#E4DFD3]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F3D3E]">
                            {estMedecin ? "Dr. " : ""}
                            {a.auteurNom}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              estMedecin
                                ? "bg-[#0F3D3E]/10 text-[#0F3D3E]"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {estMedecin ? (
                              <Stethoscope size={11} />
                            ) : (
                              <GraduationCap size={11} />
                            )}
                            {estMedecin ? "Médecin" : "Étudiant"}
                          </span>
                          {a.estMoi && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                              Mon avis
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#737873]">
                          {formatDate(a.dateModification || a.dateCreation)}
                          {a.dateModification ? " (modifié)" : ""}
                        </span>
                      </div>

                      <div className="mt-1.5">
                        <StarPicker value={a.note} readOnly size={14} />
                      </div>

                      {a.commentaire && (
                        <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-[#3C3A34]">
                          {a.commentaire}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}