import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookPlus,
  ArrowLeft,
  CheckCircle2,
  UploadCloud,
  FileText,
  Film,
  X,
  Sparkles,
  Loader2,
  Plus,
  Target,
  Stethoscope,
  Users,
  BookCheck,
  Check,
} from "lucide-react";

const NIVEAUX = ["Débutant", "Intermédiaire", "Avancé"];
const LANGUES = ["Français", "Arabe", "Anglais"];
const PUBLICS_CIBLES = [
  "Étudiants en médecine",
  "Médecins généralistes",
  "Médecins spécialistes",
];

const SPECIALITES_COURS = [
  "Premiers secours",
  "Simulation médicale",
  "Anatomie",
  "Cardiologie",
  "Chirurgie",
  "Pédiatrie",
  "Dermatologie",
  "Neurologie",
  "Médecine générale",
  "Santé publique",
  "Hygiène hospitalière",
  "Nutrition",
  "Secourisme",
  "Radiologie",
  "Pharmacie",
  "Santé mentale",
  "Gynécologie",
  "Ophtalmologie",
  "Médecine d'urgence",
  "Biologie médicale",
];

const ACCEPTED_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".mp4",
  ".mov",
  ".avi",
  ".mkv",
  ".webm",
];

const ACCEPTED_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "video/mp4",
  "video/quicktime",
  "video/x-msvideo",
  "video/x-matroska",
  "video/webm",
];

const MAX_FILE_SIZE_MB = 200;

function getFileKind(file) {
  if (!file) return null;
  if (file.type === "application/pdf") return "pdf";
  if (
    file.type === "application/msword" ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  )
    return "word";
  if (file.type.startsWith("video/")) return "video";
  return "autre";
}

function BoutonIA({ onClick, disabled, enCours, libelle = "Générer avec l’IA" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A6B59] hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:no-underline"
    >
      {enCours ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <Sparkles size={14} />
      )}
      {enCours ? "Génération..." : libelle}
    </button>
  );
}

function ErreurIA({ erreur, cible }) {
  if (erreur?.cible !== cible) return null;
  return (
    <p role="alert" className="mb-1.5 text-xs font-medium text-red-600">
      {erreur.message}
    </p>
  );
}

function FileKindIcon({ kind }) {
  if (kind === "video") return <Film size={18} className="text-[#0F3D3E]" />;
  return <FileText size={18} className="text-[#0F3D3E]" />;
}

