import { useCallback, useEffect, useState } from "react";
import {
  X,
  Star,
  Loader2,
  Trash2,
  Lock,
  Stethoscope,
  GraduationCap,
  MessageSquare,
} from "lucide-react";

const MAX_COMMENTAIRE = 1000;

function Etoiles({ valeur, onChange, taille = 20, disabled = false }) {
  const [survol, setSurvol] = useState(0);
  const actif = survol || valeur || 0;

  return (
    <div
      className="flex items-center gap-1"
      role={onChange ? "radiogroup" : "img"}
      aria-label={`Note : ${valeur || 0} sur 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const icone = (
          <Star
            size={taille}
            className={
              actif >= n
                ? "fill-amber-400 text-amber-400"
                : "text-gray-300"
            }
          />
        );

        if (!onChange) {
          return <span key={n}>{icone}</span>;
        }

        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={valeur === n}
            aria-label={`${n} sur 5`}
            disabled={disabled}
            onMouseEnter={() => setSurvol(n)}
            onMouseLeave={() => setSurvol(0)}
            onClick={() => onChange(n)}
            className="rounded transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6B59] disabled:cursor-not-allowed"
          >
            {icone}
          </button>
        );
      })}
    </div>
  );
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function lireJson(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Erreur serveur (${res.status}).`);
  }
}

/**
 * Requête pure : récupère les avis d'un cours (aucun setState ici).
 */
async function fetchAvis(coursId) {
  const res = await fetch(`/api/cours/${coursId}/avis`, {
    credentials: "include",
  });
  const data = await lireJson(res);
  if (!res.ok) throw new Error(data.error || "Impossible de charger les avis.");
  return data;
}

/**
 * Modal des avis d'un cours.
 *
 * Props :
 *  - cours    : objet cours (id, titre, estInscrit, estProprietaire, monAvis…)
 *  - onClose  : fermeture
 *  - onChange : (coursId, patch) => void — répercute note / avis dans la liste parente
 */
