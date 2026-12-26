import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, X } from "lucide-react";

const LIBELLES = { especes: "Espèces", virement: "Virement" };
const MODES_LABELS = { presentiel: "Présentiel", online: "Online", hybride: "Hybride" };

export default function QrPaiementModal({ evenement, onClose }) {
  const zone = useRef(null);
  const { id, titre, modeEvenement, dateDebut, localisation, prix, modePaiement, rib, attestationNumero } = evenement;
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const res = await fetch(`/api/evenements/${id}/attestation`, { credentials: "include" });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!annule) setNom(data.nomBeneficiaire);
      } catch {
        if (!annule) setErreur("Impossible de récupérer votre nom. Fermez puis rouvrez le billet.");
      }
    })();
    return () => {
      annule = true;
    };
  }, [id]);

  const date = dateDebut
    ? new Date(dateDebut).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })
    : "non renseignée";

  const base = import.meta.env.VITE_PUBLIC_URL || window.location.origin;
  const contenu = `${base}${evenement.billetUrl}`;

  const infos = [
    ["Nom", nom],
    ["Évènement", titre],
    modeEvenement && ["Mode", MODES_LABELS[modeEvenement] ?? modeEvenement],
    ["Date", date],
    ["Lieu", localisation ?? "non renseigné"],
    ["Montant", `${prix} DT (${LIBELLES[modePaiement]})`],
    ["Référence", attestationNumero ?? id],
    modePaiement === "virement" && ["RIB", rib ?? "non renseigné"],
  ].filter(Boolean);

  const telecharger = () => {
    const toile = document.createElement("canvas");
    const ctx = toile.getContext("2d");
    const police = "24px sans-serif";

    const couper = (texte) => {
      ctx.font = police;
      const lignes = [""];
      for (const lettre of String(texte)) {
        const essai = lignes[lignes.length - 1] + lettre;
        if (ctx.measureText(essai).width <= 520) {
          lignes[lignes.length - 1] = essai;
          continue;
        }
        const espace = essai.lastIndexOf(" ");
        if (espace > 0) {
          lignes[lignes.length - 1] = essai.slice(0, espace);
          lignes.push(essai.slice(espace + 1));
        } else {
          lignes.push(lettre);
        }
      }
      return lignes;
    };

    const blocs = infos.map(([label, valeur]) => [label, couper(valeur)]);
    toile.width = 600;
    toile.height = 580 + blocs.reduce((h, [, lignes]) => h + 40 + lignes.length * 30, 0);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.fillStyle = "#0F3D3E";
    ctx.fillRect(0, 0, toile.width, 100);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 34px serif";
    ctx.fillText("Billet d'entrée", 40, 62);

    let y = 145;
    blocs.forEach(([label, lignes]) => {
      ctx.fillStyle = "#737873";
      ctx.font = "18px sans-serif";
      ctx.fillText(label, 40, y);
      ctx.fillStyle = "#181919";
      ctx.font = police;
      lignes.forEach((ligne, i) => ctx.fillText(ligne, 40, y + 30 + i * 30));
      y += 40 + lignes.length * 30;
    });

    ctx.strokeStyle = "#D4AF37";
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(570, y);
    ctx.stroke();
    ctx.drawImage(zone.current.querySelector("canvas"), 130, y + 25, 340, 340);
    ctx.fillStyle = "#0F3D3E";
    ctx.textAlign = "center";
    ctx.fillText("Paiement à confirmer par l'organisateur", 300, y + 400);

    const lien = document.createElement("a");
    lien.href = toile.toDataURL("image/png");
    lien.download = `billet-${attestationNumero ?? id}.png`;
    lien.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D3E]/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Billet"
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-[#E6E1D5] bg-white p-6"
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-serif text-2xl font-semibold text-[#0F3D3E]">Votre billet</h2>
          <button type="button" onClick={onClose} aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        {nom && evenement.billetUrl ? (
          <>
            <div className="overflow-hidden rounded-xl border border-[#E6E1D5]">
              <dl className="space-y-3 p-4">
                {infos.map(([label, valeur]) => (
                  <div key={label}>
                    <dt className="text-xs text-[#737873]">{label}</dt>
                    <dd className="break-words text-sm font-semibold text-[#181919]">{valeur}</dd>
                  </div>
                ))}
              </dl>
              <div ref={zone} className="flex flex-col items-center border-t-2 border-dashed border-[#D4AF37] p-3">
                <QRCodeCanvas value={contenu} size={340} level="M" marginSize={4} style={{ width: 220, height: 220 }} />
                <p className="text-xs font-semibold text-[#0F3D3E]">Paiement à confirmer par l&apos;organisateur</p>
              </div>
            </div>
            <button type="button" onClick={telecharger}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D3E] px-4 py-2.5 text-sm font-semibold text-white">
              <Download className="h-4 w-4" /> Télécharger le billet
            </button>
          </>
        ) : (
          <p className="text-sm text-[#4A4D4A]">{erreur || "Préparation du billet..."}</p>
        )}
      </div>
    </div>
  );
}