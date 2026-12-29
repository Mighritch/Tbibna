import { useState } from "react";
import { Banknote, CreditCard, Landmark, Loader2, X } from "lucide-react";

const METHODES = [
  ["espece", "Espèces", Banknote],
  ["carte", "Carte bancaire", CreditCard],
  ["virement", "Virement bancaire", Landmark],
];

const inputCls = "w-full rounded-xl border border-[#E6E1D5] bg-white px-3 py-2.5 text-sm text-[#0F3D3E] outline-none focus:border-[#0F3D3E]";

const detectMarque = (n) => (n.startsWith("4") ? "Visa" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : "Autre");

export default function PaiementModal({ formation, onClose, onConfirm }) {
  const [methode, setMethode] = useState("");
  const [carte, setCarte] = useState({ titulaire: "", numero: "", expiration: "", cvc: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Les évènements ont un mode ; pour eux, le médecin créateur confirme chaque paiement
  const estEvenement = Boolean(formation.modeEvenement);

  // Évènements online ou hybrides : pas de paiement en espèces
  const sansEspeces = ["online", "hybride"].includes(formation.modeEvenement);
  const methodes = METHODES.filter(
    ([value]) => !(value === "espece" && sansEspeces) && !(value === "virement" && !formation.rib)
  );

  const change = (key) => (e) => setCarte((prev) => ({ ...prev, [key]: e.target.value }));

  const validerCarte = () => {
    const numero = carte.numero.replace(/\s/g, "");
    if (!carte.titulaire.trim()) return "Saisissez le nom du titulaire.";
    // Le serveur des évènements exige exactement 16 chiffres
    const formatNumero = estEvenement ? /^\d{16}$/ : /^\d{13,19}$/;
    if (!formatNumero.test(numero)) return "Numéro de carte invalide.";
    const match = carte.expiration.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!match) return "Date d'expiration invalide (MM/AA).";
    if (new Date(2000 + Number(match[2]), Number(match[1]), 1) <= new Date()) return "Cette carte est expirée.";
    if (!/^\d{3,4}$/.test(carte.cvc)) return "Code CVC invalide.";
    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!methode) return setError("Choisissez une méthode de paiement.");
    const payload = { methode };
    let carteSaisie = null;
    if (methode === "carte") {
      const message = validerCarte();
      if (message) return setError(message);
      const numero = carte.numero.replace(/\s/g, "");
      payload.carteDerniers4 = numero.slice(-4);
      payload.carteMarque = detectMarque(numero);
      // Détails de la carte, utilisés seulement par les évènements (2e argument de onConfirm)
      carteSaisie = { titulaire: carte.titulaire.trim(), numero, expiration: carte.expiration, cvv: carte.cvc };
    }
    setError("");
    setBusy(true);
    try {
      await onConfirm(payload, carteSaisie);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={submit} noValidate className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F3D3E]">Paiement de l'inscription</h2>
            <p className="mt-1 text-sm text-[#737873]">{formation.titre}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer" className="text-[#0F3D3E]">
            <X size={20} />
          </button>
        </div>

        <p className="mt-4 text-2xl font-bold text-[#0F3D3E]">{Number(formation.prix).toFixed(2)} DT</p>

        <div className="mt-4 grid gap-2">
          {methodes.map(([value, label, Icon]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold text-[#0F3D3E] ${
                methode === value ? "border-[#0F3D3E] bg-[#F3EFE6]" : "border-[#E6E1D5]"
              }`}
            >
              <input type="radio" name="methode" value={value} checked={methode === value} onChange={() => { setMethode(value); setError(""); }} />
              <Icon size={18} /> {label}
            </label>
          ))}
        </div>

        {methode === "carte" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <input className={`${inputCls} col-span-2`} placeholder="Nom du titulaire" autoComplete="cc-name" value={carte.titulaire} onChange={change("titulaire")} />
            <input className={`${inputCls} col-span-2`} placeholder="Numéro de carte" inputMode="numeric" autoComplete="cc-number" maxLength={23} value={carte.numero} onChange={change("numero")} />
            <input className={inputCls} placeholder="MM/AA" autoComplete="cc-exp" maxLength={5} value={carte.expiration} onChange={change("expiration")} />
            <input className={inputCls} placeholder="CVC" inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={carte.cvc} onChange={change("cvc")} />
          </div>
        )}

        {methode === "carte" && estEvenement && (
          <p className="mt-4 text-sm text-[#737873]">Votre place est réservée. L'accès sera activé après confirmation du paiement par le médecin organisateur.</p>
        )}

        {methode === "espece" && (
          <p className="mt-4 text-sm text-[#737873]">Payez en espèces auprès de l'organisateur. Votre place est réservée et l'accès sera activé après confirmation du paiement.</p>
        )}

        {methode === "virement" && (
          <p className="mt-4 text-sm text-[#737873]">Effectuez le virement sur le RIB ci-dessous en indiquant la référence qui sera affichée après l'inscription. L'accès sera activé après confirmation.</p>
        )}

        {methode === "virement" && (
          <p className="mt-3 select-all break-all rounded-xl border border-[#E6E1D5] bg-[#FAF8F5] px-4 py-3 text-base font-bold tracking-wider text-[#0F3D3E]">
            {formation.rib}
          </p>
        )}

        {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button type="submit" disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" /> : methode === "carte" && !estEvenement ? "Payer et s'inscrire" : "Confirmer l'inscription"}
        </button>
      </form>
    </div>
  );
}