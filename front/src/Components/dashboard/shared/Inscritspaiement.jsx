import { useEffect, useState } from "react";

const MODES = { especes: "Espèces", carte: "Carte bancaire", virement: "Virement" };

// Utilisation : <InscritsPaiement evenementId={evenement.id} />
export default function InscritsPaiement({ evenementId }) {
  const [inscrits, setInscrits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enCours, setEnCours] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let actif = true;
    setLoading(true);
    setError("");

    fetch(`/api/evenements/${evenementId}/inscrits`, { credentials: "include" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Chargement impossible.");
        if (actif) setInscrits(data);
      })
      .catch((err) => actif && setError(err.message))
      .finally(() => actif && setLoading(false));

    return () => {
      actif = false;
    };
  }, [evenementId]);

  const confirmer = async (inscrit) => {
    if (!window.confirm(`Confirmer la réception du paiement de ${inscrit.nom} ?`)) return;

    setEnCours(inscrit.id);
    setError("");

    try {
      const res = await fetch(`/api/evenements/${evenementId}/inscrits/${inscrit.id}/paiement`, {
        method: "PATCH",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Confirmation impossible.");

      setInscrits((liste) => liste.map((i) => (i.id === inscrit.id ? { ...i, ...data } : i)));
    } catch (err) {
      setError(err.message);
    } finally {
      setEnCours(null);
    }
  };

  if (loading) return <p className="text-sm text-[#737873]">Chargement...</p>;

  return (
    <div className="space-y-3">
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!error && !inscrits.length && <p className="text-sm text-[#737873]">Aucun inscrit.</p>}

      {inscrits.map((i) => (
        <div
          key={i.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E1D5] bg-white px-4 py-3"
        >
          <div>
            <p className="text-sm font-semibold text-[#0F3D3E]">{i.nom}</p>
            <p className="text-xs text-[#737873]">
              {i.role === "medecin" ? "Médecin" : i.role === "etudiant" ? "Étudiant" : "—"}
              {i.email && ` · ${i.email}`}
              {i.modePaiement && ` · ${MODES[i.modePaiement]}`}
              {i.carteDerniers4 && ` •••• ${i.carteDerniers4}`}
            </p>
          </div>

          {!i.paiementRequis ? (
            <span className="text-sm text-[#737873]">Gratuit</span>
          ) : i.paiementConfirme ? (
            <span className="text-sm font-semibold text-[#2A6B59]">Paiement confirmé</span>
          ) : (
            <button
              type="button"
              onClick={() => confirmer(i)}
              disabled={enCours !== null}
              className="rounded-xl bg-[#0F3D3E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {enCours === i.id ? "Confirmation..." : "Confirmer le paiement"}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}