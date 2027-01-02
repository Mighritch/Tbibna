import { useEffect, useState } from "react";
import {
  FileText, Layers, Loader2, Plus, RotateCw, Save, Shuffle,
  Sparkles, Trash2, X, ChevronLeft, ChevronRight,
} from "lucide-react";

const MAX_RESUME = 15000;
const MAX_CARDS = 40;

async function apiJson(url, { method = "GET", body } = {}) {
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
  return data;
}

export default function RevisionCoursModal({ cours, onClose, onSaved }) {
  const [tab, setTab] = useState("resume"); // resume | flashcards
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Résumé
  const [resumeText, setResumeText] = useState("");
  const [resumeSource, setResumeSource] = useState("manuel");
  const [resumeDate, setResumeDate] = useState(null);
  const [resumeStyle, setResumeStyle] = useState("structure");
  const [savingResume, setSavingResume] = useState(false);
  const [generatingResume, setGeneratingResume] = useState(false);

  // Flashcards
  const [cartes, setCartes] = useState([]);
  const [fcDate, setFcDate] = useState(null);
  const [fcMode, setFcMode] = useState("edition"); // edition | revision
  const [fcCount, setFcCount] = useState(6);
  const [fcAppend, setFcAppend] = useState(true);
  const [savingFc, setSavingFc] = useState(false);
  const [generatingFc, setGeneratingFc] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Options IA communes
  const [hasNote, setHasNote] = useState(false);
  const [inclureNotes, setInclureNotes] = useState(true);
  const [texteSource, setTexteSource] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [rData, fData] = await Promise.all([
          apiJson(`/api/cours/${cours.id}/resume`),
          apiJson(`/api/cours/${cours.id}/flashcards`),
        ]);
        if (!active) return;

        setResumeText(rData.resume?.contenu || "");
        setResumeSource(rData.resume?.source || "manuel");
        setResumeDate(rData.resume?.dateModification || rData.resume?.dateCreation || null);

        setCartes(Array.isArray(fData.flashcards?.cartes) ? fData.flashcards.cartes : []);
        setFcDate(fData.flashcards?.dateModification || fData.flashcards?.dateCreation || null);

        setHasNote(Boolean(rData.aNotePersonnelle || fData.aNotePersonnelle));
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [cours.id]);

  useEffect(() => {
    if (!feedback) return undefined;
    const t = setTimeout(() => setFeedback(null), 3500);
    return () => clearTimeout(t);
  }, [feedback]);

  const safeIndex = cartes.length > 0 ? Math.min(cardIndex, cartes.length - 1) : 0;

  // ---------- Actions Résumé ----------
  const genererResumeIA = async () => {
    try {
      setGeneratingResume(true);
      setError(null);
      const data = await apiJson(`/api/cours/${cours.id}/resume/generer-ia`, {
        method: "POST",
        body: { style: resumeStyle, inclureNotes: hasNote && inclureNotes, texteSource },
      });
      setResumeText(data.contenu || "");
      setResumeSource("ia");
      setFeedback("Résumé généré par l'IA. Pensez à l'enregistrer s'il vous convient !");
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingResume(false);
    }
  };

  const sauvegarderResume = async () => {
    try {
      setSavingResume(true);
      setError(null);
      const data = await apiJson(`/api/cours/${cours.id}/resume`, {
        method: "POST",
        body: { contenu: resumeText, source: resumeSource },
      });
      setResumeDate(data.resume?.dateModification || null);
      setFeedback(data.message);
      onSaved?.(cours.id, { aResume: Boolean(data.aResume) });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingResume(false);
    }
  };

  const supprimerResume = async () => {
    if (!window.confirm("Supprimer votre résumé pour ce cours ?")) return;
    try {
      setSavingResume(true);
      setError(null);
      const data = await apiJson(`/api/cours/${cours.id}/resume`, { method: "DELETE" });
      setResumeText("");
      setResumeSource("manuel");
      setResumeDate(null);
      setFeedback(data.message);
      onSaved?.(cours.id, { aResume: false });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingResume(false);
    }
  };

  // ---------- Actions Flashcards ----------
  const ajouterCarte = () => {
    if (cartes.length >= MAX_CARDS) {
      setError(`Limite atteinte (${MAX_CARDS} flashcards maximum).`);
      return;
    }
    setCartes((prev) => [
      ...prev,
      { id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, question: "", reponse: "", source: "manuel" },
    ]);
  };

  const modifierCarte = (id, champ, valeur) => {
    setCartes((prev) => prev.map((c) => (c.id === id ? { ...c, [champ]: valeur } : c)));
  };

  const supprimerCarte = (id) => {
    setCartes((prev) => prev.filter((c) => c.id !== id));
    setFlipped(false);
  };

  const genererFlashcardsIA = async () => {
    try {
      setGeneratingFc(true);
      setError(null);
      const data = await apiJson(`/api/cours/${cours.id}/flashcards/generer-ia`, {
        method: "POST",
        body: { nombre: Number(fcCount), inclureNotes: hasNote && inclureNotes, texteSource },
      });
      const nouvelles = Array.isArray(data.cartes) ? data.cartes : [];
      setCartes((prev) => (fcAppend ? [...prev, ...nouvelles].slice(0, MAX_CARDS) : nouvelles));
      setFcMode("edition");
      setCardIndex(0);
      setFlipped(false);
      setFeedback(`${nouvelles.length} flashcard(s) générée(s) par l'IA. Pensez à enregistrer !`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingFc(false);
    }
  };

  const sauvegarderFlashcards = async () => {
    try {
      setSavingFc(true);
      setError(null);
      const data = await apiJson(`/api/cours/${cours.id}/flashcards`, {
        method: "POST",
        body: { cartes },
      });
      setCartes(Array.isArray(data.flashcards?.cartes) ? data.flashcards.cartes : []);
      setFcDate(data.flashcards?.dateModification || null);
      setFeedback(data.message);
      onSaved?.(cours.id, { nombreFlashcards: data.nombreFlashcards || 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingFc(false);
    }
  };

  const supprimerToutesFlashcards = async () => {
    if (!window.confirm("Supprimer toutes vos flashcards pour ce cours ?")) return;
    try {
      setSavingFc(true);
      setError(null);
      const data = await apiJson(`/api/cours/${cours.id}/flashcards`, { method: "DELETE" });
      setCartes([]);
      setFcDate(null);
      setCardIndex(0);
      setFlipped(false);
      setFeedback(data.message);
      onSaved?.(cours.id, { nombreFlashcards: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingFc(false);
    }
  };

  const melangerCartes = () => {
    setCartes((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setCardIndex(0);
    setFlipped(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6E1D5] bg-[#FBF9F4] shadow-2xl">
        {/* En-tête */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E1D5] bg-[#0F3D3E] px-6 py-4 text-white">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#F4C95D]">Résumé & Flashcards</h2>
            <p className="mt-0.5 text-xs text-white/80 line-clamp-1">{cours.titre}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Onglets */}
        <div className="flex border-b border-[#E6E1D5] bg-white px-6">
          <button
            type="button"
            onClick={() => setTab("resume")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
              tab === "resume"
                ? "border-[#2A6B59] text-[#0F3D3E]"
                : "border-transparent text-[#737873] hover:text-[#0F3D3E]"
            }`}
          >
            <FileText size={16} /> Résumé
          </button>
          <button
            type="button"
            onClick={() => setTab("flashcards")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
              tab === "flashcards"
                ? "border-[#2A6B59] text-[#0F3D3E]"
                : "border-transparent text-[#737873] hover:text-[#0F3D3E]"
            }`}
          >
            <Layers size={16} /> Flashcards
            <span className="rounded-full bg-[#EBF3F0] px-2 py-0.5 text-xs text-[#2A6B59]">
              {cartes.length}
            </span>
          </button>
        </div>

        {/* Contenu */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 size={32} className="animate-spin text-[#2A6B59]" />
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}
              {feedback && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {feedback}
                </div>
              )}

              {/* Contexte optionnel pour l'IA */}
              <div className="mb-5 rounded-xl border border-[#E6E1D5] bg-white p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#2A6B59]">
                  <Sparkles size={14} /> Assistant IA (optionnel)
                </p>
                <div className="space-y-2.5">
                  {hasNote && (
                    <label className="flex items-center gap-2 text-xs text-[#3C3A34]">
                      <input
                        type="checkbox"
                        checked={inclureNotes}
                        onChange={(e) => setInclureNotes(e.target.checked)}
                        className="rounded border-[#E6E1D5] text-[#2A6B59] focus:ring-[#2A6B59]"
                      />
                      Inclure mes notes personnelles du cours pour personnaliser la génération
                    </label>
                  )}
                  <textarea
                    value={texteSource}
                    onChange={(e) => setTexteSource(e.target.value)}
                    rows={2}
                    placeholder="Collez ici un extrait du cours si vous voulez que l'IA s'appuie dessus (optionnel)..."
                    className="w-full rounded-lg border border-[#E6E1D5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#0F3D3E] outline-none focus:border-[#2A6B59]"
                  />
                </div>
              </div>

              {tab === "resume" ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <select
                        value={resumeStyle}
                        onChange={(e) => setResumeStyle(e.target.value)}
                        className="rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-xs font-medium text-[#0F3D3E] outline-none focus:border-[#2A6B59]"
                      >
                        <option value="court">Style : Court</option>
                        <option value="structure">Style : Structuré</option>
                        <option value="detaille">Style : Détaillé</option>
                      </select>
                      <button
                        type="button"
                        onClick={genererResumeIA}
                        disabled={generatingResume}
                        className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:opacity-60"
                      >
                        {generatingResume ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                        Générer avec l&apos;IA
                      </button>
                    </div>
                    <span className="text-xs text-[#737873]">
                      {resumeText.length} / {MAX_RESUME}
                      {resumeDate ? ` · Modifié le ${resumeDate}` : ""}
                    </span>
                  </div>

                  <textarea
                    value={resumeText}
                    onChange={(e) => {
                      setResumeText(e.target.value);
                      if (resumeSource === "ia") setResumeSource("manuel");
                    }}
                    rows={12}
                    maxLength={MAX_RESUME}
                    placeholder="Rédigez votre propre résumé ici, ou cliquez sur « Générer avec l'IA »..."
                    className="w-full rounded-xl border border-[#E6E1D5] bg-white p-4 text-sm leading-relaxed text-[#0F3D3E] outline-none transition focus:border-[#2A6B59] focus:ring-2 focus:ring-[#2A6B59]/20"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={supprimerResume}
                      disabled={savingResume || !resumeDate}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                    >
                      <Trash2 size={14} /> Supprimer
                    </button>
                    <button
                      type="button"
                      onClick={sauvegarderResume}
                      disabled={savingResume}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e5244] disabled:opacity-60"
                    >
                      {savingResume ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                      Enregistrer le résumé
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Barre d'actions Flashcards */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFcMode("edition")}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          fcMode === "edition"
                            ? "bg-[#0F3D3E] text-white"
                            : "border border-[#E6E1D5] bg-white text-[#0F3D3E]"
                        }`}
                      >
                        Éditer
                      </button>
                      <button
                        type="button"
                        onClick={() => { setFcMode("revision"); setFlipped(false); }}
                        disabled={cartes.length === 0}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                          fcMode === "revision"
                            ? "bg-[#0F3D3E] text-white"
                            : "border border-[#E6E1D5] bg-white text-[#0F3D3E]"
                        }`}
                      >
                        Réviser
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={fcCount}
                        onChange={(e) => setFcCount(e.target.value)}
                        className="rounded-xl border border-[#E6E1D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F3D3E]"
                      >
                        <option value={5}>5 cartes</option>
                        <option value={6}>6 cartes</option>
                        <option value={10}>10 cartes</option>
                        <option value={15}>15 cartes</option>
                      </select>
                      <label className="flex items-center gap-1 text-xs text-[#5C5A54]">
                        <input
                          type="checkbox"
                          checked={fcAppend}
                          onChange={(e) => setFcAppend(e.target.checked)}
                        />
                        Ajouter
                      </label>
                      <button
                        type="button"
                        onClick={genererFlashcardsIA}
                        disabled={generatingFc}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:opacity-60"
                      >
                        {generatingFc ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                        Générer avec l&apos;IA
                      </button>
                    </div>
                  </div>

                  {fcMode === "edition" ? (
                    <div className="space-y-3">
                      {cartes.length === 0 && (
                        <div className="rounded-xl border border-dashed border-[#E6E1D5] bg-white py-10 text-center text-sm text-[#737873]">
                          Aucune flashcard pour l&apos;instant. Ajoutez-en manuellement ou générez-les avec l&apos;IA.
                        </div>
                      )}

                      {cartes.map((c, idx) => (
                        <div key={c.id} className="rounded-xl border border-[#E6E1D5] bg-white p-4 shadow-xs">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#0F3D3E]">
                              Carte #{idx + 1}
                              {c.source === "ia" && (
                                <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                                  IA
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => supprimerCarte(c.id)}
                              className="text-red-500 transition hover:text-red-700"
                              title="Supprimer cette carte"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <textarea
                              value={c.question}
                              onChange={(e) => modifierCarte(c.id, "question", e.target.value)}
                              rows={2}
                              placeholder="Question (recto)..."
                              className="w-full rounded-lg border border-[#E6E1D5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#0F3D3E] outline-none focus:border-[#2A6B59]"
                            />
                            <textarea
                              value={c.reponse}
                              onChange={(e) => modifierCarte(c.id, "reponse", e.target.value)}
                              rows={2}
                              placeholder="Réponse (verso)..."
                              className="w-full rounded-lg border border-[#E6E1D5] bg-[#FAF8F5] px-3 py-2 text-xs text-[#0F3D3E] outline-none focus:border-[#2A6B59]"
                            />
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={ajouterCarte}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#2A6B59] bg-[#EBF3F0]/50 py-2.5 text-sm font-semibold text-[#2A6B59] transition hover:bg-[#EBF3F0]"
                      >
                        <Plus size={16} /> Ajouter une flashcard manuellement
                      </button>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={supprimerToutesFlashcards}
                            disabled={savingFc || !fcDate}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                          >
                            <Trash2 size={14} /> Tout supprimer
                          </button>
                          {fcDate && <span className="text-xs text-[#737873]">Modifié le {fcDate}</span>}
                        </div>
                        <button
                          type="button"
                          onClick={sauvegarderFlashcards}
                          disabled={savingFc}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#2A6B59] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e5244] disabled:opacity-60"
                        >
                          {savingFc ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                          Enregistrer ({cartes.length})
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Mode révision interactif */
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-[#737873]">
                        <span>Carte {safeIndex + 1} sur {cartes.length}</span>
                        <button
                          type="button"
                          onClick={melangerCartes}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E6E1D5] bg-white px-2.5 py-1 font-medium text-[#0F3D3E] hover:bg-[#EBF3F0]"
                        >
                          <Shuffle size={13} /> Mélanger
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setFlipped((f) => !f)}
                        className={`flex min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border p-8 text-center shadow-sm transition ${
                          flipped
                            ? "border-[#2A6B59] bg-[#EBF3F0] text-[#0F3D3E]"
                            : "border-[#E6E1D5] bg-white text-[#0F3D3E]"
                        }`}
                      >
                        <span className="mb-3 rounded-full bg-[#0F3D3E]/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#0F3D3E]">
                          {flipped ? "Réponse" : "Question"}
                        </span>
                        <p className="whitespace-pre-line text-base font-medium leading-relaxed">
                          {flipped
                            ? (cartes[safeIndex]?.reponse || "—")
                            : (cartes[safeIndex]?.question || "—")}
                        </p>
                        <span className="mt-5 inline-flex items-center gap-1 text-xs text-[#737873]">
                          <RotateCw size={13} /> Cliquez pour retourner
                        </span>
                      </button>

                      <div className="flex items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => { setCardIndex((i) => Math.max(0, i - 1)); setFlipped(false); }}
                          disabled={safeIndex === 0}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-4 py-2 text-sm font-semibold text-[#0F3D3E] hover:bg-[#EBF3F0] disabled:opacity-40"
                        >
                          <ChevronLeft size={16} /> Précédente
                        </button>
                        <button
                          type="button"
                          onClick={() => { setCardIndex((i) => Math.min(cartes.length - 1, i + 1)); setFlipped(false); }}
                          disabled={safeIndex >= cartes.length - 1}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#2A6B59] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e5244] disabled:opacity-40"
                        >
                          Suivante <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}