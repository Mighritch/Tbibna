import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileQuestion,
  Layers,
  ListChecks,
  Loader2,
  PlayCircle,
  RotateCcw,
  Send,
  Stethoscope,
  Trophy,
  XCircle,
} from "lucide-react";

async function api(url, options = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || "Une erreur est survenue");
  }
  return data;
}

const formatTime = (totalSeconds) => {
  const s = Math.max(0, totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

const isAnswered = (question, value) => {
  if (question.type === "choix") return Array.isArray(value) && value.length > 0;
  if (question.type === "vf") return value === "vrai" || value === "faux";
  return typeof value === "string" && value.trim() !== "";
};

const storageKey = (examenId, tentativeId) =>
  `examen-reponses-${examenId}-${tentativeId}`;

const saveDraft = (key, answers) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(answers));
  } catch {
    return;
  }
};

const loadDraft = (key) => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const clearDraft = (key) => {
  try {
    sessionStorage.removeItem(key);
  } catch {
    return;
  }
};

const describeAnswer = (question, value) => {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  ) {
    return "Aucune réponse";
  }
  if (question.type === "vf") {
    if (typeof value === "boolean") return value ? "Vrai" : "Faux";
    return String(value).toLowerCase() === "vrai" || String(value) === "true" ? "Vrai" : "Faux";
  }
  if (question.type === "choix") {
    const list = Array.isArray(value) ? value : [value];
    return (
      list
        .map((i) => question.options?.[Number(i)])
        .filter(Boolean)
        .join(" • ") || "Aucune réponse"
    );
  }
  return String(value);
};

