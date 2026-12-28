import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Loader2, Users } from "lucide-react";

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/10";

const labelClass = "block text-sm font-medium text-[#0F3D3E] mb-1.5";

const SPECIALITES = [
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

const PUBLICS_CIBLES = [
  "Étudiants en médecine",
  "Médecins généralistes",
  "Médecins spécialistes",
];

// Durée = nombre de jours (début et fin inclus) × heures par jour
const calculerDuree = ({ dateDebut, dateFin, heureDebut, heureFin }) => {
  if (!dateDebut || !dateFin || !heureDebut || !heureFin) return "";
  const enMinutes = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const jours = Math.round((Date.parse(dateFin) - Date.parse(dateDebut)) / 86400000) + 1;
  const minutes = enMinutes(heureFin) - enMinutes(heureDebut);
  if (jours < 1 || minutes <= 0) return "";
  return Math.max(1, Math.round((jours * minutes) / 60));
};

export default function AjouterFormation({ isAdmin = false }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [form, setForm] = useState({
    titre: "",
    description: "",
    specialite: "",
    niveau: "",
    langue: "Français",
    publicCible: [],
    programme: "",
    capaciteMax: "",
    dateDebut: "",
    dateFin: "",
    heureDebut: "",
    heureFin: "",
    prix: "",
    gratuit: false,
    objectifs: "",
  });

  const duree = calculerDuree(form);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "gratuit" && checked ? { prix: "" } : {}),
    }));
  };

  const togglePublicCible = (item) => {
    setForm((prev) => {
      const exists = prev.publicCible.includes(item);
      return {
        ...prev,
        publicCible: exists
          ? prev.publicCible.filter((v) => v !== item)
          : [...prev.publicCible, item],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (form.publicCible.length === 0) {
      setError("Veuillez sélectionner au moins un public cible.");
      return;
    }

    if (duree === "") {
      setError("Vérifiez les dates et les heures : la fin doit être après le début.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://localhost:8000/api/formations", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          ...form,
          duree,
          capaciteMax: form.capaciteMax !== "" ? Number(form.capaciteMax) : null,
          prix: form.gratuit ? 0 : Number(form.prix || 0),
        }),
      });

      if (!response.ok) {
        let message = "Erreur lors de la création";

        if (response.status === 401) {
          message = "Non connecté. Veuillez vous reconnecter.";
        } else if (response.status === 403) {
          message = "Accès non autorisé.";
        } else {
          try {
            const err = await response.json();
            message = err.error || err.message || message;
          } catch {
            // La réponse n'est pas au format JSON valide, on conserve le message par défaut
          }
        }

        throw new Error(message);
      }

      navigate(isAdmin ? "/dashboard/admin/formations" : "/dashboard/medecin/formations");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#F3EFE6]"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
              Ajouter une formation
            </h1>
            <p className="text-sm text-[#737873]">
              Créez une nouvelle formation pour les étudiants
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm sm:p-8"
        >
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-6">
            <div>
              <label className={labelClass}>Titre de la formation *</label>
              <input
                type="text"
                name="titre"
                required
                value={form.titre}
                onChange={handleChange}
                className={inputClass}
                placeholder="Ex: Lecture et interprétation de l'ECG"
              />
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Spécialité</label>
                <select
                  name="specialite"
                  value={form.specialite}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="">Sélectionner...</option>
                  {SPECIALITES.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Niveau</label>
                <select
                  name="niveau"
                  value={form.niveau}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="">Sélectionner...</option>
                  <option value="Débutant">Débutant</option>
                  <option value="Intermédiaire">Intermédiaire</option>
                  <option value="Avancé">Avancé</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Langue</label>
                <select
                  name="langue"
                  value={form.langue}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="Français">Français</option>
                  <option value="Anglais">Anglais</option>
                  <option value="Arabe">Arabe</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-medium text-[#0F3D3E]">
                <Users size={15} className="text-[#0F3D3E]" />
                <span>Publics cibles * (plusieurs choix possibles)</span>
              </label>
              <div
                role="group"
                aria-label="Publics cibles"
                className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-[#E6E1D5] bg-[#FAF8F5] px-5 py-3"
              >
                {PUBLICS_CIBLES.map((item) => {
                  const selected = form.publicCible.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => togglePublicCible(item)}
                      aria-pressed={selected}
                      className={`rounded-full px-4 py-1.5 text-sm transition ${
                        selected
                          ? "bg-[#0F3D3E] font-medium text-white shadow-sm"
                          : "font-normal text-[#1E2320] hover:bg-[#F3EFE6] hover:text-[#0F3D3E]"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className={labelClass}>Description *</label>
              <textarea
                name="description"
                required
                rows={4}
                value={form.description}
                onChange={handleChange}
                className={inputClass}
                placeholder="Décrivez le contenu de la formation..."
              />
            </div>

            <div>
              <label className={labelClass}>Programme détaillé</label>
              <textarea
                name="programme"
                rows={5}
                value={form.programme}
                onChange={handleChange}
                className={inputClass}
                placeholder="Module 1 : ...&#10;Module 2 : ..."
              />
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Durée (heures)</label>
                <input
                  type="number"
                  readOnly
                  value={duree}
                  className={`${inputClass} cursor-not-allowed opacity-70`}
                  placeholder="Remplissez les dates et les heures"
                />
                <p className="mt-1 text-xs text-[#737873]">Calculée automatiquement : nombre de jours × heures par jour</p>
              </div>

              <div>
                <label className={labelClass}>Capacité maximale (places)</label>
                <input
                  type="number"
                  name="capaciteMax"
                  min="1"
                  value={form.capaciteMax}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Ex: 30 (laisser vide si illimité)"
                />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Date de début *</label>
                <input
                  type="date"
                  name="dateDebut"
                  required
                  value={form.dateDebut}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Date de fin *</label>
                <input
                  type="date"
                  name="dateFin"
                  required
                  value={form.dateFin}
                  min={form.dateDebut || undefined}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Heure de début *</label>
                <input
                  type="time"
                  name="heureDebut"
                  required
                  value={form.heureDebut}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Heure de fin *</label>
                <input
                  type="time"
                  name="heureFin"
                  required
                  value={form.heureFin}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Prix (DT)</label>
                <input
                  type="number"
                  name="prix"
                  min="0"
                  step="0.01"
                  value={form.prix}
                  onChange={handleChange}
                  disabled={form.gratuit}
                  className={`${inputClass} disabled:opacity-50`}
                  placeholder="0.00"
                />
              </div>

              <div className="flex items-end">
                <label className="flex cursor-pointer select-none items-center gap-3">
                  <input
                    type="checkbox"
                    name="gratuit"
                    checked={form.gratuit}
                    onChange={handleChange}
                    className="h-5 w-5 rounded border-[#E6E1D5] text-[#0F3D3E] focus:ring-[#0F3D3E]"
                  />
                  <span className="text-sm font-medium text-[#0F3D3E]">
                    Formation gratuite
                  </span>
                </label>
              </div>
            </div>

            <div>
              <label className={labelClass}>Objectifs pédagogiques</label>
              <textarea
                name="objectifs"
                rows={3}
                value={form.objectifs}
                onChange={handleChange}
                className={inputClass}
                placeholder="Ce que l'étudiant saura faire à la fin de la formation..."
              />
            </div>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-xl border border-[#E6E1D5] bg-white px-6 py-3 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5]"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Enregistrement...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Publier la formation
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}