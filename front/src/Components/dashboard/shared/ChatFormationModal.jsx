import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";

const API = "http://localhost:8000/api/formations";

const lire = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Le chat est indisponible.");
  return data;
};

export default function ChatFormationModal({ formation, onClose }) {
  const [messages, setMessages] = useState(null);
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const fin = useRef(null);
  const url = `${API}/${formation.id}/messages`;

  // Actualisation toutes les 4 secondes
  useEffect(() => {
    let actif = true;
    let minuteur;
    const charger = async () => {
      try {
        const data = await lire(await fetch(url, { credentials: "include" }));
        if (actif) {
          setMessages(data);
          setErreur("");
        }
      } catch (err) {
        if (actif) setErreur(err.message);
      }
      if (actif) minuteur = setTimeout(charger, 4000);
    };
    charger();
    return () => {
      actif = false;
      clearTimeout(minuteur);
    };
  }, [url]);

  const dernierId = messages?.at(-1)?.id;
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "nearest" });
  }, [dernierId]);

  const envoyer = async (e) => {
    e.preventDefault();
    if (!texte.trim() || envoi) return;
    setEnvoi(true);
    try {
      const message = await lire(await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contenu: texte }),
      }));
      setMessages((prev) => [...(prev || []).filter((m) => m.id !== message.id), message]);
      setTexte("");
      setErreur("");
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-label="Chat de la formation" className="flex h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E1D5] px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-bold text-[#0F3D3E]">Chat du groupe</h2>
            <p className="truncate text-sm text-[#737873]">{formation.titre}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="text-[#0F3D3E]"><X size={20} /></button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF8F5] p-4">
          {messages === null && !erreur && <p className="text-sm text-[#737873]">Chargement...</p>}
          {messages?.length === 0 && <p className="text-sm text-[#737873]">Aucun message. Écrivez le premier.</p>}
          {messages?.map((m) => (
            <div key={m.id} className={`flex ${m.isMine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${m.isMine ? "bg-[#0F3D3E] text-white" : "border border-[#E6E1D5] bg-white text-[#181919]"}`}>
                <p className="text-xs font-semibold opacity-80">
                  {m.isMine ? "Vous" : m.auteur}{m.formateur && " (formateur)"}
                </p>
                <p className="whitespace-pre-wrap break-words text-sm">{m.contenu}</p>
                <p className="mt-1 text-right text-[10px] opacity-60">
                  {new Date(m.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                </p>
              </div>
            </div>
          ))}
          <div ref={fin} />
        </div>

        {erreur && <p className="bg-red-50 px-5 py-2 text-sm text-red-700">{erreur}</p>}

        <form onSubmit={envoyer} className="flex gap-2 border-t border-[#E6E1D5] p-3">
          <input value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={1000} placeholder="Votre message" aria-label="Votre message"
            className="min-w-0 flex-1 rounded-xl border border-[#E6E1D5] px-3 py-2.5 text-sm outline-none focus:border-[#0F3D3E]" />
          <button type="submit" disabled={envoi || !texte.trim()} aria-label="Envoyer" className="rounded-xl bg-[#0F3D3E] px-4 text-white disabled:opacity-50">
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}