export default function PasserExamen({ role = "etudiant" }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const backPath =
    role === "medecin" ? "/dashboard/medecin/examens" : "/dashboard/etudiant/examens";

  const [phase, setPhase] = useState("loading");
  const [error, setError] = useState("");
  const [examen, setExamen] = useState(null);
  const [historique, setHistorique] = useState(null);
  const [correctionData, setCorrectionData] = useState(null);

  const [starting, setStarting] = useState(false);
  const [tentative, setTentative] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState(null);

  const deadlineRef = useRef(0);
  const answersRef = useRef({});
  const submittingRef = useRef(false);
  const draftKeyRef = useRef("");

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const loadIntro = useCallback(async () => {
    setPhase("loading");
    setError("");
    try {
      const [fiche, hist] = await Promise.all([
        api(`/api/examens/${id}/etudiant`),
        api(`/api/examens/${id}/resultats`),
      ]);
      setExamen(fiche);
      setHistorique(hist);

      if (hist?.correctionEnvoyee) {
        const corr = await api(`/api/examens/${id}/correction`).catch(() => null);
        setCorrectionData(corr);
      } else {
        setCorrectionData(null);
      }

      setPhase("intro");
    } catch (err) {
      setError(err.message || "Impossible de charger l'examen");
      setPhase("error");
    }
  }, [id]);

  useEffect(() => {
    let ignore = false;

    const fetchIntro = async () => {
      try {
        const [fiche, hist] = await Promise.all([
          api(`/api/examens/${id}/etudiant`),
          api(`/api/examens/${id}/resultats`),
        ]);
        let corr = null;
        if (hist?.correctionEnvoyee) {
          corr = await api(`/api/examens/${id}/correction`).catch(() => null);
        }
        if (!ignore) {
          setExamen(fiche);
          setHistorique(hist);
          setCorrectionData(corr);
          setError("");
          setPhase("intro");
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Impossible de charger l'examen");
          setPhase("error");
        }
      }
    };

    fetchIntro();

    return () => {
      ignore = true;
    };
  }, [id]);

  const startExam = async () => {
    if (starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      const data = await api(`/api/examens/${id}/demarrer`, { method: "POST" });

      draftKeyRef.current = storageKey(id, data.tentativeId);
      const draft = loadDraft(draftKeyRef.current);

      setTentative({ tentativeId: data.tentativeId, numeroTentative: data.numeroTentative });
      setQuestions(data.questions || []);
      setAnswers(draft);
      setCurrent(0);
      deadlineRef.current = Date.now() + data.secondesRestantes * 1000;
      setSecondsLeft(data.secondesRestantes);
      submittingRef.current = false;
      setPhase("running");
    } catch (err) {
      setError(err.message || "Impossible de démarrer l'examen");
      setPhase("error");
    } finally {
      setStarting(false);
    }
  };

  const submitExam = useCallback(async () => {
    if (submittingRef.current || !tentative) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError("");

    try {
      const data = await api(`/api/examens/${id}/soumettre`, {
        method: "POST",
        body: JSON.stringify({
          tentativeId: tentative.tentativeId,
          reponses: answersRef.current,
        }),
      });
      clearDraft(draftKeyRef.current);
      setResult(data);
      setConfirmOpen(false);
      setPhase("result");
    } catch (err) {
      submittingRef.current = false;
      setSubmitError(err.message || "Échec de l'envoi. Réessayez.");
    } finally {
      setSubmitting(false);
    }
  }, [id, tentative]);

  useEffect(() => {
    if (phase !== "running") return undefined;

    const tick = () => {
      const left = Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        submitExam();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [phase, submitExam]);

  useEffect(() => {
    if (phase === "running" && draftKeyRef.current) {
      saveDraft(draftKeyRef.current, answers);
    }
  }, [answers, phase]);

  useEffect(() => {
    if (phase !== "running") return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [phase]);

  const setAnswer = (key, value) => setAnswers((prev) => ({ ...prev, [key]: value }));

  const toggleChoice = (question, index) => {
    const currentValue = Array.isArray(answers[question.key]) ? answers[question.key] : [];
    if (question.multiple) {
      const next = currentValue.includes(index)
        ? currentValue.filter((i) => i !== index)
        : [...currentValue, index];
      setAnswer(question.key, next);
    } else {
      setAnswer(question.key, [index]);
    }
  };

  const answeredCount = useMemo(
    () => questions.filter((q) => isAnswered(q, answers[q.key])).length,
    [questions, answers]
  );

  if (phase === "loading") {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={40} className="animate-spin text-[#0F3D3E]" />
          <p className="mt-4 text-sm text-[#737873]">Chargement de l'examen...</p>
        </div>
      </Shell>
    );
  }

  if (phase === "error") {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <AlertCircle size={44} className="text-red-500" />
          <p className="mt-4 max-w-md text-base font-medium text-red-600">{error}</p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => navigate(backPath)}
              className="rounded-xl border border-[#E6E1D5] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5]"
            >
              Retour aux examens
            </button>
            <button
              type="button"
              onClick={loadIntro}
              className="rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082829]"
            >
              Réessayer
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  if (phase === "intro" && examen) {
    const restantes = historique?.tentativesRestantes ?? examen.tentativeMax ?? 1;
    const peutCommencer = restantes > 0 || historique?.enCours;
    const maxAtteint = Boolean(historique?.maxTentativesAtteint);

    return (
      <Shell>
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#2A6B59] hover:underline"
        >
          <ArrowLeft size={16} /> Retour aux examens
        </button>

        <div className="overflow-hidden rounded-3xl border border-[#E6E1D5] bg-white shadow-sm">
          <div className="bg-gradient-to-br from-[#0F3D3E] to-[#082829] p-8 text-white">
            <div className="flex flex-wrap items-center gap-2">
              {examen.specialite && (
                <Chip icon={<Stethoscope size={12} />}>{examen.specialite}</Chip>
              )}
              {examen.niveau && <Chip icon={<Layers size={12} />}>{examen.niveau}</Chip>}
              {examen.typeExamen && (
                <Chip icon={<ListChecks size={12} />}>{examen.typeExamen}</Chip>
              )}
            </div>
            <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight">
              {examen.titre}
            </h1>
          </div>

          <div className="p-8">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <InfoTile icon={<Clock size={18} />} label="Durée" value={`${examen.duree} min`} />
              <InfoTile
                icon={<FileQuestion size={18} />}
                label="Questions"
                value={examen.questionsCount}
              />
              <InfoTile
                icon={<Award size={18} />}
                label="Seuil de réussite"
                value={`${examen.pointsDePassage}/${examen.pointsTotaux}`}
              />
              <InfoTile
                icon={<RotateCcw size={18} />}
                label="Tentatives restantes"
                value={`${restantes}/${examen.tentativeMax ?? 1}`}
              />
            </div>

            {examen.instructions && (
              <div className="mt-6 rounded-2xl border border-[#E6E1D5] bg-[#FAF8F5] p-5">
                <h2 className="text-sm font-semibold text-[#0F3D3E]">Instructions</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5c5a54]">
                  {examen.instructions}
                </p>
              </div>
            )}

            <div className="mt-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <p>
                Dès que vous commencez, le chronomètre démarre et ne peut pas être mis en
                pause. Si le temps s'écoule, vos réponses sont envoyées automatiquement.
                Une tentative commencée compte dans votre nombre de tentatives.
              </p>
            </div>

            {historique?.tentatives?.length > 0 && (
              <div className="mt-6">
                <h2 className="text-sm font-semibold text-[#0F3D3E]">Vos tentatives précédentes</h2>
                <ul className="mt-3 divide-y divide-[#E6E1D5] rounded-2xl border border-[#E6E1D5]">
                  {historique.tentatives.map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                    >
                      <span className="font-medium text-[#0F3D3E]">Tentative {t.numero}</span>
                      <span className="text-[#737873]">{t.dateSoumission}</span>
                      <span className="flex items-center gap-2">
                        <strong className="text-[#0F3D3E]">
                          {t.note ?? "—"}/{examen.pointsTotaux}
                        </strong>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            t.note === null
                              ? "bg-sky-100 text-sky-700"
                              : t.reussi
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {t.note === null ? "En attente" : t.reussi ? "Réussi" : "Échoué"}
                        </span>
                      </span>
                      {t.commentaire && (
                        <p className="w-full rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs text-[#5c5a54]">
                          <span className="font-semibold text-[#0F3D3E]">Commentaire du correcteur :</span>{" "}
                          {t.commentaire}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {maxAtteint && !historique?.correctionEnvoyee && (
              <div className="mt-6">
                <Notice tone="blue">
                  Vous avez terminé toutes vos tentatives ({historique?.tentativesUtilisees ?? examen.tentativeMax}/{examen.tentativeMax}). La correction détaillée s'affichera ici dès que le médecin responsable de l'examen vous l'aura envoyée.
                </Notice>
              </div>
            )}

            {correctionData && (
              <div className="mt-8 border-t border-[#E6E1D5] pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">
                    Correction détaillée envoyée par le médecin
                  </h2>
                  {correctionData.tentativeNumero && (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                      Basée sur la tentative {correctionData.tentativeNumero}
                    </span>
                  )}
                </div>

                {correctionData.correctionGlobale && (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-[#0F3D3E]">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                      Note générale du médecin
                    </p>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">
                      {correctionData.correctionGlobale}
                    </p>
                  </div>
                )}

                {correctionData.questions?.length > 0 && (
                  <ol className="mt-4 space-y-4">
                    {correctionData.questions.map((q, idx) => {
                      const ok = q.correct === true;
                      const pending = q.enAttente;

                      return (
                        <li
                          key={q.key}
                          className={`rounded-2xl border p-5 ${
                            pending
                              ? "border-[#E6E1D5] bg-[#FAF8F5]"
                              : ok
                              ? "border-green-200 bg-green-50/60"
                              : "border-red-200 bg-red-50/60"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            {pending ? (
                              <AlertCircle size={20} className="mt-0.5 shrink-0 text-[#737873]" />
                            ) : ok ? (
                              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-green-600" />
                            ) : (
                              <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#0F3D3E]">
                                {idx + 1}. {q.enonce}
                              </p>
                              <p className="mt-2 text-sm text-[#5c5a54]">
                                <span className="font-medium">Votre réponse :</span>{" "}
                                {describeAnswer(q, q.reponse)}
                              </p>
                              {q.bonneReponse !== null && q.bonneReponse !== undefined && (
                                <p className="mt-1 text-sm text-green-800">
                                  <span className="font-medium">Bonne réponse :</span>{" "}
                                  {describeAnswer(q, q.bonneReponse)}
                                </p>
                              )}
                              {q.explication && (
                                <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs text-[#5c5a54]">
                                  {q.explication}
                                </p>
                              )}
                            </div>
                            {!pending && (
                              <span className="shrink-0 text-xs font-semibold text-[#0F3D3E]">
                                {q.obtenus}/{q.points}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={startExam}
              disabled={!peutCommencer || starting}
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 text-base font-semibold text-white shadow-md shadow-emerald-600/25 transition hover:from-emerald-500 hover:to-teal-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {starting ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <PlayCircle size={20} />
              )}
              {historique?.enCours
                ? "Reprendre la tentative en cours"
                : peutCommencer
                ? "Commencer l'examen"
                : "Aucune tentative restante"}
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  if (phase === "running" && questions.length > 0) {
    const q = questions[current];
    const lowTime = secondsLeft <= 60;

    return (
      <Shell wide>
        <div className="sticky top-0 z-20 -mx-4 mb-6 border-b border-[#E6E1D5] bg-[#FAF8F5]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate font-serif text-lg font-semibold text-[#0F3D3E]">
                {examen?.titre}
              </h1>
              <p className="text-xs text-[#737873]">
                Tentative {tentative?.numeroTentative} • {answeredCount}/{questions.length} réponses
              </p>
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-lg font-bold tabular-nums ${
                lowTime
                  ? "animate-pulse bg-red-100 text-red-700"
                  : "bg-[#0F3D3E] text-[#D4AF37]"
              }`}
              role="timer"
              aria-live="off"
            >
              <Clock size={18} />
              {formatTime(secondsLeft)}
            </div>
          </div>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#E6E1D5]">
            <div
              className="h-full rounded-full bg-[#2A6B59] transition-all"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="rounded-3xl border border-[#E6E1D5] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-widest text-[#2A6B59]">
                Question {current + 1} / {questions.length}
              </span>
              <span className="rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F3D3E]">
                {q.points} pt{q.points > 1 ? "s" : ""}
              </span>
            </div>

            <h2 className="mt-4 whitespace-pre-line text-lg font-semibold leading-snug text-[#0F3D3E]">
              {q.enonce}
            </h2>

            <div className="mt-6 space-y-3">
              {q.type === "choix" && (
                <>
                  {q.multiple && (
                    <p className="text-xs font-medium text-[#737873]">
                      Plusieurs réponses possibles.
                    </p>
                  )}
                  {q.options.map((opt, idx) => {
                    const selected = (answers[q.key] || []).includes(idx);
                    return (
                      <label
                        key={idx}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                          selected
                            ? "border-[#2A6B59] bg-[#EBF3F0] text-[#0F3D3E]"
                            : "border-[#E6E1D5] bg-white text-[#3b3d3b] hover:border-[#2A6B59]/50"
                        }`}
                      >
                        <input
                          type={q.multiple ? "checkbox" : "radio"}
                          name={`q-${q.key}`}
                          checked={selected}
                          onChange={() => toggleChoice(q, idx)}
                          className="mt-0.5 h-4 w-4 accent-[#2A6B59]"
                        />
                        <span>
                          <strong className="mr-1 text-[#2A6B59]">
                            {String.fromCharCode(65 + idx)}.
                          </strong>
                          {opt}
                        </span>
                      </label>
                    );
                  })}
                </>
              )}

              {q.type === "vf" && (
                <div className="grid grid-cols-2 gap-3">
                  {["vrai", "faux"].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAnswer(q.key, val)}
                      className={`rounded-xl border px-4 py-4 text-sm font-semibold transition ${
                        answers[q.key] === val
                          ? "border-[#2A6B59] bg-[#EBF3F0] text-[#0F3D3E]"
                          : "border-[#E6E1D5] bg-white text-[#3b3d3b] hover:border-[#2A6B59]/50"
                      }`}
                    >
                      {val === "vrai" ? "Vrai" : "Faux"}
                    </button>
                  ))}
                </div>
              )}

              {q.type === "ouverte" && (
                <>
                  <textarea
                    value={answers[q.key] || ""}
                    onChange={(e) => setAnswer(q.key, e.target.value)}
                    rows={7}
                    placeholder="Rédigez votre réponse ici..."
                    className="w-full rounded-xl border border-[#E6E1D5] bg-white p-4 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
                  />
                  <p className="text-xs text-[#737873]">
                    Les questions ouvertes ne sont pas notées automatiquement.
                  </p>
                </>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#E6E1D5] pt-5">
              <button
                type="button"
                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                disabled={current === 0}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1D5] bg-white px-4 py-2.5 text-sm font-medium text-[#0F3D3E] transition hover:border-[#2A6B59] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={16} /> Précédent
              </button>

              {current < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2A6B59] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F3D3E]"
                >
                  Suivant <ChevronRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2.5 text-sm font-bold text-[#0F3D3E] shadow-md transition hover:from-amber-300 hover:to-yellow-400"
                >
                  <Send size={16} /> Terminer
                </button>
              )}
            </div>
          </div>

          <aside className="h-fit rounded-3xl border border-[#E6E1D5] bg-white p-5 shadow-sm lg:sticky lg:top-28">
            <h3 className="text-sm font-semibold text-[#0F3D3E]">Navigation</h3>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((item, idx) => {
                const done = isAnswered(item, answers[item.key]);
                const active = idx === current;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setCurrent(idx)}
                    aria-label={`Question ${idx + 1}`}
                    className={`h-9 rounded-lg text-xs font-semibold transition ${
                      active
                        ? "bg-[#0F3D3E] text-[#D4AF37] ring-2 ring-[#D4AF37]/60"
                        : done
                        ? "bg-[#2A6B59] text-white"
                        : "border border-[#E6E1D5] bg-[#FAF8F5] text-[#0F3D3E] hover:border-[#2A6B59]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#082829]"
            >
              <Send size={15} /> Soumettre l'examen
            </button>
          </aside>
        </div>

        {submitError && !confirmOpen && (
          <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-lg">
            <span>{submitError}</span>
            <button
              type="button"
              onClick={submitExam}
              className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              Réessayer
            </button>
          </div>
        )}

        {confirmOpen && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
              <h3 className="font-serif text-xl font-semibold text-[#0F3D3E]">
                Soumettre votre examen ?
              </h3>
              <p className="mt-2 text-sm text-[#5c5a54]">
                Vous avez répondu à <strong>{answeredCount}</strong> question
                {answeredCount > 1 ? "s" : ""} sur <strong>{questions.length}</strong>.
                {answeredCount < questions.length && (
                  <span className="mt-2 block font-medium text-amber-700">
                    {questions.length - answeredCount} question
                    {questions.length - answeredCount > 1 ? "s sont" : " est"} sans réponse.
                  </span>
                )}
              </p>
              <p className="mt-2 text-xs text-[#737873]">Cette action est définitive.</p>

              {submitError && (
                <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {submitError}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={submitting}
                  className="rounded-xl border border-[#E6E1D5] px-4 py-2.5 text-sm font-medium text-[#0F3D3E] hover:bg-[#FAF8F5] disabled:opacity-50"
                >
                  Continuer l'examen
                </button>
                <button
                  type="button"
                  onClick={submitExam}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082829] disabled:opacity-60"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  Confirmer
                </button>
              </div>
            </div>
          </div>
        )}

        {submitting && !confirmOpen && (
          <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm">
            <Loader2 size={40} className="animate-spin text-[#0F3D3E]" />
            <p className="mt-4 text-sm font-medium text-[#0F3D3E]">
              Envoi de vos réponses...
            </p>
          </div>
        )}
      </Shell>
    );
  }

  if (phase === "result" && result) {
    const sansNote = result.note === null || result.note === undefined;
    const pct =
      !sansNote && result.pointsTotaux > 0
        ? Math.round((result.note / result.pointsTotaux) * 100)
        : 0;
    const tentativeMax = result.tentativeMax ?? examen?.tentativeMax ?? 1;
    const tentativesUtilisees = result.tentativesUtilisees ?? result.numero ?? 1;
    const tentativesRestantes = Math.max(0, result.tentativesRestantes ?? 0);
    const maxAtteint = Boolean(result.maxTentativesAtteint ?? tentativesRestantes === 0);

    return (
      <Shell>
        <div className="overflow-hidden rounded-3xl border border-[#E6E1D5] bg-white shadow-sm">
          <div
            className={`p-8 text-center text-white ${
              sansNote
                ? "bg-gradient-to-br from-[#0F3D3E] to-[#082829]"
                : result.reussi
                ? "bg-gradient-to-br from-emerald-600 to-teal-700"
                : "bg-gradient-to-br from-[#7a2e2e] to-[#4d1a1a]"
            }`}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15">
              {sansNote ? (
                <CheckCircle2 size={32} />
              ) : result.reussi ? (
                <Trophy size={32} />
              ) : (
                <XCircle size={32} />
              )}
            </div>
            <h1 className="mt-4 font-serif text-3xl font-semibold">
              {sansNote
                ? "Réponses envoyées"
                : result.reussi
                ? "Félicitations, examen réussi !"
                : "Examen non réussi"}
            </h1>
            {sansNote ? (
              <p className="mt-2 text-sm text-white/80">
                Vos réponses ont bien été enregistrées. Elles seront corrigées manuellement.
              </p>
            ) : (
              <>
                <p className="mt-2 text-5xl font-bold tabular-nums">
                  {result.note}
                  <span className="text-2xl font-medium text-white/80">
                    /{result.pointsTotaux}
                  </span>
                </p>
                <p className="mt-1 text-sm text-white/80">
                  {pct}% • seuil de réussite : {result.pointsDePassage}/{result.pointsTotaux}
                </p>
              </>
            )}
          </div>

          <div className="space-y-4 p-8">
            <Notice tone={maxAtteint ? "amber" : "blue"}>
              {maxAtteint
                ? `Vous avez atteint le nombre maximal de tentatives (${tentativesUtilisees}/${tentativeMax}) pour cet examen. Aucune nouvelle tentative n'est disponible.`
                : `Vous n'avez pas encore atteint le nombre maximal de tentatives (${tentativesUtilisees}/${tentativeMax}). Il vous reste ${tentativesRestantes} tentative${tentativesRestantes > 1 ? "s" : ""}.`}
            </Notice>

            {result.tempsEcoule && (
              <Notice tone="amber">
                Le temps imparti était écoulé : vos réponses ont été envoyées automatiquement.
              </Notice>
            )}
            {result.enAttenteCorrection && !sansNote && (
              <Notice tone="blue">
                Certaines questions (ouvertes) ne sont pas corrigées automatiquement. La note
                affichée ne tient compte que des questions corrigées automatiquement.
              </Notice>
            )}
            {!result.correctionVisible && (
              <Notice tone="blue">
                {maxAtteint
                  ? "La correction détaillée sera disponible dès que le médecin responsable de l'examen vous l'aura envoyée."
                  : "La correction détaillée pourra être envoyée par le médecin responsable une fois que vous aurez terminé toutes vos tentatives."}
              </Notice>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate(backPath)}
                className="rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082829]"
              >
                Retour aux examens
              </button>
              {!maxAtteint && (
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    loadIntro();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E6E1D5] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5]"
                >
                  <RotateCcw size={16} /> Repasser l'examen ({tentativesRestantes} restante
                  {tentativesRestantes > 1 ? "s" : ""})
                </button>
              )}
            </div>

            {result.correctionVisible && (
              <div className="pt-6">
                <h2 className="font-serif text-xl font-semibold text-[#0F3D3E]">
                  Correction détaillée
                </h2>
                <ol className="mt-4 space-y-4">
                  {questions.map((q, idx) => {
                    const d = result.details?.find((x) => x.key === q.key);
                    if (!d) return null;
                    const ok = d.correct === true;
                    const pending = d.enAttente;

                    return (
                      <li
                        key={q.key}
                        className={`rounded-2xl border p-5 ${
                          pending
                            ? "border-[#E6E1D5] bg-[#FAF8F5]"
                            : ok
                            ? "border-green-200 bg-green-50/60"
                            : "border-red-200 bg-red-50/60"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {pending ? (
                            <AlertCircle size={20} className="mt-0.5 shrink-0 text-[#737873]" />
                          ) : ok ? (
                            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-green-600" />
                          ) : (
                            <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#0F3D3E]">
                              {idx + 1}. {q.enonce}
                            </p>
                            <p className="mt-2 text-sm text-[#5c5a54]">
                              <span className="font-medium">Votre réponse :</span>{" "}
                              {describeAnswer(q, d.reponse)}
                            </p>
                            {!pending && !ok && d.bonneReponse !== undefined && (
                              <p className="mt-1 text-sm text-green-800">
                                <span className="font-medium">Bonne réponse :</span>{" "}
                                {describeAnswer(q, d.bonneReponse)}
                              </p>
                            )}
                            {pending && (
                              <p className="mt-1 text-xs text-[#737873]">
                                En attente de correction manuelle.
                              </p>
                            )}
                            {d.explication && (
                              <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs text-[#5c5a54]">
                                {d.explication}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[#0F3D3E]">
                            {d.obtenus}/{d.points}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        </div>
      </Shell>
    );
  }

  return null;
}

function Shell({ children, wide = false }) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] px-4 py-8 sm:px-6 lg:px-8">
      <div className={`mx-auto ${wide ? "max-w-6xl" : "max-w-4xl"}`}>{children}</div>
    </div>
  );
}

function Chip({ icon, children }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90">
      {icon}
      {children}
    </span>
  );
}

function InfoTile({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-[#E6E1D5] bg-[#FAF8F5] p-4">
      <div className="text-[#D4AF37]">{icon}</div>
      <p className="mt-2 text-lg font-semibold text-[#0F3D3E]">{value}</p>
      <p className="text-xs text-[#737873]">{label}</p>
    </div>
  );
}

function Notice({ tone, children }) {
  const styles =
    tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-sky-200 bg-sky-50 text-sky-900";
  return (
    <div className={`flex gap-3 rounded-2xl border p-4 text-sm ${styles}`}>
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <p>{children}</p>
    </div>
  );
}