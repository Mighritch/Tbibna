import { useEffect, useState } from "react";
import { Award, Loader2, Sparkles, X } from "lucide-react";

const BTN = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const PRINCIPAL = `${BTN} bg-[#0F3D3E] text-[#F4C95D] hover:bg-[#082829]`;

export default function QuizModal({ cours, onClose, onChange }) {
  const [quiz, setQuiz] = useState(null);
  const [gestion, setGestion] = useState(Boolean(cours.estProprietaire));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nombre, setNombre] = useState(5);
  const [texte, setTexte] = useState("");
  const [reponses, setReponses] = useState({});
  const [resultat, setResultat] = useState(null);

  const appeler = async (chemin = "", body) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/cours/${cours.id}/quiz${chemin}`, {
        method: body ? "POST" : "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const appliquer = (data) => {
    if (!data) return;
    setQuiz(data.quiz);
    setGestion(data.gestion);
    onChange?.(cours.id, { quizPublie: Boolean(data.quiz?.publie) });
  };

  useEffect(() => { appeler().then(appliquer); }, [cours.id]);

  const generer = async () => {
    if (quiz && !window.confirm("Remplacer le quiz actuel ? Il repassera en brouillon.")) return;
    appliquer(await appeler("/generer", { nombre, texte }));
  };

  const corriger = async () => {
    const data = await appeler("/corriger", { version: quiz.version, reponses: quiz.questions.map((_, i) => reponses[i]) });
    if (data) {
      setResultat(data);
      if (data.aCertificat) {
        onChange?.(cours.id, { aCertificat: true, certificat: data.certificat });
      }
    }
  };

  const style = (i, j) => {
    const bonne = gestion ? quiz.questions[i].bonneReponse : resultat?.corrections[i].bonneReponse;
    if (bonne === j) return "border-emerald-500 bg-emerald-50";
    if (resultat && reponses[i] === j) return "border-red-400 bg-red-50";
    return reponses[i] === j ? "border-[#2A6B59] bg-[#EBF3F0]" : "border-[#E6E1D5]";
  };

  const complet = quiz && Object.keys(reponses).length === quiz.questions.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white">
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E1D5] p-5">
          <h2 className="font-serif text-xl font-bold text-[#0F3D3E]">Quiz : {cours.titre}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer"><X size={20} /></button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5 text-sm text-[#0F3D3E]">
          {error && <p className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
          {loading && <p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Veuillez patienter…</p>}

          {gestion && (
            <div className="space-y-3 rounded-xl bg-[#FAF8F5] p-4">
              <label className="flex items-center gap-2">
                Nombre de questions
                <select value={nombre} onChange={(e) => setNombre(Number(e.target.value))} className="rounded-lg border border-[#E6E1D5] bg-white px-2 py-1">
                  {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={3} placeholder="Facultatif : collez le texte ou la transcription (obligatoire pour une vidéo). Sinon, le fichier du cours est analysé." className="w-full rounded-xl border border-[#E6E1D5] bg-white p-3" />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={generer} disabled={loading} className={PRINCIPAL}><Sparkles size={16} /> {quiz ? "Régénérer" : "Générer avec l'IA"}</button>
                {quiz && (
                  <button type="button" disabled={loading} onClick={async () => appliquer(await appeler("/publication", { publie: !quiz.publie }))} className={`${BTN} border border-[#0F3D3E]`}>
                    {quiz.publie ? "Retirer la publication" : "Publier le quiz"}
                  </button>
                )}
              </div>
              {quiz && <p className="text-xs text-[#737873]">{quiz.publie ? "Publié : visible par les inscrits d'un cours approuvé." : "Brouillon : vérifiez les réponses avant de publier."}</p>}
            </div>
          )}

          {resultat && (
            <div className="space-y-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] p-4">
              <p className="text-lg font-bold">
                Votre score : {resultat.score} / {resultat.total}
                {typeof resultat.pourcentage === "number" ? ` (${resultat.pourcentage}%)` : ""}
              </p>
              {resultat.aCertificat && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 p-3 text-emerald-900">
                  <p className="font-medium">Félicitations ! Votre certificat de réussite est disponible.</p>
                  <a
                    href={`/api/cours/${cours.id}/quiz/certificat`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={PRINCIPAL}
                  >
                    <Award size={16} />
                    Télécharger mon certificat
                  </a>
                </div>
              )}
            </div>
          )}

          {quiz?.questions.map((q, i) => (
            <fieldset key={`${quiz.version}-${i}`} dir="auto" className="space-y-2">
              <legend className="mb-2 font-semibold">{i + 1}. {q.question}</legend>
              {q.choix.map((choix, j) => (
                <label key={j} className={`flex items-center gap-3 rounded-xl border p-3 ${style(i, j)}`}>
                  {!gestion && <input type="radio" name={`q${i}`} checked={reponses[i] === j} disabled={Boolean(resultat)} onChange={() => setReponses((r) => ({ ...r, [i]: j }))} />}
                  {choix}
                </label>
              ))}
              {(gestion || resultat) && <p className="text-xs text-[#5C5A54]">{gestion ? q.explication : resultat.corrections[i].explication}</p>}
            </fieldset>
          ))}

          {!gestion && quiz && (resultat
            ? <button type="button" onClick={() => { setResultat(null); setReponses({}); }} className={PRINCIPAL}>Recommencer</button>
            : <button type="button" onClick={corriger} disabled={!complet || loading} className={PRINCIPAL}>Valider mes réponses</button>)}
        </div>
      </div>
    </div>
  );
}