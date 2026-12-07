import { useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  Circle,
  Filter,
  Lightbulb,
  MessageSquareQuote,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import { describeAnswer, hasValue, toBool, toIndexes } from "./correctionExamenUtils";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const FILTERS = [
  { id: "toutes", label: "Toutes" },
  { id: "fausses", label: "À revoir" },
  { id: "justes", label: "Réussies" },
];

const statusOf = (q) => {
  if (q.enAttente) return "pending";
  return q.correct === true ? "ok" : "ko";
};

const THEME = {
  ok: {
    ring: "border-emerald-200",
    bar: "bg-emerald-500",
    soft: "bg-emerald-50/70",
    badge: "bg-emerald-100 text-emerald-800",
    label: "Correct",
  },
  ko: {
    ring: "border-rose-200",
    bar: "bg-rose-500",
    soft: "bg-rose-50/70",
    badge: "bg-rose-100 text-rose-800",
    label: "À revoir",
  },
  pending: {
    ring: "border-[#E6E1D5]",
    bar: "bg-[#C9C3B2]",
    soft: "bg-[#FAF8F5]",
    badge: "bg-sky-100 text-sky-800",
    label: "En attente",
  },
};

function ScoreRing({ value, tone }) {
  const size = 132;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
          style={{ transition: "stroke-dashoffset 900ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="text-3xl font-bold tabular-nums">{Math.round(pct)}%</span>
        <span className="text-[10px] uppercase tracking-widest text-white/70">de réussite</span>
      </div>
    </div>
  );
}

function OptionRow({ index, text, selected, expected }) {
  let cls = "border-[#E6E1D5] bg-white text-[#3b3d3b]";
  let icon = <Circle size={16} className="text-[#C9C3B2]" />;
  let tag = null;

  if (expected && selected) {
    cls = "border-emerald-300 bg-emerald-50 text-emerald-900";
    icon = <CheckCircle2 size={16} className="text-emerald-600" />;
    tag = "Votre choix • juste";
  } else if (expected) {
    cls = "border-emerald-300 border-dashed bg-emerald-50/60 text-emerald-900";
    icon = <CheckCircle2 size={16} className="text-emerald-600" />;
    tag = "Bonne réponse";
  } else if (selected) {
    cls = "border-rose-300 bg-rose-50 text-rose-900";
    icon = <XCircle size={16} className="text-rose-600" />;
    tag = "Votre choix";
  }

  return (
    <li className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${cls}`}>
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-[11px] font-bold text-[#0F3D3E] ring-1 ring-black/5">
        {LETTERS[index] || index + 1}
      </span>
      <span className="min-w-0 flex-1 whitespace-pre-line">{text}</span>
      {tag && (
        <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-wide opacity-80 sm:inline">
          {tag}
        </span>
      )}
      {icon}
    </li>
  );
}

function TrueFalseRow({ label, selected, expected }) {
  let cls = "border-[#E6E1D5] bg-white text-[#3b3d3b]";
  if (expected && selected) cls = "border-emerald-300 bg-emerald-50 text-emerald-900";
  else if (expected) cls = "border-emerald-300 border-dashed bg-emerald-50/60 text-emerald-900";
  else if (selected) cls = "border-rose-300 bg-rose-50 text-rose-900";

  return (
    <div className={`flex flex-1 items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${cls}`}>
      <span>{label}</span>
      {expected ? (
        <CheckCircle2 size={16} className="text-emerald-600" />
      ) : selected ? (
        <XCircle size={16} className="text-rose-600" />
      ) : (
        <Circle size={16} className="text-[#C9C3B2]" />
      )}
    </div>
  );
}

function AnswerBlock({ q }) {
  const status = statusOf(q);

  if (q.type === "choix" && Array.isArray(q.options) && q.options.length > 0) {
    const mine = hasValue(q.reponse) ? toIndexes(q.reponse) : [];
    const good = hasValue(q.bonneReponse) ? toIndexes(q.bonneReponse) : [];
    return (
      <ul className="mt-4 space-y-2">
        {q.options.map((opt, i) => (
          <OptionRow key={i} index={i} text={opt} selected={mine.includes(i)} expected={good.includes(i)} />
        ))}
        {mine.length === 0 && (
          <li className="px-1 text-xs italic text-[#737873]">Vous n'avez sélectionné aucune réponse.</li>
        )}
      </ul>
    );
  }

  if (q.type === "vf") {
    const mine = hasValue(q.reponse) ? toBool(q.reponse) : null;
    const good = hasValue(q.bonneReponse) ? toBool(q.bonneReponse) : null;
    return (
      <div className="mt-4">
        <div className="flex gap-3">
          <TrueFalseRow label="Vrai" selected={mine === true} expected={good === true} />
          <TrueFalseRow label="Faux" selected={mine === false} expected={good === false} />
        </div>
        {mine === null && (
          <p className="mt-2 px-1 text-xs italic text-[#737873]">Aucune réponse donnée.</p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-[#E6E1D5] bg-white p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737873]">Votre réponse</p>
        <p className="mt-1.5 whitespace-pre-line text-sm text-[#0F3D3E]">{describeAnswer(q, q.reponse)}</p>
      </div>
      {hasValue(q.bonneReponse) ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-800">Réponse attendue</p>
          <p className="mt-1.5 whitespace-pre-line text-sm text-emerald-950">{describeAnswer(q, q.bonneReponse)}</p>
        </div>
      ) : (
        status === "pending" && (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#D9D3C3] bg-[#FAF8F5] p-3.5 text-xs text-[#737873]">
            <AlertCircle size={14} /> Correction manuelle en cours.
          </div>
        )
      )}
    </div>
  );
}

function QuestionCard({ q, index, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const status = statusOf(q);
  const t = THEME[status];
  const Icon = status === "ok" ? CheckCircle2 : status === "ko" ? XCircle : AlertCircle;
  const iconColor = status === "ok" ? "text-emerald-600" : status === "ko" ? "text-rose-600" : "text-[#737873]";

  return (
    <li className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md ${t.ring}`}>
      <div className={`h-1 w-full ${t.bar}`} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex w-full items-start gap-3 px-5 py-4 text-left ${t.soft}`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F3D3E] text-xs font-bold text-[#D4AF37]">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-line text-sm font-semibold leading-snug text-[#0F3D3E]">{q.enonce}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${t.badge}`}>
              <Icon size={12} className={iconColor} /> {t.label}
            </span>
            {status !== "pending" && (
              <span className="rounded-full bg-[#0F3D3E] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                {q.obtenus ?? 0}/{q.points} pt{q.points > 1 ? "s" : ""}
              </span>
            )}
            {q.explication && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <Lightbulb size={11} /> Explication
              </span>
            )}
          </div>
        </div>
        <ChevronDown
          size={18}
          className={`mt-1 shrink-0 text-[#737873] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-[#EFEBDF] px-5 pb-5 pt-1">
          <AnswerBlock q={q} />
          {q.explication && (
            <div className="mt-4 flex gap-3 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-[#FFF9E8] p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-200/70 text-amber-800">
                <Lightbulb size={16} />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-amber-800">À retenir</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#4a4332]">{q.explication}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function CorrectionExamen({
  titre,
  questions = [],
  note = null,
  pointsTotaux = 20,
  pointsDePassage = 0,
  tentativeNumero = null,
  commentaire = null,
  correctionGlobale = null,
  auteur = "le médecin",
}) {
  const [filter, setFilter] = useState("toutes");
  const [allOpen, setAllOpen] = useState(true);
  const [version, setVersion] = useState(0);

  const stats = useMemo(() => {
    const ok = questions.filter((q) => statusOf(q) === "ok").length;
    const ko = questions.filter((q) => statusOf(q) === "ko").length;
    const pending = questions.filter((q) => statusOf(q) === "pending").length;
    return { ok, ko, pending, total: questions.length };
  }, [questions]);

  const total = Number(pointsTotaux) || 20;
  const seuil = Number(pointsDePassage) || 0;
  const hasNote = note !== null && note !== undefined;
  const pct = hasNote ? (Number(note) / total) * 100 : stats.total ? (stats.ok / stats.total) * 100 : 0;
  const reussi = hasNote ? Number(note) >= seuil : null;
  const seuilPct = total ? (seuil / total) * 100 : 0;

  const tone = reussi === null ? "#7DD3FC" : reussi ? "#6EE7B7" : "#FDA4AF";
  const headline =
    reussi === null
      ? "Votre correction détaillée"
      : reussi
      ? pct >= 85
        ? "Excellent travail !"
        : "Bravo, examen réussi !"
      : "Continuons à progresser";

  const visibles = questions
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => {
      if (filter === "justes") return statusOf(q) === "ok";
      if (filter === "fausses") return statusOf(q) === "ko";
      return true;
    });

  return (
    <section className="mt-2">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F3D3E] via-[#0B3233] to-[#082829] p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#D4AF37]/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-emerald-400/10 blur-2xl" />

        <div className="relative flex flex-col items-center gap-6 md:flex-row md:items-center">
          <ScoreRing value={pct} tone={tone} />
          <div className="min-w-0 flex-1 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]">
                <BookOpenCheck size={12} /> Correction
              </span>
              {tentativeNumero && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80">
                  Tentative {tentativeNumero}
                </span>
              )}
            </div>
            <h2 className="mt-3 font-serif text-2xl font-semibold sm:text-3xl">{headline}</h2>
            {titre && <p className="mt-1 truncate text-sm text-white/70">{titre}</p>}
            {hasNote && (
              <p className="mt-3 text-4xl font-bold tabular-nums">
                {note}
                <span className="text-xl font-medium text-white/70">/{total}</span>
                <span
                  className={`ml-3 inline-flex items-center gap-1 rounded-full px-3 py-1 align-middle text-xs font-semibold ${
                    reussi ? "bg-emerald-400/20 text-emerald-200" : "bg-rose-400/20 text-rose-200"
                  }`}
                >
                  {reussi ? <Trophy size={13} /> : <Target size={13} />}
                  {reussi ? "Réussi" : "Non réussi"}
                </span>
              </p>
            )}
            {hasNote && (
              <div className="mt-4">
                <div className="relative h-2 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${Math.min(100, pct)}%`, backgroundColor: tone }}
                  />
                  <div
                    className="absolute top-0 h-full w-0.5 bg-[#D4AF37]"
                    style={{ left: `${Math.min(100, seuilPct)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-white/60">
                  Seuil de réussite : {seuil}/{total}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-3 gap-3">
          {[
            { label: "Réussies", value: stats.ok, cls: "text-emerald-300", icon: <CheckCircle2 size={15} /> },
            { label: "À revoir", value: stats.ko, cls: "text-rose-300", icon: <XCircle size={15} /> },
            { label: "En attente", value: stats.pending, cls: "text-sky-300", icon: <AlertCircle size={15} /> },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
              <div className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${s.cls}`}>
                {s.icon} {s.label}
              </div>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {s.value}
                <span className="text-sm font-medium text-white/50">/{stats.total}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {(correctionGlobale || commentaire) && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {correctionGlobale && (
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                <Sparkles size={14} /> Synthèse de {auteur}
              </p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#0F3D3E]">{correctionGlobale}</p>
            </div>
          )}
          {commentaire && (
            <div className="rounded-2xl border border-[#E6E1D5] bg-white p-5">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#737873]">
                <MessageSquareQuote size={14} /> Commentaire du correcteur
              </p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#3b3d3b]">{commentaire}</p>
            </div>
          )}
        </div>
      )}

      {questions.length > 0 && (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#0F3D3E]">
              <Award size={20} className="text-[#D4AF37]" /> Question par question
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-white p-1">
                <Filter size={13} className="ml-2 text-[#737873]" />
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      filter === f.id ? "bg-[#0F3D3E] text-white" : "text-[#5c5a54] hover:bg-[#FAF8F5]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAllOpen((v) => !v);
                  setVersion((v) => v + 1);
                }}
                className="rounded-full border border-[#E6E1D5] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5]"
              >
                {allOpen ? "Tout replier" : "Tout déplier"}
              </button>
            </div>
          </div>

          {visibles.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#D9D3C3] bg-white p-8 text-center text-sm text-[#737873]">
              Aucune question dans cette catégorie.
            </div>
          ) : (
            <ol className="mt-4 space-y-4">
              {visibles.map(({ q, i }) => (
                <QuestionCard key={`${q.key}-${version}`} q={q} index={i} defaultOpen={allOpen} />
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}