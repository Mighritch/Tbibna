import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, X } from "lucide-react";

const LIBELLES = { especes: "Espèces", virement: "Virement" };

export default function QrPaiementModal({ evenement, onClose }) {
  const zone = useRef(null);
  const { titre, prix, modePaiement, rib, attestationNumero } = evenement;

  const contenu = [
    `Évènement : ${titre}`,
    `Référence : ${attestationNumero ?? evenement.id}`,
    `Montant : ${prix} DT`,
    `Mode de paiement : ${LIBELLES[modePaiement]}`,
    modePaiement === "virement" && `RIB : ${rib ?? "non renseigné"}`,
  ].filter(Boolean).join("\n");

  const telecharger = () => {
    const lien = document.createElement("a");
    lien.href = zone.current.querySelector("canvas").toDataURL("image/png");
    lien.download = `qr-paiement-${attestationNumero ?? evenement.id}.png`;
    lien.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D3E]/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="QR code de paiement"
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-[#E6E1D5] bg-white p-6"
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">QR code de paiement</h2>
          <button type="button" onClick={onClose} aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        <div ref={zone} className="flex justify-center">
          <QRCodeCanvas value={contenu} size={240} level="M" marginSize={4} />
        </div>
        <p className="mt-4 whitespace-pre-line break-words text-sm text-[#4A4D4A]">{contenu}</p>
        <button type="button" onClick={telecharger}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-white">
          <Download className="h-4 w-4" /> Télécharger le QR code
        </button>
      </div>
    </div>
  );
}