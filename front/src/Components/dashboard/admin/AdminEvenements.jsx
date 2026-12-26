import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  X,
  Calendar,
  MapPin,
  Video,
  Users,
  Clock,
  Hourglass,
  CheckCircle2,
  XCircle,
  Eye,
  Tag,
  Stethoscope,
  Search,
  Monitor,
} from "lucide-react";

const API = "/api/admin/evenements";

const TYPES_LABELS = {
  congres: "Congrès",
  conference: "Conférence",
  seminaire: "Séminaire",
};

const MODES_LABELS = {
  presentiel: "Présentiel",
  online: "Online",
  hybride: "Hybride",
};

const PUBLICS_LABELS = {
  etudiants: "Étudiants",
  medecins: "Médecins",
  les_deux: "Étudiants et médecins",
};

const STATUTS = {
  en_attente: {
    label: "En attente",
    titre: "Évènements en attente",
    cls: "bg-amber-100 text-amber-800",
    couleur: "#B45309",
    fond: "#FEF3C7",
    icon: Hourglass,
  },
  accepte: {
    label: "Acceptés",
    titre: "Évènements acceptés",
    cls: "bg-emerald-100 text-emerald-800",
    couleur: "#047857",
    fond: "#D1FAE5",
    icon: CheckCircle2,
  },
  refuse: {
    label: "Refusés",
    titre: "Évènements refusés",
    cls: "bg-red-100 text-red-800",
    couleur: "#B91C1C",
    fond: "#FEE2E2",
    icon: XCircle,
  },
};

const ORDRE = ["en_attente", "accepte", "refuse"];

const champClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] shadow-sm outline-none transition focus:border-[#2A6B59]";

const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : "—";

export default function AdminEvenements() {
  const [evenements, setEvenements] = useState([]);
  const [filtre, setFiltre] = useState("en_attente");
  const [recherche, setRecherche] = useState("");
  const [typeFiltre, setTypeFiltre] = useState("tous");
  const [modeFiltre, setModeFiltre] = useState("tous");
  const [publicFiltre, setPublicFiltre] = useState("tous");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(API, { credentials: "include" });
        if (!res.ok) throw new Error("Impossible de charger les évènements.");
        const data = await res.json();
        if (!cancelled) setEvenements(data);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const decider = async (id, action, body) => {
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`${API}/${id}/${action}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      if (!res.ok) throw new Error("L'action a échoué.");
      const maj = await res.json();
      setEvenements((liste) => liste.map((e) => (e.id === maj.id ? maj : e)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const refuser = (id) => {
    const motifRefus = window.prompt("Motif du refus (optionnel) :");
    if (motifRefus === null) return;
    decider(id, "refuser", { motifRefus });
  };

  const parStatut = useMemo(() => {
    const groupes = { en_attente: [], accepte: [], refuse: [] };
    const q = recherche.trim().toLowerCase();
    const resultats = evenements.filter(
      (e) =>
        (!q || (e.titre ?? "").toLowerCase().includes(q)) &&
        (typeFiltre === "tous" || e.typeEvenement === typeFiltre) &&
        (modeFiltre === "tous" || e.modeEvenement === modeFiltre) &&
        (publicFiltre === "tous" || e.publicCible === publicFiltre)
    );
    resultats.forEach((e) => {
      (groupes[e.statut] ?? groupes.en_attente).push(e);
    });
    return groupes;
  }, [evenements, recherche, typeFiltre, modeFiltre, publicFiltre]);

  const st = STATUTS[filtre];
  const StatutIcon = st.icon;
  const liste = parStatut[filtre];
  const filtresActifs =
    recherche.trim() !== "" || typeFiltre !== "tous" || modeFiltre !== "tous" || publicFiltre !== "tous";

  const reinitialiser = () => {
    setRecherche("");
    setTypeFiltre("tous");
    setModeFiltre("tous");
    setPublicFiltre("tous");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E]">
        Évènements proposés par les médecins
      </h1>
      <p className="mt-1 text-sm text-[#737873]">
        Un évènement n&apos;est visible sur la plateforme qu&apos;après votre acceptation.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {ORDRE.map((valeur) => {
          const actif = filtre === valeur;
          const s = STATUTS[valeur];
          return (
            <button
              key={valeur}
              type="button"
              onClick={() => setFiltre(valeur)}
              style={{
                backgroundColor: actif ? "#0F3D3E" : "#FFFFFF",
                color: actif ? "#FFFFFF" : "#0F3D3E",
                border: "1px solid rgba(15,61,62,0.2)",
                borderRadius: 9999,
                padding: "6px 16px",
                fontSize: 14,
                fontWeight: 500,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {s.label}
              <span
                style={{
                  minWidth: 22,
                  padding: "1px 7px",
                  borderRadius: 9999,
                  fontSize: 12,
                  fontWeight: 700,
                  textAlign: "center",
                  backgroundColor: actif ? "rgba(255,255,255,0.2)" : s.fond,
                  color: actif ? "#FFFFFF" : s.couleur,
                }}
              >
                {parStatut[valeur].length}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-80">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737873]"
          />
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher par titre..."
            aria-label="Rechercher par titre"
            className={`${champClass} pl-9`}
          />
        </div>
        <select
          value={typeFiltre}
          onChange={(e) => setTypeFiltre(e.target.value)}
          aria-label="Filtrer par type d'évènement"
          className={`${champClass} sm:w-52`}
        >
          <option value="tous">Tous les types</option>
          {Object.entries(TYPES_LABELS).map(([valeur, label]) => (
            <option key={valeur} value={valeur}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={modeFiltre}
          onChange={(e) => setModeFiltre(e.target.value)}
          aria-label="Filtrer par mode d'évènement"
          className={`${champClass} sm:w-52`}
        >
          <option value="tous">Tous les modes</option>
          {Object.entries(MODES_LABELS).map(([valeur, label]) => (
            <option key={valeur} value={valeur}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={publicFiltre}
          onChange={(e) => setPublicFiltre(e.target.value)}
          aria-label="Filtrer par public cible"
          className={`${champClass} sm:w-60`}
        >
          <option value="tous">Tous les publics</option>
          {Object.entries(PUBLICS_LABELS).map(([valeur, label]) => (
            <option key={valeur} value={valeur}>
              {label}
            </option>
          ))}
        </select>
        {filtresActifs && (
          <button
            type="button"
            onClick={reinitialiser}
            className="text-sm font-semibold text-[#2A6B59] hover:underline"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <p className="mt-8 text-[#737873]">Chargement…</p>
      ) : (
        <section className="mt-8">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="flex items-center gap-2 text-xl font-semibold text-[#0F3D3E]">
              <StatutIcon size={20} style={{ color: st.couleur }} />
              {st.titre}
            </h2>
            <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${st.cls}`}>
              {liste.length}
            </span>
          </div>

          {liste.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#E6E1D5] bg-white px-4 py-6 text-center text-sm text-[#737873]">
              {filtresActifs
                ? "Aucun évènement de ce statut ne correspond à vos filtres."
                : "Aucun évènement dans ce statut."}
            </p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {liste.map((e) => (
                <article
                  key={e.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-semibold text-[#0F3D3E]">{e.titre}</h3>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}
                      >
                        <StatutIcon size={13} />
                        {st.label.replace(/s$/, "")}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {e.typeEvenement && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D3E] px-2.5 py-0.5 font-semibold text-white">
                          <Tag size={12} />
                          {TYPES_LABELS[e.typeEvenement] ?? e.typeEvenement}
                        </span>
                      )}
                      {e.modeEvenement && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#2A6B59]/30 bg-[#EBF3F0] px-2.5 py-0.5 font-semibold text-[#2A6B59]">
                          <Monitor size={12} />
                          {MODES_LABELS[e.modeEvenement] ?? e.modeEvenement}
                        </span>
                      )}
                      {e.specialite && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-2.5 py-0.5 font-medium text-[#0F3D3E]">
                          <Stethoscope size={12} className="text-[#2A6B59]" />
                          {e.specialite}
                        </span>
                      )}
                      {e.publicCible && (
                        <span className="rounded-full bg-[#EBF3F0] px-2.5 py-0.5 font-medium text-[#2A6B59]">
                          {PUBLICS_LABELS[e.publicCible] ?? e.publicCible}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-[#737873]">
                      Proposé par <strong>{e.auteurNom || "—"}</strong>
                    </p>

                    <p className="mt-3 line-clamp-3 text-sm text-[#4A4D4A]">{e.description}</p>

                    <ul className="mt-4 space-y-1.5 text-sm text-[#4A4D4A]">
                      <li className="flex items-center gap-2">
                        <Calendar size={15} /> {fmt(e.dateDebut)} → {fmt(e.dateFin)}
                      </li>
                      <li className="flex items-center gap-2">
                        <Clock size={15} /> {e.duree} h
                      </li>
                      {e.localisation && (
                        <li className="flex items-center gap-2">
                          <MapPin size={15} /> {e.localisation}
                        </li>
                      )}
                      {e.lienVisio && (
                        <li className="flex items-center gap-2">
                          <Video size={15} />
                          <a href={e.lienVisio} target="_blank" rel="noopener noreferrer" className="break-all font-semibold underline">Rejoindre la visioconférence</a>
                        </li>
                      )}
                      <li className="flex items-center gap-2">
                        <Users size={15} /> {e.nombreDeParticipant} participants —{" "}
                        {e.prix > 0 ? `${e.prix} DT` : "Gratuit"}
                      </li>
                    </ul>

                    {e.statut === "refuse" && e.motifRefus && (
                      <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                        Motif : {e.motifRefus}
                      </p>
                    )}

                    {e.statut !== "en_attente" && e.dateDecision && (
                      <p className="mt-3 text-xs text-[#737873]">
                        Décision du {fmt(e.dateDecision)}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E6E1D5] pt-4">
                    <Link
                      to={`/dashboard/admin/evenements/${e.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F3D3E]/20 bg-[#FAF8F5] px-4 py-2 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#0F3D3E] hover:text-white"
                    >
                      <Eye size={16} /> Détails
                    </Link>
                    {e.statut !== "accepte" && (
                      <button
                        type="button"
                        disabled={busyId === e.id}
                        onClick={() => decider(e.id, "accepter")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2A6B59] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0F3D3E] disabled:opacity-50"
                      >
                        <Check size={16} /> Accepter
                      </button>
                    )}
                    {e.statut !== "refuse" && (
                      <button
                        type="button"
                        disabled={busyId === e.id}
                        onClick={() => refuser(e.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <X size={16} /> Refuser
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}