import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Clock,
  Calendar,
  Target,
  Wallet,
  Loader2,
  AlertTriangle,
} from "lucide-react";

const API = "http://localhost:8000/api/formations";

const STATUT_UI = {
  en_attente: { label: "En attente de validation", cls: "bg-amber-100 text-amber-700" },
  acceptee: { label: "Acceptée", cls: "bg-green-100 text-green-700" },
  refusee: { label: "Refusée", cls: "bg-red-100 text-red-700" },
};

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }) : "Non définie";

function InfoItem({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-[#FAF8F5] p-4">
      <Icon size={18} className="mt-0.5 text-[#D4AF37]" />
      <div>
        <p className="text-xs text-[#737873]">{label}</p>
        <p className="text-sm font-medium text-[#0F3D3E]">{children}</p>
      </div>
    </div>
  );
}

export default function DetailFormation() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formation, setFormation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    fetch(`${API}/${id}`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then((res) => {
        if (res.status === 404) throw new Error("Formation introuvable.");
        if (!res.ok) throw new Error("Erreur lors du chargement de la formation.");
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setFormation(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`${API}/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        let message = "Erreur lors de la suppression.";
        if (res.status === 401) message = "Non connecté. Veuillez vous reconnecter.";
        else if (res.status === 403) message = "Vous ne pouvez pas supprimer cette formation.";
        throw new Error(message);
      }

      navigate("/dashboard/medecin/formations");
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-[#737873]">
        Chargement...
      </div>
    );
  }

  if (error || !formation) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] py-10">
        <div className="mx-auto max-w-3xl px-4">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error || "Formation introuvable."}
          </div>
          <Link
            to="/dashboard/medecin/formations"
            className="mt-4 inline-block text-sm font-semibold text-[#0F3D3E] hover:underline"
          >
            ← Retour à mes formations
          </Link>
        </div>
      </div>
    );
  }

  const statut = STATUT_UI[formation.statut] || STATUT_UI.en_attente;

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate("/dashboard/medecin/formations")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E1D5] bg-white text-[#0F3D3E] transition hover:bg-[#F3EFE6]"
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="font-serif text-2xl font-semibold text-[#0F3D3E]">
              Détails de la formation
            </h1>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E1D5] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statut.cls}`}>
              {statut.label}
            </span>
            {formation.gratuit && (
              <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                Gratuit
              </span>
            )}
            {formation.specialite && (
              <span className="rounded-full bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-medium text-[#0F3D3E]">
                {formation.specialite}
              </span>
            )}
          </div>

          <h2 className="text-2xl font-semibold text-[#0F3D3E]">{formation.titre}</h2>

          <div className="mt-6">
            <h3 className="mb-1.5 text-sm font-medium text-[#0F3D3E]">Description</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[#737873]">
              {formation.description}
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <InfoItem icon={Clock} label="Durée">
              {formation.duree} heure(s)
            </InfoItem>
            <InfoItem icon={Wallet} label="Prix">
              {formation.gratuit ? "Gratuit" : `${formation.prix} DT`}
            </InfoItem>
            <InfoItem icon={Calendar} label="Date de début">
              {formatDate(formation.dateDebut)}
            </InfoItem>
            <InfoItem icon={Calendar} label="Date de fin">
              {formatDate(formation.dateFin)}
            </InfoItem>
          </div>

          <div className="mt-6">
            <h3 className="mb-1.5 flex items-center gap-2 text-sm font-medium text-[#0F3D3E]">
              <Target size={16} className="text-[#D4AF37]" /> Objectifs pédagogiques
            </h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[#737873]">
              {formation.objectifs || "Aucun objectif renseigné."}
            </p>
          </div>

          {formation.statut === "refusee" && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Cette formation a été refusée. Vous pouvez la modifier : elle sera
              alors soumise à nouveau à validation.
            </div>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#E6E1D5] pt-6 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setShowDelete(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
            >
              <Trash2 size={18} /> Supprimer
            </button>
            <Link
              to={`/dashboard/medecin/formations/${formation.id}/modifier`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0F3D3E]/20 transition hover:bg-[#082829]"
            >
              <Pencil size={18} /> Modifier
            </Link>
          </div>
        </div>
      </div>

      {showDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="font-semibold text-[#0F3D3E]">Supprimer la formation ?</h2>
                <p className="mt-1 text-sm text-[#737873]">
                  « {formation.titre} » sera définitivement supprimée. Cette action est irréversible.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDelete(false)}
                className="rounded-xl border border-[#E6E1D5] px-5 py-2.5 text-sm font-semibold text-[#0F3D3E] transition hover:bg-[#FAF8F5] disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Suppression...
                  </>
                ) : (
                  "Supprimer"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}