import { useEffect, useState } from "react";
import { X, Star, Eye, EyeOff, Flag, Trash2 } from "lucide-react";

export default function AvisEvenement({ evenement, onClose }) {
  const [data, setData] = useState(null);
  const [texte, setTexte] = useState("");
  const [signalement, setSignalement] = useState(null); // { id, motif }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/evenements/${evenement.id}/avis`;

  const appeler = async (chemin = "", method = "GET", body) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url + chemin, {
        method,
        credentials: "include",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Une erreur est survenue. Réessayez.");
      setData(json);
      return json;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    appeler().then((json) => setTexte(json?.avis.find((a) => a.estMoi)?.commentaire ?? ""));
  }, [evenement.id]);

  const monAvis = data?.avis.find((a) => a.estMoi);
  const lien = "inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F3D3E]/50 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Avis</h2>
            <p className="text-sm text-[#737873]">{evenement.titre}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="p-2 text-[#737873]">
            <X size={20} />
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {data?.peutPublier && (
          <div className="mb-5">
            <textarea value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={500} rows={3}
              aria-label="Votre avis" placeholder="Qu'avez-vous pensé de cet évènement ?"
              className="w-full rounded-xl border border-[#E6E1D5] p-3 text-sm outline-none focus:border-[#2A6B59]" />
            <button type="button" disabled={busy || !texte.trim()}
              onClick={() => appeler("", "POST", { commentaire: texte })}
              className="mt-2 rounded-xl bg-[#2A6B59] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {monAvis ? "Modifier mon avis" : "Publier mon avis"}
            </button>
          </div>
        )}

        {!data && !error && <p className="text-sm text-[#737873]">Chargement...</p>}
        {data && data.avis.length === 0 && <p className="text-sm text-[#737873]">Aucun avis pour le moment.</p>}

        <ul className="space-y-3">
          {data?.avis.map((a) => (
            <li key={a.id} className={`rounded-xl border border-[#E6E1D5] p-4 ${a.masque ? "bg-gray-100" : "bg-[#FAF8F5]"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-[#0F3D3E]">{a.auteurNom}</strong>
                <span className="flex items-center gap-2 text-xs text-[#737873]">
                  {a.note && (<span className="flex items-center gap-1"><Star size={12} className="fill-amber-400 text-amber-400" />{a.note}/5</span>)}
                  {new Date(a.date).toLocaleDateString("fr-FR")}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line break-words text-sm text-[#4A4D4A]">{a.commentaire}</p>
              {a.masque && <p className="mt-2 text-xs font-semibold text-amber-700">Avis masqué aux autres participants</p>}

              <div className="mt-3 flex flex-wrap gap-4">
                {a.estMoi && (
                  <button type="button" disabled={busy} className={`${lien} text-red-600`}
                    onClick={async () => (await appeler("", "DELETE")) && setTexte("")}>
                    <Trash2 size={13} /> Supprimer
                  </button>
                )}
                {data.estOrganisateur && (
                  <>
                    <button type="button" disabled={busy} className={`${lien} text-[#0F3D3E]`}
                      onClick={() => appeler(`/${a.id}/masquer`, "PATCH", { masque: !a.masque })}>
                      {a.masque ? <Eye size={13} /> : <EyeOff size={13} />} {a.masque ? "Afficher" : "Masquer"}
                    </button>
                    <button type="button" disabled={busy || a.signale} className={`${lien} text-red-600`}
                      onClick={() => setSignalement({ id: a.id, motif: "" })}>
                      <Flag size={13} /> {a.signale ? "Signalé" : "Signaler"}
                    </button>
                  </>
                )}
              </div>

              {signalement?.id === a.id && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <input value={signalement.motif} maxLength={300} autoFocus aria-label="Motif du signalement"
                    onChange={(e) => setSignalement({ id: a.id, motif: e.target.value })}
                    placeholder="Motif du signalement"
                    className="min-w-0 flex-1 rounded-lg border border-[#E6E1D5] px-3 py-1.5 text-sm" />
                  <button type="button" disabled={busy || !signalement.motif.trim()}
                    onClick={async () => (await appeler(`/${a.id}/signaler`, "POST", { motif: signalement.motif })) && setSignalement(null)}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                    Envoyer
                  </button>
                  <button type="button" onClick={() => setSignalement(null)} className={lien}>Annuler</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}