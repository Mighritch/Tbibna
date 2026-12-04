import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import {
  SPECIALITES_EXAMEN,
  NIVEAUX_EXAMEN,
  TYPES_EXAMEN,
} from "../../constants/examenConstants";

export default function AjouterExamen() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    titre: "",
    specialite: "Cardiologie",
    niveau: "Intermédiaire",
    typeExamen: "QCM",
    instructions: "",
    duree: 60,
    pointsTotaux: 20,
    pointsDePassage: 10,
    tentativeMax: 1,
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/examens", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          titre: form.titre,
          specialite: form.specialite,
          niveau: form.niveau,
          typeExamen: form.typeExamen,
          instructions: form.instructions,
          duree: Number(form.duree),
          pointsTotaux: Number(form.pointsTotaux),
          pointsDePassage: Number(form.pointsDePassage),
          tentativeMax: Number(form.tentativeMax),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erreur lors de la création");
      }

      navigate("/dashboard/medecin/examens");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/dashboard/medecin/examens"
        className="inline-flex items-center gap-2 text-sm text-[#737873] hover:text-[#0F3D3E] mb-6"
      >
        <ArrowLeft size={16} />
        Retour aux examens
      </Link>

      <h1 className="font-serif text-3xl font-semibold text-[#0F3D3E] mb-2">
        Ajouter un examen
      </h1>
      <p className="text-sm text-[#737873] mb-8">
        Remplissez les informations de base. L’examen sera soumis à validation par un administrateur avant publication.
      </p>

      {error && (
        <div className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 bg-white rounded-2xl border border-[#E6E1D5] p-6 sm:p-8 shadow-sm"
      >
        <div>
          <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
            Titre de l’examen *
          </label>
          <input
            type="text"
            name="titre"
            required
            value={form.titre}
            onChange={handleChange}
            className="w-full rounded-xl border border-[#E6E1D5] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            placeholder="Ex: Examen de Cardiologie - Module 1"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Spécialité *
            </label>
            <select
              name="specialite"
              required
              value={form.specialite}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            >
              {SPECIALITES_EXAMEN.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Niveau *
            </label>
            <select
              name="niveau"
              required
              value={form.niveau}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            >
              {NIVEAUX_EXAMEN.map((niv) => (
                <option key={niv} value={niv}>
                  {niv}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Type d’examen *
            </label>
            <select
              name="typeExamen"
              required
              value={form.typeExamen}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] bg-white px-4 py-3 text-sm text-[#0F3D3E] focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            >
              {TYPES_EXAMEN.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
            Instructions
          </label>
          <textarea
            name="instructions"
            rows={4}
            value={form.instructions}
            onChange={handleChange}
            className="w-full rounded-xl border border-[#E6E1D5] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            placeholder="Instructions pour les étudiants..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Durée (minutes) *
            </label>
            <input
              type="number"
              name="duree"
              required
              min={5}
              value={form.duree}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Points totaux
            </label>
            <input
              type="number"
              name="pointsTotaux"
              min={1}
              value={form.pointsTotaux}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Seuil de passage
            </label>
            <input
              type="number"
              name="pointsDePassage"
              min={0}
              value={form.pointsDePassage}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F3D3E] mb-1.5">
              Tentatives max *
            </label>
            <input
              type="number"
              name="tentativeMax"
              required
              min={1}
              value={form.tentativeMax}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E6E1D5] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F3D3E]/30"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <Link
            to="/dashboard/medecin/examens"
            className="rounded-xl border border-[#E6E1D5] px-5 py-2.5 text-sm font-medium text-[#0F3D3E] hover:bg-[#FAF8F5]"
          >
            Annuler
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#082829] disabled:opacity-60"
          >
            <Save size={16} />
            {loading ? "Enregistrement..." : "Soumettre l’examen"}
          </button>
        </div>
      </form>
    </div>
  );
}