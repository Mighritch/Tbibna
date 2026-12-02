import { useEffect, useState } from "react";
import {
  NotebookPen,
  X,
  Save,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock,
  Copy,
  Download,
  Check,
} from "lucide-react";

const MAX_LENGTH = 10000;

export default function NotesCoursModal({ cours, onClose, onSaved }) {
  const [contenu, setContenu] = useState("");
  const [initialContenu, setInitialContenu] = useState("");
  const [meta, setMeta] = useState({ dateCreation: null, dateModification: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!cours?.id) return;
    const controller = new AbortController();

    const loadNote = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/cours/${cours.id}/note-personnelle`, {
          credentials: "include",
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Impossible de charger votre note personnelle.");
        }
        const texte = data.notePersonnelle?.contenu || "";
        setContenu(texte);
        setInitialContenu(texte);
        setMeta({
          dateCreation: data.notePersonnelle?.dateCreation || null,
          dateModification: data.notePersonnelle?.dateModification || null,
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Erreur lors du chargement.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadNote();
    return () => controller.abort();
  }, [cours?.id]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [feedback]);

  if (!cours) return null;

  const hasChanges = contenu !== initialContenu;
  const hasSavedNote = initialContenu.trim().length > 0;

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || deleting) return;

    setSaving(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch(`/api/cours/${cours.id}/note-personnelle`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contenu }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Impossible d'enregistrer la note.");
      }

      const texteSauvegarde = data.notePersonnelle?.contenu || "";
      setContenu(texteSauvegarde);
      setInitialContenu(texteSauvegarde);
      setMeta({
        dateCreation: data.notePersonnelle?.dateCreation || null,
        dateModification: data.notePersonnelle?.dateModification || null,
      });
      setFeedback(data.message || "Note enregistrée.");
      if (onSaved) {
        onSaved(cours.id, { aNotePersonnelle: Boolean(data.aNotePersonnelle) });
      }
    } catch (err) {
      setError(err.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleting || saving || !hasSavedNote) return;
    if (!window.confirm("Voulez-vous vraiment supprimer votre note personnelle pour ce cours ?")) {
      return;
    }

    setDeleting(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch(`/api/cours/${cours.id}/note-personnelle`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Impossible de supprimer la note.");
      }

      setContenu("");
      setInitialContenu("");
      setMeta({ dateCreation: null, dateModification: null });
      setFeedback(data.message || "Note supprimée.");
      if (onSaved) {
        onSaved(cours.id, { aNotePersonnelle: false });
      }
    } catch (err) {
      setError(err.message || "Erreur lors de la suppression.");
    } finally {
      setDeleting(false);
    }
  };

  const handleCopy = async () => {
    if (!contenu.trim()) return;
    try {
      await navigator.clipboard.writeText(contenu);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Impossible de copier dans le presse-papiers.");
    }
  };

  const handleExportTxt = () => {
    if (!contenu.trim()) return;
    const header = `Notes personnelles — ${cours.titre}\nDate : ${new Date().toLocaleDateString("fr-FR")}\n${"=".repeat(50)}\n\n`;
    const blob = new Blob([header + contenu], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (cours.titre || "cours")
      .toLowerCase()
      .replace(/[^a-z0-9àâçéèêëîïôûùüÿñæœ]+/gi, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `notes-${slug || "cours"}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return null;
    const parsed = new Date(dateStr.replace(" ", "T"));
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD3] bg-white shadow-2xl">
        {/* En-tête */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4DFD3] bg-[#FBF9F4] px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#F4C95D]">
              <NotebookPen size={19} />
            </span>
            <div>
              <h2 className="font-serif text-lg font-bold text-[#0F3D3E]">
                Mes notes personnelles
              </h2>
              <p className="line-clamp-1 text-xs font-medium text-[#5C5A54]">
                {cours.titre}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#737873]">
                <Lock size={11} /> Espace privé : visible uniquement par vous
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#5C5A54] transition hover:bg-[#E4DFD3]/50 hover:text-[#0F3D3E]"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corps */}
        <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#5C5A54]">
              <Loader2 className="mb-2.5 h-7 w-7 animate-spin text-[#0F3D3E]" />
              <p className="text-sm">Chargement de vos notes...</p>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {feedback && (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                  <CheckCircle2 size={16} className="shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              {/* Barre d'outils rapide */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#737873]">
                  {meta.dateModification ? (
                    <span>
                      Dernière modification :{" "}
                      <strong className="font-medium text-[#3C3A34]">
                        {formatDate(meta.dateModification)}
                      </strong>
                    </span>
                  ) : (
                    <span>Aucune note enregistrée pour ce cours</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!contenu.trim()}
                    title="Copier le texte"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD3] bg-[#FBF9F4] px-2.5 py-1 text-xs font-medium text-[#3C3A34] transition hover:border-[#0F3D3E]/40 hover:text-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copied ? (
                      <>
                        <Check size={13} className="text-emerald-600" /> Copié
                      </>
                    ) : (
                      <>
                        <Copy size={13} /> Copier
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleExportTxt}
                    disabled={!contenu.trim()}
                    title="Télécharger en fichier texte (.txt)"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD3] bg-[#FBF9F4] px-2.5 py-1 text-xs font-medium text-[#3C3A34] transition hover:border-[#0F3D3E]/40 hover:text-[#0F3D3E] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Download size={13} /> Exporter (.txt)
                  </button>
                </div>
              </div>

              {/* Zone de texte */}
              <textarea
                value={contenu}
                onChange={(e) => setContenu(e.target.value)}
                maxLength={MAX_LENGTH}
                rows={11}
                placeholder="Notez ici vos résumés, points clés cliniques, posologies à retenir, questions à poser au médecin..."
                className="w-full flex-1 resize-y rounded-xl border border-[#E4DFD3] bg-[#FBF9F4]/60 p-4 text-sm leading-relaxed text-[#3C3A34] placeholder:text-[#9A9790] outline-none transition focus:border-[#0F3D3E] focus:bg-white focus:ring-2 focus:ring-[#0F3D3E]/15"
              />

              <div className="mt-2 flex items-center justify-between text-xs text-[#737873]">
                <span>
                  {hasChanges ? (
                    <span className="font-medium text-amber-700">
                      • Modifications non enregistrées
                    </span>
                  ) : hasSavedNote ? (
                    <span className="text-emerald-700">✓ Synchronisé</span>
                  ) : (
                    ""
                  )}
                </span>
                <span>
                  {contenu.length} / {MAX_LENGTH} caractères
                </span>
              </div>

              {/* Pied de modale */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4DFD3] pt-4">
                {hasSavedNote ? (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting || saving}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                    Supprimer la note
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm font-semibold text-[#3C3A34] transition hover:bg-[#FBF9F4]"
                  >
                    Fermer
                  </button>
                  <button
                    type="submit"
                    disabled={saving || deleting || (!hasChanges && hasSavedNote)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-[#F4C95D] transition hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Enregistrement...
                      </>
                    ) : (
                      <>
                        <Save size={16} /> Enregistrer
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}