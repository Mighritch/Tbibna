import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarPlus, Stethoscope } from "lucide-react";
import { chargerGoogle, creerLienMeet } from "../../utils/googleMeet";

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

const INITIAL = {
  titre: "",
  typeEvenement: "congres",
  modeEvenement: "presentiel",
  specialites: [],
  publicCible: "les_deux",
  description: "",
  programme: "",
  objectifs: "",
  dateDebut: "",
  dateFin: "",
  localisation: "",
  nombreDeParticipant: "",
  prix: "0",
  rib: "",
};

// Même règle que le serveur (Evenement.php) :
// nombre de jours (début et fin inclus) x (heure de fin - heure de début).
// Évènement de nuit : temps réellement écoulé. Arrondi à l'heure supérieure.
function calculerDuree(dateDebut, dateFin) {
  if (!dateDebut || !dateFin) return null;

  // Valeurs "AAAA-MM-JJTHH:mm", lues en UTC pour éviter les changements d'heure
  const debut = new Date(`${dateDebut}Z`);
  const fin = new Date(`${dateFin}Z`);
  if (!(fin > debut)) return null;

  const minutes = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();
  const minutesParJour = minutes(fin) - minutes(debut);

  if (minutesParJour <= 0) return Math.ceil((fin - debut) / 3_600_000);

  const jour = (d) => Math.floor(d.getTime() / 86_400_000);
  const jours = jour(fin) - jour(debut) + 1;

  return Math.ceil((jours * minutesParJour) / 60);
}

function validate(f) {
  const e = {};
  if (!f.titre.trim()) e.titre = "Le titre est obligatoire.";
  if (!["congres", "conference", "seminaire"].includes(f.typeEvenement)) {
    e.typeEvenement = "Le type d'évènement est obligatoire.";
  }
  if (!["presentiel", "online", "hybride"].includes(f.modeEvenement)) {
    e.modeEvenement = "Le mode d'évènement est obligatoire.";
  }
  if (!f.specialites.length) e.specialites = "Veuillez choisir au moins une spécialité.";
  if (!["etudiants", "medecins", "les_deux"].includes(f.publicCible)) {
    e.publicCible = "Le public cible est obligatoire.";
  }
  if (!f.description.trim()) e.description = "La description est obligatoire.";
  if (!f.programme.trim()) e.programme = "Le programme est obligatoire.";
  if (!f.objectifs.trim()) e.objectifs = "Les objectifs sont obligatoires.";
  if (f.modeEvenement !== "online" && !f.localisation.trim()) e.localisation = "La localisation est obligatoire.";
  if (!f.dateDebut) e.dateDebut = "La date de début est obligatoire.";
  if (!f.dateFin) e.dateFin = "La date de fin est obligatoire.";
  if (f.dateDebut && f.dateFin && new Date(f.dateFin) <= new Date(f.dateDebut)) {
    e.dateFin = "La date de fin doit être postérieure à la date de début.";
  }
  if (!Number.isInteger(Number(f.nombreDeParticipant)) || Number(f.nombreDeParticipant) < 1) {
    e.nombreDeParticipant = "Le nombre de participants doit être supérieur à 0.";
  }
  if (f.prix === "" || Number(f.prix) < 0 || Number.isNaN(Number(f.prix))) {
    e.prix = "Le prix ne peut pas être négatif.";
  }
  if (Number(f.prix) > 0 && f.rib.trim() && !/^\d{20}$/.test(f.rib.replace(/[\s-]/g, ""))) {
    e.rib = "Le RIB doit contenir exactement 20 chiffres.";
  }
  return e;
}

const inputClass =
  "w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#181919] outline-none transition focus:border-[#0F3D3E] focus:ring-2 focus:ring-[#0F3D3E]/10";

