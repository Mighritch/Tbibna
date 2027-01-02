import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Save, AlertCircle, Video, Copy, Check } from "lucide-react";

const CATEGORIES_OPTIONS = [
  { value: "premiers_secours", label: "Premiers secours" },
  { value: "simulation_medicale", label: "Simulation médicale" },
  { value: "anatomie", label: "Anatomie" },
  { value: "cardiologie", label: "Cardiologie" },
  { value: "chirurgie", label: "Chirurgie" },
  { value: "pediatrie", label: "Pédiatrie" },
  { value: "dermatologie", label: "Dermatologie" },
  { value: "neurologie", label: "Neurologie" },
  { value: "medecine_generale", label: "Médecine générale" },
  { value: "sante_publique", label: "Santé publique" },
  { value: "hygiene_hospitaliere", label: "Hygiène hospitalière" },
  { value: "nutrition", label: "Nutrition" },
  { value: "secourisme", label: "Secourisme" },
  { value: "radiologie", label: "Radiologie" },
  { value: "pharmacie", label: "Pharmacie" },
  { value: "sante_mentale", label: "Santé mentale" },
  { value: "gynecologie", label: "Gynécologie" },
  { value: "ophtalmologie", label: "Ophtalmologie" },
  { value: "medecine_urgence", label: "Médecine d'urgence" },
  { value: "biologie_medicale", label: "Biologie médicale" },
];

const MODES_OPTIONS = [
  { value: "presentiel", label: "Présentiel" },
  { value: "online", label: "En ligne" },
  { value: "hybride", label: "Hybride" },
];

