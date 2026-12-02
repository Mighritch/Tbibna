
import { useCallback, useEffect, useRef, useState } from "react";
import {
  X,
  Send,
  Loader2,
  ArrowLeft,
  Stethoscope,
  GraduationCap,
  MessageCircle,
} from "lucide-react";

const POLL_MESSAGES_MS = 4000;
const POLL_CONVERSATIONS_MS = 8000;
const MAX_LENGTH = 2000;

async function lireJson(res) {
  const text = await res.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Erreur serveur (${res.status}).`);
  }
}

function formatHeure(iso) {
  if (!iso) return "";

  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";

  const aujourdhui = new Date().toDateString() === d.toDateString();

  return aujourdhui
    ? d.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : d.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function RoleIcon({ role, size = 12 }) {
  return role === "medecin" ? (
    <Stethoscope size={size} />
  ) : (
    <GraduationCap size={size} />
  );
}

/**
 * Chat d'un cours.
 *
 * - Inscrit (étudiant ou médecin) : discussion privée avec le médecin auteur.
 * - Auteur : liste des conversations des inscrits + discussion avec chacun.
 *
 * Props : cours (id, titre, estProprietaire, medecin), onClose
 */
export default function ChatCours({ cours, onClose }) {
  const estAuteur = Boolean(cours.estProprietaire);
  const base = `/api/cours/${cours.id}/chat`;

  const [conversations, setConversations] = useState([]);
  const [participantId, setParticipantId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [interlocuteur, setInterlocuteur] = useState(null);
  const [saisie, setSaisie] = useState("");
  const [loading, setLoading] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [error, setError] = useState(null);

  const finRef = useRef(null);
  const dernierId = useRef(null);

  const nomAuteur = cours.medecin
    ? `Dr ${cours.medecin.prenom || ""} ${cours.medecin.nom || ""}`.trim()
    : "le médecin";

  const conversationActive = estAuteur
    ? conversations.find((c) => c.participantId === participantId)
    : null;

  // Récupérer les conversations sans modifier directement les états.
  const recupererConversations = useCallback(async () => {
    const res = await fetch(`${base}/conversations`, {
      credentials: "include",
    });

    const data = await lireJson(res);

    if (!res.ok) {
      throw new Error(
        data.error || "Impossible de charger les conversations."
      );
    }

    return data.conversations || [];
  }, [base]);

  // Récupérer les messages sans modifier directement les états.
  const recupererMessages = useCallback(async () => {
    const qs = estAuteur
      ? `?participantId=${encodeURIComponent(participantId)}`
      : "";

    const res = await fetch(`${base}/messages${qs}`, {
      credentials: "include",
    });

    const data = await lireJson(res);

    if (!res.ok) {
      throw new Error(data.error || "Impossible de charger les messages.");
    }

    return data;
  }, [base, estAuteur, participantId]);

  // Actualiser les conversations après un envoi de message.
  const chargerConversations = useCallback(async () => {
    if (!estAuteur) return;

    try {
      const data = await recupererConversations();
      setConversations(data);
    } catch (err) {
      setError(err.message);
    }
  }, [estAuteur, recupererConversations]);

  // Chargement et actualisation des conversations de l'auteur.
  useEffect(() => {
    if (!estAuteur) return;

    let annule = false;

    const actualiser = async () => {
      try {
        const data = await recupererConversations();

        if (!annule) {
          setConversations(data);
          setError(null);
        }
      } catch (err) {
        if (!annule) {
          setError(err.message);
        }
      } finally {
        if (!annule) {
          setLoading(false);
        }
      }
    };

    actualiser();

    const timer = setInterval(() => {
      if (!document.hidden) {
        actualiser();
      }
    }, POLL_CONVERSATIONS_MS);

    return () => {
      annule = true;
      clearInterval(timer);
    };
  }, [estAuteur, recupererConversations]);

  // Chargement et actualisation des messages.
  useEffect(() => {
    if (estAuteur && !participantId) return;

    let annule = false;
    dernierId.current = null;

    const actualiser = async (premierChargement = false) => {
      try {
        const data = await recupererMessages();

        if (!annule) {
          setMessages(data.messages || []);
          setInterlocuteur(data.participant || null);
          setError(null);
        }
      } catch (err) {
        if (!annule) {
          setError(err.message);
        }
      } finally {
        if (!annule && premierChargement) {
          setLoading(false);
        }
      }
    };

    actualiser(true);

    const timer = setInterval(() => {
      if (!document.hidden) {
        actualiser(false);
      }
    }, POLL_MESSAGES_MS);

    return () => {
      annule = true;
      clearInterval(timer);
    };
  }, [recupererMessages, estAuteur, participantId]);

  // Défilement vers le dernier message uniquement s'il y en a un nouveau.
  useEffect(() => {
    const dernier = messages[messages.length - 1]?.id;

    if (dernier && dernier !== dernierId.current) {
      dernierId.current = dernier;
      finRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [messages]);

  // Fermeture avec la touche Échap.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Envoyer un message.
  const envoyer = async (e) => {
    e?.preventDefault();

    const contenu = saisie.trim();

    if (!contenu || envoi) return;

    setEnvoi(true);
    setError(null);

    try {
      const res = await fetch(`${base}/messages`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contenu,
          participantId,
        }),
      });

      const data = await lireJson(res);

      if (!res.ok) {
        throw new Error(
          data.error || "Impossible d'envoyer le message."
        );
      }

      setMessages((prev) => [...prev, data.message]);
      setSaisie("");

      if (estAuteur) {
        chargerConversations();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  // Entrée pour envoyer, Maj + Entrée pour aller à la ligne.
  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      envoyer();
    }
  };

  // Sélectionner une conversation.
  const choisirConversation = (id) => {
    dernierId.current = null;
    setLoading(true);
    setMessages([]);
    setInterlocuteur(null);
    setError(null);
    setParticipantId(id);
  };

  const afficherZoneMessages = !estAuteur || participantId;

  const titreInterlocuteur = estAuteur
    ? interlocuteur?.nom ||
      conversationActive?.participantNom ||
      "Conversation"
    : nomAuteur;

  const peutEcrire =
    !estAuteur || conversationActive?.estInscrit !== false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) =>
        e.target === e.currentTarget && onClose()
      }
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-cours-titre"
        className={`flex h-[80vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl ${
          estAuteur ? "max-w-3xl" : "max-w-lg"
        }`}
      >
        {/* En-tête */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E4DFD3] px-5 py-3.5">
          <div className="min-w-0">
            <h2
              id="chat-cours-titre"
              className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F3D3E]"
            >
              <MessageCircle size={18} />
              {estAuteur
                ? "Messages des inscrits"
                : `Discuter avec ${nomAuteur}`}
            </h2>

            <p className="mt-0.5 truncate text-xs text-[#5C5A54]">
              {cours.titre}
            </p>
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

        <div className="flex min-h-0 flex-1">
          {/* Liste des conversations côté auteur */}
          {estAuteur && (
            <aside
              className={`w-full shrink-0 flex-col overflow-y-auto border-r border-[#E4DFD3] bg-[#FBF9F4] md:flex md:w-64 ${
                participantId ? "hidden" : "flex"
              }`}
            >
              {loading && !participantId ? (
                <div className="flex justify-center py-10">
                  <Loader2
                    size={20}
                    className="animate-spin text-[#0F3D3E]"
                  />
                </div>
              ) : conversations.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-[#737873]">
                  Aucun inscrit pour le moment.
                </p>
              ) : (
                <ul>
                  {conversations.map((c) => (
                    <li key={c.participantId}>
                      <button
                        type="button"
                        onClick={() =>
                          choisirConversation(c.participantId)
                        }
                        className={`flex w-full flex-col gap-0.5 border-b border-[#E4DFD3]/70 px-4 py-3 text-left transition hover:bg-white ${
                          participantId === c.participantId
                            ? "bg-white"
                            : ""
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#0F3D3E]">
                            <RoleIcon role={c.participantRole} />
                            <span className="truncate">
                              {c.participantNom}
                            </span>
                          </span>

                          {c.nonLus > 0 && (
                            <span className="rounded-full bg-[#2A6B59] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              {c.nonLus}
                            </span>
                          )}
                        </span>

                        <span className="truncate text-xs text-[#737873]">
                          {c.dernierMessage ||
                            "Aucun message — écrire en premier"}
                        </span>

                        {c.dateDernierMessage && (
                          <span className="text-[10px] text-[#9A978F]">
                            {formatHeure(c.dateDernierMessage)}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          )}

          {/* Zone des messages */}
          <section
            className={`min-w-0 flex-1 flex-col md:flex ${
              afficherZoneMessages ? "flex" : "hidden"
            }`}
          >
            {!afficherZoneMessages ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-[#737873]">
                <MessageCircle
                  size={28}
                  className="text-[#0F3D3E]/30"
                />
                Sélectionnez une conversation.
              </div>
            ) : (
              <>
                {/* En-tête de la conversation */}
                {estAuteur && (
                  <div className="flex items-center gap-2 border-b border-[#E4DFD3] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => setParticipantId(null)}
                      aria-label="Retour aux conversations"
                      className="text-[#5C5A54] hover:text-[#0F3D3E] md:hidden"
                    >
                      <ArrowLeft size={18} />
                    </button>

                    <span className="flex items-center gap-1.5 text-sm font-semibold text-[#0F3D3E]">
                      <RoleIcon role={interlocuteur?.role} />
                      {titreInterlocuteur}
                    </span>
                  </div>
                )}

                {/* Messages */}
                <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#FAF8F5] px-4 py-4">
                  {loading ? (
                    <div className="flex justify-center py-10">
                      <Loader2
                        size={20}
                        className="animate-spin text-[#0F3D3E]"
                      />
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="py-10 text-center text-sm text-[#737873]">
                      {estAuteur
                        ? "Aucun message. Écrivez à cet inscrit pour démarrer la discussion."
                        : `Posez vos questions à ${nomAuteur} sur ce cours.`}
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${
                          m.estMoi ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                            m.estMoi
                              ? "rounded-br-md bg-[#2A6B59] text-white"
                              : "rounded-bl-md border border-[#E6E1D5] bg-white text-[#3C3A34]"
                          }`}
                        >
                          {!m.estMoi && (
                            <p className="mb-0.5 text-[11px] font-semibold text-[#2A6B59]">
                              {m.deAuteur
                                ? `Dr ${m.expediteurNom}`
                                : m.expediteurNom}
                            </p>
                          )}

                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {m.contenu}
                          </p>

                          <p
                            className={`mt-1 text-right text-[10px] ${
                              m.estMoi
                                ? "text-white/70"
                                : "text-[#9A978F]"
                            }`}
                          >
                            {formatHeure(m.dateEnvoi)}
                            {m.estMoi && m.lu ? " · Lu" : ""}
                          </p>
                        </div>
                      </div>
                    ))
                  )}

                  <div ref={finRef} />
                </div>

                {/* Erreurs */}
                {error && (
                  <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                {/* Formulaire d'envoi */}
                {peutEcrire ? (
                  <form
                    onSubmit={envoyer}
                    className="flex items-end gap-2 border-t border-[#E4DFD3] bg-white px-4 py-3"
                  >
                    <textarea
                      value={saisie}
                      onChange={(e) =>
                        setSaisie(
                          e.target.value.slice(0, MAX_LENGTH)
                        )
                      }
                      onKeyDown={onKeyDown}
                      rows={2}
                      placeholder="Écrivez votre message… (Entrée pour envoyer)"
                      className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-[#E4DFD3] px-3 py-2 text-sm outline-none focus:border-[#0F3D3E]"
                    />

                    <button
                      type="submit"
                      disabled={envoi || !saisie.trim()}
                      aria-label="Envoyer"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2A6B59] text-white transition hover:bg-[#1e5244] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {envoi ? (
                        <Loader2
                          size={18}
                          className="animate-spin"
                        />
                      ) : (
                        <Send size={18} />
                      )}
                    </button>
                  </form>
                ) : (
                  <p className="border-t border-[#E4DFD3] bg-white px-4 py-3 text-center text-xs text-[#737873]">
                    Cet utilisateur s'est désinscrit du cours :
                    la conversation est en lecture seule.
                  </p>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