function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-[#0F3D3E]">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function AjouterEvenement() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [globalError, setGlobalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const lienGenere = useRef("");
  const duree = calculerDuree(form.dateDebut, form.dateFin);

  useEffect(() => {
    chargerGoogle().catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const toggleSpecialite = (specialite) => {
    setForm((prev) => ({
      ...prev,
      specialites: prev.specialites.includes(specialite)
        ? prev.specialites.filter((s) => s !== specialite)
        : [...prev.specialites, specialite],
    }));
    setErrors((prev) => ({ ...prev, specialites: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGlobalError("");

    const clientErrors = validate(form);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      let lienVisio = "";
      if (form.modeEvenement !== "presentiel") {
        try {
          lienGenere.current ||= await creerLienMeet();
          lienVisio = lienGenere.current;
        } catch (err) {
          setGlobalError(err.message);
          return;
        }
      }

      const res = await fetch("/api/evenements", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: form.titre.trim(),
          typeEvenement: form.typeEvenement,
          modeEvenement: form.modeEvenement,
          specialites: form.specialites,
          publicCible: form.publicCible,
          description: form.description.trim(),
          programme: form.programme.trim(),
          objectifs: form.objectifs.trim(),
          localisation: form.modeEvenement === "online" ? "" : form.localisation.trim(),
          lienVisio,
          dateDebut: form.dateDebut,
          dateFin: form.dateFin,
          nombreDeParticipant: Number(form.nombreDeParticipant),
          prix: Number(form.prix),
          rib: form.rib.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 422) {
        setErrors(data.errors || {});
        setGlobalError(data.message || "Formulaire invalide.");
        return;
      }
      if (!res.ok) {
        setGlobalError(data.message || "Une erreur est survenue.");
        return;
      }

      navigate("/dashboard/medecin/evenements");
    } catch {
      setGlobalError("Impossible de contacter le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <Link
        to="/dashboard/medecin/evenements"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#0F3D3E] hover:text-[#2A6B59]"
      >
        <ArrowLeft size={16} /> Retour aux évènements
      </Link>

      <div className="rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F3D3E] text-[#D4AF37]">
            <CalendarPlus size={22} />
          </span>
          <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
            Ajouter un évènement
          </h1>
        </div>

        {globalError && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {globalError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Field label="Titre" error={errors.titre}>
            <input name="titre" value={form.titre} onChange={handleChange} className={inputClass} />
          </Field>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Type d'évènement" error={errors.typeEvenement}>
              <select
                name="typeEvenement"
                value={form.typeEvenement}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="congres">Congrès</option>
                <option value="conference">Conférence</option>
                <option value="seminaire">Séminaire</option>
              </select>
            </Field>

            <Field label="Mode d'évènement" error={errors.modeEvenement}>
              <select
                name="modeEvenement"
                value={form.modeEvenement}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="presentiel">Présentiel</option>
                <option value="online">Online</option>
                <option value="hybride">Hybride</option>
              </select>
            </Field>

            <Field label="Public cible" error={errors.publicCible}>
              <select
                name="publicCible"
                value={form.publicCible}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="etudiants">Étudiants</option>
                <option value="medecins">Médecins</option>
                <option value="les_deux">Les deux</option>
              </select>
            </Field>
          </div>

          <div role="group" aria-labelledby="specialites-label">
            <p
              id="specialites-label"
              className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-[#0F3D3E]"
            >
              <Stethoscope size={16} /> Spécialités / Catégories *
            </p>
            <div className="grid gap-2 rounded-2xl border border-[#E6E1D5] bg-[#FAF8F5] p-4 sm:grid-cols-2 md:grid-cols-3">
              {SPECIALITES.map((specialite) => {
                const active = form.specialites.includes(specialite);
                return (
                  <label
                    key={specialite}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                      active
                        ? "border-[#0F3D3E] bg-[#0F3D3E] font-semibold text-white"
                        : "border-[#E6E1D5] bg-white text-[#181919] hover:border-[#0F3D3E]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleSpecialite(specialite)}
                      className="h-4 w-4 shrink-0 accent-[#D4AF37]"
                    />
                    {specialite}
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-[#737873]">{form.specialites.length} spécialité(s) sélectionnée(s)</p>
            {errors.specialites && <p className="mt-1 text-xs text-red-600">{errors.specialites}</p>}
          </div>

          <Field label="Description" error={errors.description}>
            <textarea
              name="description"
              rows={4}
              value={form.description}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Programme d'évènement" error={errors.programme}>
            <textarea
              name="programme"
              rows={5}
              value={form.programme}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Objectifs d'évènement" error={errors.objectifs}>
            <textarea
              name="objectifs"
              rows={4}
              value={form.objectifs}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Date et heure de début" error={errors.dateDebut}>
              <input
                type="datetime-local"
                name="dateDebut"
                value={form.dateDebut}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
            <Field label="Date et heure de fin" error={errors.dateFin}>
              <input
                type="datetime-local"
                name="dateFin"
                value={form.dateFin}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Durée (calculée automatiquement)">
            <input
              readOnly
              value={duree === null ? "" : `${duree} h`}
              placeholder="Choisissez les dates et heures de début et de fin"
              className={`${inputClass} cursor-default bg-[#FAF8F5]`}
            />
          </Field>

          {form.modeEvenement !== "online" && (
            <Field label="Localisation" error={errors.localisation}>
              <input name="localisation" value={form.localisation} onChange={handleChange} className={inputClass} />
            </Field>
          )}

          {form.modeEvenement !== "presentiel" && (
            <p className="rounded-xl bg-[#EBF3F0] px-4 py-3 text-sm text-[#2A6B59]">
              Le lien Google Meet sera généré automatiquement lors de la création.
            </p>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nombre de participants" error={errors.nombreDeParticipant}>
              <input
                type="number"
                min="1"
                step="1"
                name="nombreDeParticipant"
                value={form.nombreDeParticipant}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
            <Field label="Prix (DT)" error={errors.prix}>
              <input
                type="number"
                min="0"
                step="0.01"
                name="prix"
                value={form.prix}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
          </div>

          {Number(form.prix) > 0 && (
            <Field label="RIB bancaire (20 chiffres, pour les virements)" error={errors.rib}>
              <input
                name="rib"
                inputMode="numeric"
                maxLength={30}
                value={form.rib}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Link
              to="/dashboard/medecin/evenements"
              className="rounded-xl border border-[#0F3D3E]/15 px-6 py-3 text-sm font-semibold text-[#0F3D3E] hover:bg-[#FAF8F5]"
            >
              Annuler
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0F3D3E] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829] disabled:opacity-60"
            >
              {submitting ? "Enregistrement..." : "Créer l'évènement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}