export default function AjouterActivite() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lienVisio, setLienVisio] = useState(null);
  const [copie, setCopie] = useState(false);

  const [form, setForm] = useState({
    titre: "",
    description: "",
    objectifs: "",
    instructions: "",
    categorie: "",
    langue: "",
    difficulte: "",
    mode: "",
    localisation: "",
    duree: "",
    note: "",
    maxParticipants: "",
    prix: "0",
    dateLimiteDepot: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload = {
        ...form,
        localisation: form.mode === "online" ? null : form.localisation.trim(),
        duree: parseInt(form.duree, 10),
        note: form.note !== "" ? parseFloat(form.note) : null,
        maxParticipants:
          form.maxParticipants !== ""
            ? parseInt(form.maxParticipants, 10)
            : null,
        prix: form.prix !== "" ? parseFloat(form.prix) : 0,
        dateLimiteDepot: form.dateLimiteDepot || null,
      };

      const res = await fetch("/api/medecin/activites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la création");
      }

      const data = await res.json().catch(() => ({}));

      // Activité en ligne / hybride : on affiche le lien avant de quitter la page
      if (data.lienVisio) {
        setLienVisio(data.lienVisio);
        return;
      }

      navigate("/dashboard/medecin/activites");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copierLien = async () => {
    try {
      await navigator.clipboard.writeText(lienVisio);
      setCopie(true);
    } catch {
      setCopie(false);
    }
  };

  if (lienVisio) {
    return (
      <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-serif text-2xl font-bold text-[#0F3D3E]">
            Activité enregistrée
          </h1>
          <p className="mt-2 text-sm text-[#5C5A54]">
            Elle sera visible après validation par un administrateur. Voici votre
            lien de visioconférence :
          </p>

          <a
            href={lienVisio}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 block break-all rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-[#2A6B59] underline"
          >
            {lienVisio}
          </a>

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={copierLien}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E4DFD3] px-5 py-2.5 text-sm font-medium text-[#0F3D3E]"
            >
              {copie ? <Check size={16} /> : <Copy size={16} />}
              {copie ? "Lien copié" : "Copier le lien"}
            </button>
            <Link
              to="/dashboard/medecin/activites"
              className="rounded-xl bg-[#0F3D3E] px-6 py-2.5 text-sm font-semibold text-white"
            >
              Retour aux activités
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF9F4] p-6 sm:p-8">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/dashboard/medecin/activites"
            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-[#0F3D3E] hover:text-[#2A6B59]"
          >
            <ArrowLeft size={16} />
            Retour aux activités
          </Link>

          <h1 className="font-serif text-3xl font-bold text-[#0F3D3E]">
            Ajouter une activité
          </h1>

          <p className="mt-1 text-[#5C5A54]">
            Créez une nouvelle activité pour vos étudiants. Elle sera visible sur
            la plateforme uniquement après validation par un administrateur.
          </p>
        </div>

        {/* Formulaire */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-sm sm:p-8"
        >
          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <div className="space-y-5">
            {/* Titre */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                Titre *
              </label>
              <input
                type="text"
                name="titre"
                value={form.titre}
                onChange={handleChange}
                required
                minLength={3}
                maxLength={150}
                placeholder="Ex : Gestes de premiers secours en cas d'arrêt cardiaque"
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              />
            </div>

            {/* Catégorie + Langue */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Catégorie *
                </label>
                <select
                  name="categorie"
                  value={form.categorie}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                >
                  <option value="">Choisir une catégorie</option>
                  {CATEGORIES_OPTIONS.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Langue *
                </label>
                <select
                  name="langue"
                  value={form.langue}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                >
                  <option value="">Choisir une langue</option>
                  <option value="francais">Français</option>
                  <option value="anglais">Anglais</option>
                  <option value="arabe">Arabe</option>
                </select>
              </div>
            </div>

            {/* Mode d'activité */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                Mode d'activité *
              </label>
              <select
                name="mode"
                value={form.mode}
                onChange={handleChange}
                required
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              >
                <option value="">Choisir un mode</option>
                {MODES_OPTIONS.map((mode) => (
                  <option key={mode.value} value={mode.value}>
                    {mode.label}
                  </option>
                ))}
              </select>

              {(form.mode === "online" || form.mode === "hybride") && (
                <p className="mt-2 flex items-center gap-2 text-sm text-[#2A6B59]">
                  <Video size={16} />
                  Un lien de visioconférence sera généré automatiquement à
                  l’enregistrement.
                </p>
              )}
            </div>

            {/* Localisation (présentiel / hybride) */}
            {(form.mode === "presentiel" || form.mode === "hybride") && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Localisation *
                </label>
                <input
                  type="text"
                  name="localisation"
                  value={form.localisation}
                  onChange={handleChange}
                  required
                  maxLength={255}
                  placeholder="Ex : Faculté de médecine de Sousse, salle 3"
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>
            )}

            {/* Description */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                Description *
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={4}
                placeholder="Décrivez brièvement l'activité..."
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              />
            </div>

            {/* Objectifs */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                Objectifs *
              </label>
              <textarea
                name="objectifs"
                value={form.objectifs}
                onChange={handleChange}
                required
                rows={3}
                placeholder="Précisez les objectifs pédagogiques ou cliniques..."
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              />
            </div>

            {/* Instructions */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                Instructions *
              </label>
              <textarea
                name="instructions"
                value={form.instructions}
                onChange={handleChange}
                required
                rows={6}
                placeholder="Détaillez les étapes à suivre pour réaliser l'activité..."
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
              />
            </div>

            {/* Difficulté + Durée */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Difficulté *
                </label>
                <select
                  name="difficulte"
                  value={form.difficulte}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                >
                  <option value="">Choisir une difficulté</option>
                  <option value="facile">Facile</option>
                  <option value="moyen">Moyen</option>
                  <option value="difficile">Difficile</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Durée (minutes) *
                </label>
                <input
                  type="number"
                  name="duree"
                  value={form.duree}
                  onChange={handleChange}
                  required
                  min={1}
                  placeholder="30"
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>
            </div>

            {/* Note + Prix */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Note / Barème (/20)
                </label>
                <input
                  type="number"
                  name="note"
                  value={form.note}
                  onChange={handleChange}
                  min={0}
                  max={20}
                  step={0.5}
                  placeholder="Ex : 20"
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Prix (DT) *
                </label>
                <input
                  type="number"
                  name="prix"
                  value={form.prix}
                  onChange={handleChange}
                  required
                  min={0}
                  step={0.5}
                  placeholder="0 (Gratuit)"
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>
            </div>

            {/* Nombre de participants + Date limite dépôt */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Nombre max de participants
                </label>
                <input
                  type="number"
                  name="maxParticipants"
                  value={form.maxParticipants}
                  onChange={handleChange}
                  min={1}
                  placeholder="Illimité si vide"
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#0F3D3E]">
                  Date limite de dépôt
                </label>
                <input
                  type="datetime-local"
                  name="dateLimiteDepot"
                  value={form.dateLimiteDepot}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F5] px-4 py-3 text-sm text-black outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10"
                />
              </div>
            </div>
          </div>

          {/* Boutons */}
          <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
            <Link
              to="/dashboard/medecin/activites"
              className="rounded-xl border border-[#E4DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
            >
              Annuler
            </Link>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#082829] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>Enregistrer l’activité</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}