import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, MessageSquare, Pencil, Send, Star, Trash2 } from "lucide-react";

const fmt = (d) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }) : "";

const call = async (url, { method = "GET", body, signal } = {}) => {
  const res = await fetch(url, {
    method,
    signal,
    credentials: "include",
    headers: { Accept: "application/json", ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Une erreur est survenue");
  return data;
};

function Stars({ value = 0, size = 16, onChange, onHover }) {
  const interactive = typeof onChange === "function";
  return (
    <div className="flex items-center gap-0.5" onMouseLeave={() => onHover?.(0)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const Tag = interactive ? "button" : "span";
        return (
          <Tag
            key={n}
            {...(interactive && {
              type: "button",
              onClick: () => onChange(n),
              onMouseEnter: () => onHover?.(n),
              "aria-label": `${n} étoile${n > 1 ? "s" : ""}`,
            })}
            className={interactive ? "transition hover:scale-110" : ""}
          >
            <Star
              size={size}
              className={n <= value ? "fill-[#F4C95D] text-[#F4C95D]" : "text-[#D6D1C4]"}
            />
          </Tag>
        );
      })}
    </div>
  );
}

/**
 * Notes & commentaires d'une activité (étudiants ET médecins).
 * - Tout le monde voit la moyenne et la liste des avis.
 * - Seuls les inscrits (hors créateur de l'activité) peuvent noter / commenter.
 *
 * Props :
 *  - activiteId
 *  - isParticipant : (optionnel) sert à recharger les droits quand l'inscription change
 */
export default function AvisActivite({ activiteId, isParticipant }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(0);
  const [hover, setHover] = useState(0);
  const [commentaire, setCommentaire] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    call(`/api/activites/${activiteId}/avis`, { signal: controller.signal })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [activiteId, isParticipant]);

  const startEdit = () => {
    setNote(data?.monAvis?.note ?? 0);
    setCommentaire(data?.monAvis?.commentaire ?? "");
    setEditing(true);
    setError(null);
    setSuccess(null);
  };

  const cancelEdit = () => {
    setEditing(false);
    setNote(0);
    setCommentaire("");
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (note < 1) {
      setError("Veuillez choisir une note entre 1 et 5 étoiles.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const d = await call(`/api/activites/${activiteId}/avis`, {
        method: "POST",
        body: { note, commentaire },
      });
      setData(d);
      setSuccess(d.message);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Supprimer votre avis ?")) return;
    setSaving(true);
    setError(null);
    try {
      const d = await call(`/api/activites/${activiteId}/avis`, { method: "DELETE" });
      setData(d);
      setSuccess(d.message);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const showForm = data?.peutNoter && (editing || !data.monAvis);

  return (
    <div className="border-t border-[#E4DFD3] pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
          <MessageSquare size={16} />
          Notes et commentaires
        </h4>
        {data && data.total > 0 && (
          <div className="flex items-center gap-2">
            <Stars value={Math.round(data.moyenne)} />
            <span className="text-sm font-semibold text-[#0F3D3E]">{data.moyenne}/5</span>
            <span className="text-xs text-[#737873]">({data.total} avis)</span>
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="flex justify-center py-6">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0F3D3E] border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle size={16} />
              {error}
            </div>
          )}
          {success && !error && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 size={16} />
              {success}
            </div>
          )}

          {showForm && (
            <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] p-4">
              <p className="text-sm font-medium text-[#0F3D3E]">
                {data.monAvis ? "Modifier mon avis" : "Donnez votre avis sur cette activité"}
              </p>
              <Stars value={hover || note} size={26} onChange={setNote} onHover={setHover} />
              <textarea
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Votre commentaire (optionnel)..."
                className="w-full rounded-xl border border-[#E4DFD3] bg-white px-4 py-3 text-sm text-[#0F3D3E] outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={saving || note < 1}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#082829] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Send size={14} />
                  )}
                  {data.monAvis ? "Enregistrer" : "Publier mon avis"}
                </button>
                {data.monAvis && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                  >
                    Annuler
                  </button>
                )}
                <span className="ml-auto text-xs text-[#737873]">{commentaire.length}/1000</span>
              </div>
            </form>
          )}

          {data && !data.peutNoter && !data.estProprietaire && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Inscrivez-vous à cette activité pour pouvoir la noter et laisser un commentaire.
            </p>
          )}
          {data?.estProprietaire && (
            <p className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#5C5A54]">
              Vous ne pouvez pas noter votre propre activité, mais vous pouvez consulter les avis des participants.
            </p>
          )}

          {data && data.avis.length === 0 ? (
            <p className="py-4 text-center text-sm text-[#737873]">Aucun avis pour le moment.</p>
          ) : (
            data?.avis.map((a) => (
              <div
                key={a.id}
                className={`rounded-xl border p-4 ${
                  a.isMine ? "border-[#0F3D3E]/30 bg-[#0F3D3E]/5" : "border-[#E4DFD3] bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                      {a.auteurNom}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          a.auteurType === "medecin" ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"
                        }`}
                      >
                        {a.auteurType === "medecin" ? "Médecin" : "Étudiant"}
                      </span>
                      {a.isMine && <span className="text-xs font-normal text-[#737873]">(vous)</span>}
                    </p>
                    <p className="text-xs text-[#737873]">
                      {fmt(a.createdAt)}
                      {a.updatedAt && " · modifié"}
                    </p>
                  </div>
                  <Stars value={a.note} size={14} />
                </div>

                {a.commentaire && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-[#5C5A54]">{a.commentaire}</p>
                )}

                {a.isMine && !editing && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={startEdit}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DFD3] bg-white px-3 py-1.5 text-xs font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
                    >
                      <Pencil size={12} />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 size={12} />
                      Supprimer
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
