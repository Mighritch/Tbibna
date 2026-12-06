import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookCheck,
  CheckCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Save,
  Search,
  Send,
  Users,
  X,
  XCircle,
} from "lucide-react";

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
    const v = String(value).toLowerCase();
    return v === "vrai" || v === "true" ? "Vrai" : "Faux";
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

const displayName = (s) =>
  s.typeParticipant === "Médecin" ? `Dr. ${s.nomComplet}` : s.nomComplet;

const statusOf = (s) => {
  if (s.corrigee) return s.reussi ? "reussi" : "echoue";
  if (s.enAttenteCorrection || s.note === null) return "a_corriger";
  return s.reussi ? "reussi" : "echoue";
};

const STATUS_STYLES = {
  a_corriger: { label: "À corriger", cls: "bg-amber-100 text-amber-700" },
  reussi: { label: "Réussi", cls: "bg-green-100 text-green-700" },
  echoue: { label: "Échoué", cls: "bg-red-100 text-red-700" },
};

const FILTERS = [
  { id: "tous", label: "Toutes" },
  { id: "a_corriger", label: "À corriger" },
  { id: "corrigees", label: "Corrigées" },
];

export default function SoumissionsExamen({ examen, token, onClose, onOpenCorrection }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("tous");

  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [note, setNote] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [sendingUserId, setSendingUserId] = useState(null);
  const [sendFeedback, setSendFeedback] = useState("");

  const request = useCallback(
    async (url, options = {}) => {
      const res = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Une erreur est survenue");
      return body;
    },
    [token]
  );

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await request(`/api/examens/${examen.id}/soumissions`);
      setData(body);
    } catch (err) {
      setError(err.message || "Impossible de charger les soumissions.");
    } finally {
      setLoading(false);
    }
  }, [examen.id, request]);

  useEffect(() => {
    let ignore = false;

    const fetchSoumissions = async () => {
      try {
        const body = await request(`/api/examens/${examen.id}/soumissions`);
        if (!ignore) {
          setData(body);
          setError("");
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Impossible de charger les soumissions.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchSoumissions();

    return () => {
      ignore = true;
    };
  }, [examen.id, request]);

  const openDetail = async (soumission) => {
    setDetail(null);
    setDetailError("");
    setSaveError("");
    setSendFeedback("");
    setDetailLoading(true);
    try {
      const body = await request(
        `/api/examens/${examen.id}/soumissions/${soumission.tentativeId}`
      );
      setDetail(body);
      const s = body.soumission;
      setNote(s.note !== null && s.note !== undefined ? String(s.note) : "");
      setCommentaire(s.commentaire || "");
    } catch (err) {
      setDetailError(err.message || "Impossible de charger la soumission.");
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setDetailError("");
    setDetailLoading(false);
    setSaveError("");
    setSendFeedback("");
  };

  const handleEnvoyerCorrection = async (userId) => {
    if (!userId || sendingUserId) return;
    setSendingUserId(userId);
    setSaveError("");
    setSendFeedback("");
    try {
      const body = await request(
        `/api/examens/${examen.id}/participants/${userId}/envoyer-correction`,
        { method: "POST" }
      );
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          soumissions: prev.soumissions.map((s) =>
            s.userId === userId ? { ...s, correctionEnvoyee: true } : s
          ),
        };
      });
      setDetail((prev) => {
        if (!prev || prev.soumission.userId !== userId) return prev;
        return {
          ...prev,
          soumission: { ...prev.soumission, correctionEnvoyee: true },
        };
      });
      setSendFeedback(body.message || "Correction envoyée au participant.");
    } catch (err) {
      window.alert(err.message || "Impossible d'envoyer la correction.");
    } finally {
      setSendingUserId(null);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setSaveError("");

    const valeur = Number(String(note).replace(",", "."));
    if (note === "" || Number.isNaN(valeur)) {
      setSaveError("Saisissez une note valide.");
      return;
    }
    if (valeur < 0 || valeur > detail.pointsTotaux) {
      setSaveError(`La note doit être comprise entre 0 et ${detail.pointsTotaux}.`);
      return;
    }

    setSaving(true);
    try {
      const body = await request(
        `/api/examens/${examen.id}/soumissions/${detail.soumission.tentativeId}/noter`,
        {
          method: "POST",
          body: JSON.stringify({ note: valeur, commentaire }),
        }
      );

      setData((prev) => {
        if (!prev) return prev;
        const soumissions = prev.soumissions.map((s) =>
          s.tentativeId === body.soumission.tentativeId ? { ...s, ...body.soumission } : s
        );
        return {
          ...prev,
          soumissions,
          aCorriger: soumissions.filter((s) => statusOf(s) === "a_corriger").length,
        };
      });
      closeDetail();
    } catch (err) {
      setSaveError(err.message || "Échec de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const soumissions = useMemo(() => data?.soumissions ?? [], [data?.soumissions]);
  const correctionPrete = Boolean(detail?.correctionPrete ?? data?.correctionPrete ?? examen?.correctionPrete);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return soumissions.filter((s) => {
      if (filter === "a_corriger" && statusOf(s) !== "a_corriger") return false;
      if (filter === "corrigees" && statusOf(s) === "a_corriger") return false;
      if (!q) return true;
      return (
        s.nomComplet?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.typeParticipant?.toLowerCase().includes(q)
      );
    });
  }, [soumissions, search, filter]);

  const inDetail = detailLoading || detail || detailError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(ev) => ev.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-[#E6E1D5] pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                <Users size={13} />
                {soumissions.length} soumission{soumissions.length > 1 ? "s" : ""}
              </span>
              {data?.aCorriger > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                  {data.aCorriger} à corriger
                </span>
              )}
            </div>
            <h2 className="mt-2 font-serif text-xl font-semibold text-[#0F3D3E]">
              {inDetail ? "Correction de la soumission" : "Soumissions des participants"}
            </h2>
            <p className="mt-0.5 line-clamp-1 text-xs text-[#737873]">
              Examen : <span className="font-medium text-[#0F3D3E]">{examen.titre}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#737873] hover:bg-[#FAF8F5]"
          >
            <X size={18} />
          </button>
        </div>

        {!loading && !error && !correctionPrete && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>
              Rédigez et enregistrez d'abord la correction de l'examen avant de l'envoyer aux participants ayant terminé leurs tentatives.
            </span>
            {onOpenCorrection && (
              <button
                type="button"
                onClick={onOpenCorrection}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
              >
                <BookCheck size={13} /> Mettre la correction
              </button>
            )}
          </div>
        )}

        {inDetail ? (
          <div className="flex-1 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={closeDetail}
              className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#2A6B59] hover:underline"
            >
              <ArrowLeft size={15} /> Retour à la liste
            </button>

            {detailLoading && (
              <div className="flex flex-col items-center py-16">
                <Loader2 size={32} className="animate-spin text-[#0F3D3E]" />
                <p className="mt-3 text-sm text-[#737873]">Chargement...</p>
              </div>
            )}

            {detailError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {detailError}
              </div>
            )}

            {detail && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5]/60 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0F3D3E] text-sm font-semibold text-[#D4AF37]">
                      {detail.soumission.nomComplet?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#0F3D3E]">
                        {displayName(detail.soumission)}
                      </p>
                      <p className="text-xs text-[#737873]">
                        {detail.soumission.typeParticipant} • Tentative{" "}
                        {detail.soumission.numero}/{detail.soumission.tentativeMax ?? detail.tentativeMax ?? 1} • Soumis le{" "}
                        {detail.soumission.dateSoumission}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {detail.soumission.tempsEcoule && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                        <Clock size={12} /> Temps écoulé
                      </span>
                    )}
                    {detail.soumission.maxTentativesAtteint && (
                      <button
                        type="button"
                        onClick={() => handleEnvoyerCorrection(detail.soumission.userId)}
                        disabled={sendingUserId === detail.soumission.userId || !correctionPrete}
                        title={!correctionPrete ? "Rédigez d'abord la correction de l'examen" : ""}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${
                          detail.soumission.correctionEnvoyee
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm hover:from-emerald-500 hover:to-teal-500"
                        }`}
                      >
                        {sendingUserId === detail.soumission.userId ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : detail.soumission.correctionEnvoyee ? (
                          <CheckCheck size={14} />
                        ) : (
                          <Send size={14} />
                        )}
                        {detail.soumission.correctionEnvoyee
                          ? "Correction envoyée (Renvoyer)"
                          : "Envoyer la correction"}
                      </button>
                    )}
                  </div>
                </div>

                {sendFeedback && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                    {sendFeedback}
                  </div>
                )}

                <ol className="mt-5 space-y-3">
                  {detail.questions.map((q, idx) => {
                    const ok = q.correct === true;
                    const auto = !q.enAttente;
                    return (
                      <li
                        key={q.key}
                        className={`rounded-xl border p-4 ${
                          !auto
                            ? "border-[#E6E1D5] bg-white"
                            : ok
                            ? "border-green-200 bg-green-50/60"
                            : "border-red-200 bg-red-50/60"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {auto ? (
                            ok ? (
                              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-green-600" />
                            ) : (
                              <XCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
                            )
                          ) : (
                            <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#737873]" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="whitespace-pre-line text-sm font-semibold text-[#0F3D3E]">
                              {idx + 1}. {q.enonce}
                            </p>
                            <div className="mt-2 rounded-lg border border-[#E6E1D5] bg-white px-3 py-2">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#A0A0A0]">
                                Réponse du participant
                              </p>
                              <p className="mt-0.5 whitespace-pre-line text-sm text-[#0F3D3E]">
                                {describeAnswer(q, q.reponse)}
                              </p>
                            </div>
                            {q.bonneReponse !== null && q.bonneReponse !== undefined && (
                              <p className="mt-2 text-xs text-green-800">
                                <span className="font-semibold">Bonne réponse :</span>{" "}
                                {describeAnswer(q, q.bonneReponse)}
                              </p>
                            )}
                            {q.explication && (
                              <p className="mt-1.5 rounded-lg bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#5c5a54]">
                                {q.explication}
                              </p>
                            )}
                            {!auto && (
                              <p className="mt-2 text-xs text-[#737873]">
                                Question à corriger manuellement.
                              </p>
                            )}
                          </div>
                          {auto && (
                            <span className="shrink-0 text-xs font-semibold text-[#0F3D3E]">
                              {q.obtenus}/{q.points}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>

                <form
                  onSubmit={handleSave}
                  className="mt-6 rounded-2xl border border-[#E6E1D5] bg-[#FAF8F5] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]">
                      <Award size={16} className="text-[#D4AF37]" />
                      Note de la soumission
                    </h3>
                    <span className="text-xs text-[#737873]">
                      Seuil de réussite : {detail.pointsDePassage}/{detail.pointsTotaux}
                    </span>
                  </div>

                  {detail.soumission.noteAuto !== null &&
                    detail.soumission.noteAuto !== undefined && (
                      <p className="mt-2 text-xs text-[#737873]">
                        Note automatique (questions corrigées par le système) :{" "}
                        <button
                          type="button"
                          onClick={() => setNote(String(detail.soumission.noteAuto))}
                          className="font-semibold text-[#2A6B59] underline"
                        >
                          {detail.soumission.noteAuto}/{detail.pointsTotaux} (utiliser)
                        </button>
                      </p>
                    )}

                  <div className="mt-4 grid gap-4 sm:grid-cols-[160px_1fr]">
                    <div>
                      <label
                        htmlFor="note-soumission"
                        className="mb-1 block text-xs font-medium text-[#0F3D3E]"
                      >
                        Note (sur {detail.pointsTotaux})
                      </label>
                      <input
                        id="note-soumission"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max={detail.pointsTotaux}
                        step="0.25"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="w-full rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm text-[#0F3D3E] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="commentaire-soumission"
                        className="mb-1 block text-xs font-medium text-[#0F3D3E]"
                      >
                        Commentaire (visible par le participant)
                      </label>
                      <textarea
                        id="commentaire-soumission"
                        rows={3}
                        maxLength={2000}
                        value={commentaire}
                        onChange={(e) => setCommentaire(e.target.value)}
                        placeholder="Remarques, points à améliorer..."
                        className="w-full rounded-xl border border-[#E6E1D5] bg-white px-3 py-2 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/20"
                      />
                    </div>
                  </div>

                  {saveError && (
                    <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                      {saveError}
                    </p>
                  )}

                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#082829] disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Save size={16} />
                      )}
                      {detail.soumission.corrigee ? "Mettre à jour la note" : "Enregistrer la note"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        ) : (
          <>
            {!loading && !error && soumissions.length > 0 && (
              <div className="mb-4 space-y-3">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A0A0A0]"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher par nom, email ou rôle..."
                    className="w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] py-2.5 pl-9 pr-3 text-sm text-[#0F3D3E] placeholder:text-[#A0A0A0] focus:border-[#0F3D3E] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        filter === f.id
                          ? "bg-[#0F3D3E] text-white"
                          : "border border-[#E6E1D5] bg-white text-[#0F3D3E] hover:border-[#0F3D3E]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex flex-col items-center py-16">
                  <Loader2 size={32} className="animate-spin text-[#0F3D3E]" />
                  <p className="mt-3 text-sm text-[#737873]">Chargement des soumissions...</p>
                </div>
              ) : error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {error}
                  <button
                    type="button"
                    onClick={loadList}
                    className="ml-3 font-semibold underline"
                  >
                    Réessayer
                  </button>
                </div>
              ) : soumissions.length === 0 ? (
                <div className="py-14 text-center">
                  <CheckCheck size={36} className="mx-auto text-[#D4AF37]" />
                  <p className="mt-3 text-base font-semibold text-[#0F3D3E]">
                    Aucune soumission pour le moment
                  </p>
                  <p className="mt-1 text-sm text-[#737873]">
                    Les copies des étudiants et des confrères apparaîtront ici dès qu'ils
                    auront terminé l'examen.
                  </p>
                </div>
              ) : filtered.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#737873]">
                  Aucune soumission ne correspond à votre recherche.
                </p>
              ) : (
                <div className="space-y-3">
                  {filtered.map((s) => {
                    const st = STATUS_STYLES[statusOf(s)];
                    return (
                      <div
                        key={s.tentativeId}
                        className="flex flex-col gap-3 rounded-xl border border-[#E6E1D5] bg-[#FAF8F5]/60 p-4 transition hover:bg-white sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-sm font-semibold text-[#D4AF37]">
                            {s.nomComplet?.charAt(0)?.toUpperCase() || "U"}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-[#0F3D3E]">
                                {displayName(s)}
                              </p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  s.typeParticipant === "Médecin"
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-purple-50 text-purple-700"
                                }`}
                              >
                                {s.typeParticipant}
                              </span>
                            </div>
                            {s.email && (
                              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737873]">
                                <Mail size={12} />
                                {s.email}
                              </p>
                            )}
                            <p className="mt-1 text-[11px] text-[#A0A0A0]">
                              Tentative {s.numero}/{s.tentativeMax ?? data.tentativeMax ?? 1} • Soumis le {s.dateSoumission}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                          <div className="mr-1 text-right">
                            <p className="text-sm font-bold tabular-nums text-[#0F3D3E]">
                              {s.note !== null && s.note !== undefined
                                ? `${s.note}/${data.pointsTotaux}`
                                : "—"}
                            </p>
                            <span
                              className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}
                            >
                              {st.label}
                            </span>
                          </div>
                          {s.maxTentativesAtteint && (
                            <button
                              type="button"
                              onClick={() => handleEnvoyerCorrection(s.userId)}
                              disabled={sendingUserId === s.userId || !correctionPrete}
                              title={!correctionPrete ? "Rédigez d'abord la correction de l'examen" : ""}
                              className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                s.correctionEnvoyee
                                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "bg-emerald-600 text-white hover:bg-emerald-700"
                              }`}
                            >
                              {sendingUserId === s.userId ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : s.correctionEnvoyee ? (
                                <CheckCheck size={13} />
                              ) : (
                                <Send size={13} />
                              )}
                              {s.correctionEnvoyee ? "Correction envoyée" : "Envoyer correction"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openDetail(s)}
                            className="rounded-xl bg-[#0F3D3E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#082829]"
                          >
                            {s.corrigee ? "Revoir" : "Noter"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        <div className="mt-4 flex justify-end border-t border-[#E6E1D5] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E6E1D5] bg-white px-5 py-2 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}