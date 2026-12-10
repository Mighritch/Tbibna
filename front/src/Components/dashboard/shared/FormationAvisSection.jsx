import { useState } from "react";
import { Star, MessageSquare, Send, Trash2, Loader2 } from "lucide-react";

const API = "http://localhost:8000/api/formations";

export function StarRatingDisplay({ note, count, size = 14 }) {
  const hasRatings = count > 0 && note != null;
  const rounded = hasRatings ? Math.round(note) : 0;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={size}
            className={
              hasRatings && star <= rounded
                ? "fill-amber-400 text-amber-400"
                : "text-[#D4CFC4]"
            }
          />
        ))}
      </span>
      {hasRatings ? (
        <span className="font-semibold text-[#0F3D3E]">
          {Number(note).toFixed(1)}{" "}
          <span className="font-normal text-[#737873]">({count} avis)</span>
        </span>
      ) : (
        <span className="text-[#737873]">Aucun avis</span>
      )}
    </span>
  );
}

function AvisForm({ formation, onFormationUpdated }) {
  const [note, setNote] = useState(formation?.monAvis?.note || 0);
  const [hoverNote, setHoverNote] = useState(0);
  const [commentaire, setCommentaire] = useState(formation?.monAvis?.commentaire || "");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (note < 1 || note > 5) {
      setFeedback({ type: "error", text: "Veuillez sélectionner une note entre 1 et 5 étoiles." });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch(`${API}/${formation.id}/avis`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          note,
          commentaire: commentaire.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || "Impossible d'enregistrer votre avis.");
      }

      const wasUpdate = Boolean(formation.monAvis);
      onFormationUpdated(data);
      setFeedback({
        type: "success",
        text: wasUpdate ? "Votre avis a été mis à jour." : "Merci ! Votre avis a été publié.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (deleting || !formation?.monAvis) return;
    setDeleting(true);
    setFeedback(null);

    try {
      const res = await fetch(`${API}/${formation.id}/avis`, {
        method: "DELETE",
        credentials: "include",
        headers: { Accept: "application/json" },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || "Impossible de supprimer votre avis.");
      }

      setNote(0);
      setCommentaire("");
      onFormationUpdated(data);
      setFeedback({ type: "success", text: "Votre avis a été supprimé." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#0F3D3E]">
          {formation.monAvis ? "Modifier votre évaluation :" : "Évaluer cette formation :"}
        </span>
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Note sur 5">
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= (hoverNote || note);
            return (
              <button
                key={star}
                type="button"
                onClick={() => setNote(star)}
                onMouseEnter={() => setHoverNote(star)}
                onMouseLeave={() => setHoverNote(0)}
                aria-label={`${star} étoile${star > 1 ? "s" : ""}`}
                className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
              >
                <Star
                  size={22}
                  className={
                    active
                      ? "fill-amber-400 text-amber-400"
                      : "text-[#C5BFB2] hover:text-amber-300"
                  }
                />
              </button>
            );
          })}
          {note > 0 && (
            <span className="ml-1.5 text-xs font-semibold text-[#0F3D3E]">
              {note}/5
            </span>
          )}
        </div>
      </div>

      <textarea
        rows={3}
        maxLength={1000}
        value={commentaire}
        onChange={(e) => setCommentaire(e.target.value)}
        placeholder="Partagez votre retour d'expérience sur le contenu, la pédagogie ou l'organisation (optionnel)..."
        className="w-full rounded-xl border border-[#E6E1D5] bg-white px-3.5 py-2.5 text-sm text-[#0F3D3E] placeholder-[#737873] focus:border-[#0F3D3E] focus:outline-none"
      />

      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.type === "error" ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {formation.monAvis && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting || submitting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          >
            {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            Supprimer mon avis
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || deleting || note < 1}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D3E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          {formation.monAvis ? "Mettre à jour" : "Publier mon avis"}
        </button>
      </div>
    </form>
  );
}

export default function FormationAvisSection({ formation, onFormationUpdated }) {
  const avisList = Array.isArray(formation?.avisList) ? formation.avisList : [];

  return (
    <div className="space-y-4 border-t border-[#E6E1D5] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 font-semibold text-[#0F3D3E]">
          <MessageSquare size={16} className="text-[#2A6B59]" />
          Notes & Avis des participants
        </h3>
        <StarRatingDisplay
          note={formation.moyenneNote}
          count={formation.nombreAvis ?? avisList.length}
          size={16}
        />
      </div>

      {formation.canRate ? (
        <AvisForm
          key={formation.id}
          formation={formation}
          onFormationUpdated={onFormationUpdated}
        />
      ) : (
        !formation.isMine &&
        formation.statut === "acceptee" && (
          <p className="rounded-xl border border-dashed border-[#E6E1D5] bg-[#FAF8F5] px-4 py-2.5 text-xs text-[#737873]">
            Inscrivez-vous à cette formation pour pouvoir attribuer une note et publier un avis.
          </p>
        )
      )}

      {avisList.length === 0 ? (
        <p className="py-3 text-center text-xs text-[#737873]">
          Aucun commentaire publié pour cette formation pour le moment.
        </p>
      ) : (
        <ul className="space-y-3">
          {avisList.map((avis, idx) => (
            <li
              key={avis.userEmail || idx}
              className={`rounded-xl border p-3.5 ${
                avis.isMine
                  ? "border-[#0F3D3E]/30 bg-[#F3EFE6]/40"
                  : "border-[#E6E1D5] bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#0F3D3E]">
                    {avis.auteur}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      avis.profil === "Médecin"
                        ? "bg-[#F3EFE6] text-[#0F3D3E]"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {avis.profil}
                  </span>
                  {avis.isMine && (
                    <span className="rounded-full bg-[#0F3D3E] px-2 py-0.5 text-[10px] font-medium text-white">
                      Vous
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        className={
                          s <= avis.note
                            ? "fill-amber-400 text-amber-400"
                            : "text-[#D4CFC4]"
                        }
                      />
                    ))}
                  </span>
                  {avis.updatedAt && (
                    <span className="text-[11px] text-[#737873]">
                      {new Date(avis.updatedAt).toLocaleDateString("fr-FR")}
                    </span>
                  )}
                </div>
              </div>

              {avis.commentaire && (
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#4A4D4A]">
                  {avis.commentaire}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}