export default function AjouterCours() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    titre: "",
    description: "",
    duree: "",
    langueCours: "",
    niveauCours: "",
    prerequis: "",
  });

  // Publics cibles (choix multiple)
  const [publicsCibles, setPublicsCibles] = useState([]);

  // Spécialités sélectionnées parmi les 20 catégories
  const [specialites, setSpecialites] = useState([]);

  // Objectifs pédagogiques
  const [objectifs, setObjectifs] = useState([""]);

  const [contenuFichier, setContenuFichier] = useState(null);
  const [fileError, setFileError] = useState(null);

  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [aiError, setAiError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Génération IA des objectifs, prérequis et spécialités
  const [metaEnCours, setMetaEnCours] = useState(null); // "tout" ou nom du champ
  const [metaErreur, setMetaErreur] = useState(null); // { cible, message }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // --- Gestion des publics cibles ---
  const togglePublicCible = (pub) => {
    setPublicsCibles((prev) =>
      prev.includes(pub) ? prev.filter((p) => p !== pub) : [...prev, pub]
    );
  };

  // --- Gestion des spécialités ---
  const toggleSpecialite = (spec) => {
    setSpecialites((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  // --- Gestion des objectifs ---
  const handleObjectifChange = (index, value) => {
    setObjectifs((prev) => prev.map((obj, i) => (i === index ? value : obj)));
  };

  const addObjectif = () => {
    setObjectifs((prev) => [...prev, ""]);
  };

  const removeObjectif = (index) => {
    if (objectifs.length <= 1) return;
    setObjectifs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFileError(null);

    if (!file) {
      setContenuFichier(null);
      return;
    }

    const isTypeOk =
      ACCEPTED_MIME_TYPES.includes(file.type) ||
      ACCEPTED_EXTENSIONS.some((ext) =>
        file.name.toLowerCase().endsWith(ext)
      );

    if (!isTypeOk) {
      setFileError(
        "Format non supporté. Utilisez un PDF, un document Word (.doc/.docx) ou une vidéo (.mp4, .mov, .avi, .mkv, .webm)."
      );
      setContenuFichier(null);
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setFileError(
        `Le fichier dépasse la taille maximale de ${MAX_FILE_SIZE_MB} Mo.`
      );
      setContenuFichier(null);
      e.target.value = "";
      return;
    }

    setContenuFichier(file);
  };

  const removeFile = () => {
    setContenuFichier(null);
    setFileError(null);
  };

  const handleGenerateDescription = async () => {
    if (!form.titre.trim()) {
      setAiError("Veuillez d’abord saisir le titre du cours.");
      return;
    }

    if (!form.langueCours) {
      setAiError(
        "Veuillez sélectionner la langue du cours avant de générer la description."
      );
      return;
    }

    if (
      form.description.trim() &&
      !window.confirm("Remplacer la description actuelle ?")
    ) {
      return;
    }

    setAiError(null);
    setGenerating(true);

    try {
      const res = await fetch("/api/cours/generer-description", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          titre: form.titre,
          langueCours: form.langueCours,
          niveauCours: form.niveauCours || undefined,
          duree: form.duree || undefined,
          publicsCibles,
          specialites,
        }),
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(
          `Erreur serveur (${res.status}). Réponse non JSON. Voir la console.`
        );
      }

      if (!res.ok) {
        throw new Error(data.error || "Impossible de générer la description.");
      }

      setForm((prev) => ({
        ...prev,
        description: data.description || "",
      }));
    } catch (err) {
      setAiError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateMeta = async (cible) => {
    const champs =
      cible === "tout" ? ["specialites", "objectifs", "prerequis"] : [cible];

    const dejaRempli = {
      specialites: specialites.length > 0,
      objectifs: objectifs.some((o) => o.trim() !== ""),
      prerequis: form.prerequis.trim() !== "",
    };
    if (
      champs.some((c) => dejaRempli[c]) &&
      !window.confirm("Remplacer le contenu déjà saisi ?")
    ) {
      return;
    }

    setMetaErreur(null);
    setMetaEnCours(cible);

    try {
      const res = await fetch("/api/cours/generer-metadonnees", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          champs,
          titre: form.titre,
          langueCours: form.langueCours,
          description: form.description,
          niveauCours: form.niveauCours,
          duree: form.duree,
          publicsCibles,
          // Les spécialités régénérées ne doivent pas s'influencer elles-mêmes
          specialites: champs.includes("specialites") ? [] : specialites,
        }),
      });

      const data = await res.json().catch(() => {
        throw new Error(`Erreur serveur (${res.status}). Réponse non JSON.`);
      });
      if (!res.ok) {
        throw new Error(data.error || "Impossible de générer le contenu.");
      }

      if (data.specialites) {
        setSpecialites(
          data.specialites.filter((s) => SPECIALITES_COURS.includes(s))
        );
      }
      if (data.objectifs) setObjectifs(data.objectifs);
      if (data.prerequis) {
        setForm((prev) => ({ ...prev, prerequis: data.prerequis }));
      }
    } catch (err) {
      setMetaErreur({ cible, message: err.message });
    } finally {
      setMetaEnCours(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (publicsCibles.length === 0) {
      setError("Veuillez sélectionner au moins un public cible.");
      return;
    }

    if (specialites.length === 0) {
      setError("Veuillez sélectionner au moins une spécialité.");
      return;
    }

    const objectifsNettoyes = objectifs
      .map((o) => o.trim())
      .filter((o) => o !== "");
    if (objectifsNettoyes.length === 0) {
      setError("Veuillez renseigner au moins un objectif pédagogique.");
      return;
    }

    if (!contenuFichier) {
      setError("Veuillez joindre le contenu du cours (PDF, Word ou vidéo).");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("titre", form.titre);
      formData.append("description", form.description);
      formData.append("duree", form.duree);
      formData.append("langueCours", form.langueCours);
      formData.append("niveauCours", form.niveauCours);
      formData.append("publicsCibles", JSON.stringify(publicsCibles));
      formData.append("prerequis", form.prerequis);
      formData.append("specialites", JSON.stringify(specialites));
      formData.append("objectifs", JSON.stringify(objectifsNettoyes));
      formData.append("contenuFichier", contenuFichier);

      const res = await fetch("/api/cours", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(
          `Erreur serveur (${res.status}). Réponse non JSON. Voir la console.`
        );
      }

      if (!res.ok) {
        throw new Error(data.error || "Une erreur est survenue.");
      }

      setSuccess(true);
      setForm({
        titre: "",
        description: "",
        duree: "",
        langueCours: "",
        niveauCours: "",
        prerequis: "",
      });
      setPublicsCibles([]);
      setSpecialites([]);
      setObjectifs([""]);
      setContenuFichier(null);

      setTimeout(() => navigate("/dashboard/medecin/cours"), 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fileKind = getFileKind(contenuFichier);
  const canGenerate = form.titre.trim() !== "" && form.langueCours !== "";
  const iaBloquee = !canGenerate || metaEnCours !== null || loading;
  const propsIA = (champ) => ({
    onClick: () => handleGenerateMeta(champ),
    disabled: iaBloquee,
    enCours: metaEnCours === champ,
  });
  const champVerrouille = (champ) =>
    metaEnCours === champ || metaEnCours === "tout";

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-8">
      <div className="mx-auto max-w-3xl">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 text-sm font-medium text-[#3C3A34] hover:text-[#0F3D3E]"
        >
          <ArrowLeft size={16} />
          Retour
        </button>

        <div className="rounded-2xl border border-[#E4DFD3] bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#E8C77E]">
              <BookPlus size={22} />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#0F3D3E]">
                Ajouter un cours
              </h1>
              <p className="text-sm text-[#5C5A54]">
                Partagez vos connaissances avec vos patients et confrères
              </p>
            </div>
          </div>

          {success && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 size={18} />
              Cours ajouté avec succès. Il sera visible après validation par un
              administrateur. Redirection...
            </div>
          )}

          {error && (
            <div className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Titre */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">
                Titre du cours *
              </label>
              <input
                type="text"
                name="titre"
                value={form.titre}
                onChange={handleChange}
                required
                placeholder="Ex : Introduction à la cardiologie"
                className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
              />
            </div>

            {/* Langue */}
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">
                  Langue du cours *
                </label>
                <select
                  name="langueCours"
                  value={form.langueCours}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
                >
                  <option value="">Choisir la langue...</option>
                  {LANGUES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Génération groupée */}
            <div className="rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-4 py-3">
              <BoutonIA
                {...propsIA("tout")}
                libelle="Générer spécialités, objectifs et prérequis"
              />
              <p className="mt-1 text-xs text-[#5C5A54]">
                {canGenerate
                  ? "Relisez et corrigez les propositions avant de publier."
                  : "Saisissez le titre et choisissez la langue pour utiliser l’IA."}
              </p>
              <ErreurIA erreur={metaErreur} cible="tout" />
            </div>

            {/* Publics cibles (choix multiple) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-sm font-medium text-[#3C3A34]">
                  <Users size={15} className="text-[#0F3D3E]" />
                  Publics cibles * (plusieurs choix possibles)
                </label>
                {publicsCibles.length > 0 && (
                  <span className="text-xs font-medium text-[#2A6B59]">
                    {publicsCibles.length} sélectionné
                    {publicsCibles.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-3.5">
                {PUBLICS_CIBLES.map((pub) => {
                  const selected = publicsCibles.includes(pub);
                  return (
                    <button
                      key={pub}
                      type="button"
                      onClick={() => togglePublicCible(pub)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? "border-[#0F3D3E] bg-[#0F3D3E] text-[#F4C95D] shadow-sm"
                          : "border-[#E4DFD3] bg-white text-[#3C3A34] hover:border-[#0F3D3E]/40"
                      }`}
                    >
                      {selected && <Check size={12} />}
                      {pub}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spécialités / Catégories (les 20 catégories) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-sm font-medium text-[#3C3A34]">
                  <Stethoscope size={15} className="text-[#0F3D3E]" />
                  Spécialités / Catégories *
                </label>
                <div className="flex items-center gap-3">
                  {specialites.length > 0 && (
                    <span className="text-xs font-medium text-[#2A6B59]">
                      {specialites.length} sélectionnée
                      {specialites.length > 1 ? "s" : ""}
                    </span>
                  )}
                  <BoutonIA {...propsIA("specialites")} />
                </div>
              </div>

              <ErreurIA erreur={metaErreur} cible="specialites" />

              <div className="flex flex-wrap gap-2 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] p-3.5">
                {SPECIALITES_COURS.map((spec) => {
                  const selected = specialites.includes(spec);
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => toggleSpecialite(spec)}
                      disabled={champVerrouille("specialites")}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? "border-[#0F3D3E] bg-[#0F3D3E] text-[#F4C95D] shadow-sm"
                          : "border-[#E4DFD3] bg-white text-[#3C3A34] hover:border-[#0F3D3E]/40"
                      }`}
                    >
                      {selected && <Check size={12} />}
                      {spec}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Description + bouton IA */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label className="block text-sm font-medium text-[#3C3A34]">
                  Description *
                </label>

                <button
                  type="button"
                  onClick={handleGenerateDescription}
                  disabled={generating || !canGenerate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F3D3E]/20 bg-[#0F3D3E]/5 px-3 py-1.5 text-xs font-semibold text-[#0F3D3E] transition hover:bg-[#0F3D3E]/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {generating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Génération...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      {form.description.trim()
                        ? "Régénérer avec l’IA"
                        : "Générer avec l’IA"}
                    </>
                  )}
                </button>
              </div>

              {!canGenerate && (
                <p className="mb-1.5 text-xs text-[#5C5A54]">
                  Saisissez le titre et choisissez la langue pour utiliser l’IA.
                </p>
              )}
              {aiError && (
                <p role="alert" className="mb-1.5 text-xs font-medium text-red-600">
                  {aiError}
                </p>
              )}

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={4}
                disabled={generating}
                placeholder="Résumé du cours... ou cliquez sur « Générer avec l’IA »"
                className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
              />
            </div>

            {/* Objectifs pédagogiques */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-sm font-medium text-[#3C3A34]">
                  <Target size={15} className="text-[#0F3D3E]" />
                  Objectifs pédagogiques *
                </label>
                <div className="flex items-center gap-3">
                  <BoutonIA {...propsIA("objectifs")} />
                  <button
                    type="button"
                    onClick={addObjectif}
                    disabled={champVerrouille("objectifs")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A6B59] hover:underline"
                  >
                    <Plus size={14} />
                    Ajouter un objectif
                  </button>
                </div>
              </div>

              <ErreurIA erreur={metaErreur} cible="objectifs" />

              <div className="space-y-2">
                {objectifs.map((obj, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={obj}
                      disabled={champVerrouille("objectifs")}
                      onChange={(e) =>
                        handleObjectifChange(idx, e.target.value)
                      }
                      placeholder={`Objectif ${idx + 1} (ex : Maîtriser les gestes de premiers secours)`}
                      className="flex-1 rounded-xl border border-[#E4DFD3] px-4 py-2 text-sm outline-none focus:border-[#0F3D3E]"
                    />
                    {objectifs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeObjectif(idx)}
                        className="rounded-lg p-2 text-[#5C5A54] hover:bg-red-50 hover:text-red-600"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Prérequis */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-sm font-medium text-[#3C3A34]">
                  <BookCheck size={15} className="text-[#0F3D3E]" />
                  Prérequis (optionnel)
                </label>
                <BoutonIA {...propsIA("prerequis")} />
              </div>
              <ErreurIA erreur={metaErreur} cible="prerequis" />
              <textarea
                name="prerequis"
                value={form.prerequis}
                disabled={champVerrouille("prerequis")}
                onChange={handleChange}
                rows={2}
                placeholder="Ex : Notions de base en anatomie cardiaque et physiologie..."
                className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
              />
            </div>

            {/* Durée & Niveau */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">
                  Durée (minutes) *
                </label>
                <input
                  type="number"
                  name="duree"
                  value={form.duree}
                  onChange={handleChange}
                  required
                  min={1}
                  placeholder="45"
                  className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">
                  Niveau *
                </label>
                <select
                  name="niveauCours"
                  value={form.niveauCours}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-[#E4DFD3] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D3E]"
                >
                  <option value="">Choisir...</option>
                  {NIVEAUX.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Upload */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#3C3A34]">
                Contenu du cours (PDF, Word ou vidéo) *
              </label>

              {!contenuFichier ? (
                <label
                  htmlFor="contenuFichier"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#E4DFD3] bg-[#FBF9F4] px-4 py-8 text-center transition hover:border-[#0F3D3E]/40"
                >
                  <UploadCloud size={26} className="text-[#0F3D3E]" />
                  <p className="text-sm font-medium text-[#3C3A34]">
                    Cliquez pour importer un fichier
                  </p>
                  <p className="text-xs text-[#5C5A54]">
                    PDF, DOC, DOCX, MP4, MOV, AVI, MKV, WEBM — max{" "}
                    {MAX_FILE_SIZE_MB} Mo
                  </p>
                  <input
                    id="contenuFichier"
                    name="contenuFichier"
                    type="file"
                    accept={ACCEPTED_EXTENSIONS.join(",")}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4DFD3] bg-[#FBF9F4] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileKindIcon kind={fileKind} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#3C3A34]">
                        {contenuFichier.name}
                      </p>
                      <p className="text-xs text-[#5C5A54]">
                        {(contenuFichier.size / (1024 * 1024)).toFixed(1)} Mo
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={removeFile}
                    className="shrink-0 text-[#5C5A54] hover:text-red-600"
                    aria-label="Retirer le fichier"
                  >
                    <X size={18} />
                  </button>
                </div>
              )}

              {fileError && (
                <p className="mt-2 text-xs font-medium text-red-600">
                  {fileError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || generating || metaEnCours !== null}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-3 text-sm font-semibold text-[#F4C95D] shadow-md transition hover:bg-[#082829] disabled:opacity-60"
            >
              {loading ? "Ajout en cours..." : "Publier le cours"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}