export default function AvisCoursModal({ cours, onClose, onChange }) {
  const [avis, setAvis] = useState([]);
  const [stats, setStats] = useState({
    moyenneNotes: cours.moyenneNotes ?? null,
    nombreAvis: cours.nombreAvis ?? 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  const [note, setNote] = useState(cours.monAvis?.note || cours.maNote || 0);
  const [commentaire, setCommentaire] = useState(
    cours.monAvis?.commentaire || ""
  );
  const [aDejaUnAvis, setADejaUnAvis] = useState(Boolean(cours.monAvis));

  const peutDonnerAvis = Boolean(cours.estInscrit) && !cours.estProprietaire;

  // Applique la réponse du serveur au state (appelé uniquement depuis des callbacks).
  const appliquer = useCallback((data) => {
    setAvis(Array.isArray(data.avis) ? data.avis : []);
    setStats({
      moyenneNotes: data.moyenneNotes ?? null,
      nombreAvis: data.nombreAvis ?? 0,
    });
    if (data.monAvis) {
      setNote(data.monAvis.note || 0);
      setCommentaire(data.monAvis.commentaire || "");
      setADejaUnAvis(true);
    } else {
      setADejaUnAvis(false);
    }
  }, []);

  // Chargement initial : aucun setState synchrone dans le corps de l'effet.
  useEffect(() => {
    let annule = false;

    fetchAvis(cours.id)
      .then((data) => {
        if (annule) return;
        appliquer(data);
        setError(null);
      })
      .catch((err) => {
        if (!annule) setError(err.message);
      })
      .finally(() => {
        if (!annule) setLoading(false);
      });

    return () => {
      annule = true;
    };
  }, [cours.id, appliquer]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const repercuter = (data) => {
    onChange?.(cours.id, {
      maNote: data.maNote ?? null,
      monAvis: data.monAvis ?? null,
      moyenneNotes: data.moyenneNotes ?? null,
      nombreNotes: data.nombreNotes ?? 0,
      nombreAvis: data.nombreAvis ?? 0,
    });
  };

  const enregistrer = async (e) => {
    e.preventDefault();
    if (!note) {
      setError("Choisissez une note de 1 à 5 étoiles.");
      return;
    }

    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const res = await fetch(`/api/cours/${cours.id}/avis`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note, commentaire }),
      });
      const data = await lireJson(res);
      if (!res.ok) throw new Error(data.error || "Impossible d'enregistrer votre avis.");

      repercuter(data);
      setInfo(data.message);
      appliquer(await fetchAvis(cours.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const supprimer = async () => {
    if (!window.confirm("Supprimer votre avis et votre note ?")) return;

    setSaving(true);
    setError(null);
    setInfo(null);

    try {
      const res = await fetch(`/api/cours/${cours.id}/avis`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await lireJson(res);
      if (!res.ok) throw new Error(data.error || "Impossible de supprimer votre avis.");

      repercuter(data);
      setNote(0);
      setCommentaire("");
      setInfo(data.message);
      appliquer(await fetchAvis(cours.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="avis-modal-titre"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E4DFD3] px-6 py-4">
          <div className="min-w-0">
            <h2
              id="avis-modal-titre"
              className="font-serif text-xl font-bold text-[#0F3D3E]"
            >
              Avis sur le cours
            </h2>
            <p className="mt-0.5 truncate text-sm text-[#5C5A54]">
              {cours.titre}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Etoiles valeur={Math.round(stats.moyenneNotes || 0)} taille={16} />
              <span className="text-xs font-medium text-[#737873]">
                {stats.moyenneNotes
                  ? `${stats.moyenneNotes}/5 · ${stats.nombreAvis} avis`
                  : "Aucune note pour le moment"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="shrink-0 text-[#5C5A54] hover:text-[#0F3D3E]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {info}
            </div>
          )}

          {peutDonnerAvis ? (
            <form
              onSubmit={enregistrer}
              className="space-y-3 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-4"
            >
              <p className="text-sm font-semibold text-[#0F3D3E]">
                {aDejaUnAvis ? "Modifier mon avis" : "Donner mon avis"}
              </p>

              <Etoiles valeur={note} onChange={setNote} disabled={saving} />

              <div>
                <textarea
                  value={commentaire}
                  onChange={(e) =>
                    setCommentaire(e.target.value.slice(0, MAX_COMMENTAIRE))
                  }
                  rows={4}
                  placeholder="Partagez votre retour sur ce cours (facultatif)"
                  className="w-full resize-none rounded-xl border border-[#E4DFD3] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
                />
                <p className="mt-1 text-right text-[11px] text-[#737873]">
                  {commentaire.length}/{MAX_COMMENTAIRE}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2">
                {aDejaUnAvis ? (
                  <button
                    type="button"
                    onClick={supprimer}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 size={14} />
                    Supprimer
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1e5244] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  {aDejaUnAvis ? "Mettre à jour" : "Publier mon avis"}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-4 py-3 text-sm text-[#5C5A54]">
              <Lock size={16} className="mt-0.5 shrink-0 text-[#737873]" />
              {cours.estProprietaire
                ? "Vous êtes l'auteur de ce cours : vous pouvez consulter les avis, mais pas le noter."
                : "Inscrivez-vous à ce cours pour pouvoir le noter et donner votre avis."}
            </div>
          )}

          <div>
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
              <MessageSquare size={15} />
              Tous les avis ({avis.length})
            </p>

            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 size={22} className="animate-spin text-[#0F3D3E]" />
              </div>
            ) : avis.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E4DFD3] px-4 py-6 text-center text-sm text-[#737873]">
                Aucun avis pour le moment.
              </p>
            ) : (
              <ul className="space-y-3">
                {avis.map((a, i) => (
                  <li
                    key={`${a.dateCreation}-${i}`}
                    className={`rounded-xl border p-3.5 ${
                      a.estMoi
                        ? "border-[#2A6B59]/40 bg-[#EBF3F0]/60"
                        : "border-[#E4DFD3] bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F3D3E]">
                          {a.role === "medecin" ? "Dr " : ""}
                          {a.auteurNom}
                          {a.estMoi ? " (vous)" : ""}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E]/5 px-2 py-0.5 text-[11px] font-medium text-[#0F3D3E]">
                          {a.role === "medecin" ? (
                            <Stethoscope size={11} />
                          ) : (
                            <GraduationCap size={11} />
                          )}
                          {a.role === "medecin" ? "Médecin" : "Étudiant"}
                        </span>
                      </div>
                      <Etoiles valeur={a.note} taille={14} />
                    </div>

                    {a.commentaire && (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#3C3A34]">
                        {a.commentaire}
                      </p>
                    )}

                    <p className="mt-2 text-[11px] text-[#737873]">
                      {formatDate(a.dateModification || a.dateCreation)}
                      {a.dateModification ? " (modifié)" : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}