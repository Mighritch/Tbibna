import { useCallback, useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";

const heure = (iso) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

export default function ChatEvenement({ evenement, onClose }) {
  const [messages, setMessages] = useState([]);
  const [texte, setTexte] = useState("");
  const [loading, setLoading] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [error, setError] = useState("");
  const [erreurEnvoi, setErreurEnvoi] = useState("");
  const fin = useRef(null);
  const url = `/api/evenements/${evenement.id}/messages`;

  const charger = useCallback(async () => {
    try {
      const res = await fetch(url, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Impossible de charger la discussion.");
      setMessages(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [url]);

  // Actualisation toutes les 5 secondes tant que la discussion est ouverte
  useEffect(() => {
    charger();
    const timer = setInterval(charger, 5000);
    return () => clearInterval(timer);
  }, [charger]);

  const dernierId = messages[messages.length - 1]?.id;
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "nearest" });
  }, [dernierId]);

  const envoyer = async (e) => {
    e.preventDefault();
    const contenu = texte.trim();
    if (!contenu || envoi) return;
    setEnvoi(true);
    setErreurEnvoi("");
    try {
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contenu }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Message non envoyé.");
      setTexte("");
      await charger();
    } catch (err) {
      setErreurEnvoi(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="flex h-[80vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E1D5] p-4">
          <div>
            <h2 className="text-lg font-bold text-[#0F3D3E]">Discussion du groupe</h2>
            <p className="text-sm text-[#737873]">{evenement.titre}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="text-[#0F3D3E]">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF8F5] p-4">
          {loading && <p className="text-sm text-[#737873]">Chargement...</p>}
          {!loading && !error && !messages.length && (
            <p className="text-center text-sm text-[#737873]">Aucun message pour le moment.</p>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.estMoi ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                  m.estMoi ? "bg-[#0F3D3E] text-white" : "border border-[#E6E1D5] bg-white text-[#181919]"
                }`}
              >
                {!m.estMoi && (
                  <p className="text-xs font-semibold text-[#2A6B59]">
                    {m.auteurNom}
                    {m.estOrganisateur && " · Organisateur"}
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words">{m.contenu}</p>
                <p className="mt-1 text-right text-[10px] opacity-70">{heure(m.creeLe)}</p>
              </div>
            </div>
          ))}
          <div ref={fin} />
        </div>

        {(error || erreurEnvoi) && <p className="bg-red-50 px-4 py-2 text-sm text-red-700">{erreurEnvoi || error}</p>}

        <form onSubmit={envoyer} className="flex gap-2 border-t border-[#E6E1D5] p-3">
          <input
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            maxLength={1000}
            placeholder="Écrire un message..."
            aria-label="Message"
            className="flex-1 rounded-xl border border-[#E6E1D5] px-3 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
          />
          <button
            type="submit"
            disabled={envoi || !texte.trim()}
            aria-label="Envoyer"
            className="rounded-xl bg-[#0F3D3E] px-4 text-white disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}