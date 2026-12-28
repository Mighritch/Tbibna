import { useState } from "react";
import { Eye, EyeOff, Flag } from "lucide-react";

const API = "http://localhost:8000/api/formations";
const btn =
  "inline-flex items-center gap-1 rounded-lg border border-[#E6E1D5] px-3 py-1.5 text-xs font-semibold text-[#0F3D3E] hover:bg-[#F3EFE6] disabled:opacity-50";

export default function ModerationAvis({ formation, onFormationUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [signalement, setSignalement] = useState(null); // { email, motif }

  const avis = (formation.avisList ?? []).filter((a) => !a.isMine);
  if (!formation.isMine || avis.length === 0) return null;

  const envoyer = async (action, body) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API}/${formation.id}/avis/${action}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Action impossible.");
      onFormationUpdated(data);
      setSignalement(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 border-t border-[#E6E1D5] pt-4">
      <h3 className="mb-3 font-serif text-lg font-semibold text-[#0F3D3E]">Modération des avis</h3>
      {error && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ul className="space-y-3">
        {avis.map((a) => (
          <li key={a.userEmail} className="rounded-xl border border-[#E6E1D5] p-3">
            <p className="text-sm font-semibold text-[#181919]">
              {a.auteur} · {a.note}/5
              {a.masque && <span className="ml-2 text-xs text-red-700">Masqué</span>}
            </p>
            <p className="mt-1 break-words text-sm text-[#737873]">{a.commentaire || "Sans commentaire"}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={btn} disabled={busy}
                onClick={() => envoyer("masquer", { email: a.userEmail, masque: !a.masque })}>
                {a.masque ? <Eye size={14} /> : <EyeOff size={14} />}
                {a.masque ? "Réafficher" : "Masquer"}
              </button>
              <button type="button" className={btn} disabled={busy || a.signale}
                onClick={() => setSignalement({ email: a.userEmail, motif: "" })}>
                <Flag size={14} /> {a.signale ? "Signalé" : "Signaler"}
              </button>
            </div>
            {signalement?.email === a.userEmail && (
              <div className="mt-2 flex gap-2">
                <input
                  value={signalement.motif}
                  maxLength={300}
                  onChange={(e) => setSignalement({ ...signalement, motif: e.target.value })}
                  placeholder="Motif du signalement"
                  aria-label="Motif du signalement"
                  className="min-w-0 flex-1 rounded-lg border border-[#E6E1D5] px-3 py-1.5 text-sm"
                />
                <button type="button" className={btn} disabled={busy || !signalement.motif.trim()}
                  onClick={() => envoyer("signaler", signalement)}>
                  Envoyer
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}