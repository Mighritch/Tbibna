<?php

namespace App\Service;

use App\Document\Activite;
use App\Document\Certificat;
use App\Document\SoumissionActivite;
use App\Repository\CertificatRepository;
use Dompdf\Dompdf;
use Dompdf\Options;
use Doctrine\ODM\MongoDB\DocumentManager;
use Doctrine\ODM\MongoDB\DocumentNotFoundException;

class CertificatService
{
    public const NOTE_MINIMALE = 10.0;

    public function __construct(
        private DocumentManager $dm,
        private CertificatRepository $certificatRepository,
    ) {}

    /**
     * Génère (une seule fois) le certificat d'une soumission si la note est >= 10/20.
     * Idempotent : si le certificat existe déjà, il est simplement retourné.
     */
    public function genererSiEligible(SoumissionActivite $soumission): ?Certificat
    {
        $note = $soumission->getNote();

        if ($note === null || $note < self::NOTE_MINIMALE) {
            return null;
        }

        $existant = $this->certificatRepository->findOneBy(['soumission' => $soumission]);
        if ($existant) {
            return $existant;
        }

        $activite = $soumission->getActivite();
        $etudiant = $soumission->getEtudiant();

        if (!$activite || !$etudiant) {
            return null;
        }

        $certificat = new Certificat();
        $certificat
            ->setSoumission($soumission)
            ->setActivite($activite)
            ->setEtudiant($etudiant)
            ->setNote($note)
            ->setTitreActivite($activite->getTitre() ?? 'Activité')
            ->setCategorie($this->libelleCategorie($activite->getCategorie()))
            ->setDureeMinutes($activite->getDuree())
            ->setNomBeneficiaire($this->nomUtilisateur($etudiant, 'Étudiant'))
            ->setNomMedecin($this->nomMedecinActivite($activite));

        $this->dm->persist($certificat);
        $this->dm->flush();

        return $certificat;
    }

    /**
     * Retourne le contenu binaire du PDF (A4 paysage).
     */
    public function genererPdf(Certificat $certificat): string
    {
        $options = new Options();
        $options->set('defaultFont', 'DejaVu Serif');
        $options->set('isRemoteEnabled', false);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($this->construireHtmlPdf($certificat), 'UTF-8');
        $dompdf->setPaper('A4', 'landscape');
        $dompdf->render();

        return $dompdf->output();
    }

    private function construireHtmlPdf(Certificat $c): string
    {
        $e = static fn (?string $v): string => htmlspecialchars($v ?? '', ENT_QUOTES, 'UTF-8');

        $nom      = $e($c->getNomBeneficiaire());
        $titre    = $e($c->getTitreActivite());
        $numero   = $e($c->getNumero());
        $note     = $this->formatNote($c->getNote());
        $date     = $this->dateFr($c->getDelivreLe());
        $categorie = $c->getCategorie() ? '<div class="meta">Catégorie : ' . $e($c->getCategorie()) . '</div>' : '';
        $duree    = $c->getDureeMinutes() ? '<div class="meta">Durée : ' . (int) $c->getDureeMinutes() . ' min</div>' : '';
        $medecin  = $c->getNomMedecin()
            ? '<div class="signature-nom">' . $e($c->getNomMedecin()) . '</div><div class="signature-role">Responsable de l\'activité</div>'
            : '<div class="signature-role">Responsable de l\'activité</div>';

        return <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
  @page { margin: 0; }
  body { margin: 0; padding: 0; font-family: 'DejaVu Serif', serif; color: #0F3D3E; }
  .page { margin: 18px; border: 6px double #0F3D3E; padding: 26px 40px; height: 490px; text-align: center; background: #FBF9F4; }
  .brand { color: #B8860B; font-size: 20px; letter-spacing: 6px; font-weight: bold; margin: 0; }
  .titre-cert { font-size: 38px; margin: 14px 0 4px; letter-spacing: 3px; text-transform: uppercase; }
  .sous-titre { font-size: 13px; color: #5C5A54; margin-bottom: 20px; }
  .decerne { font-size: 13px; color: #5C5A54; margin: 0; }
  .nom { font-size: 32px; font-weight: bold; margin: 8px 0 12px; color: #0F3D3E; border-bottom: 1px solid #B8860B; display: inline-block; padding: 0 30px 4px; }
  .texte { font-size: 14px; color: #3C3A34; margin: 6px 0; }
  .activite { font-size: 22px; font-weight: bold; margin: 8px 0; }
  .meta { font-size: 12px; color: #5C5A54; }
  .note { font-size: 16px; margin-top: 12px; font-weight: bold; }
  table.pied { width: 100%; margin-top: 26px; border-collapse: collapse; }
  table.pied td { width: 33%; vertical-align: bottom; font-size: 11px; color: #5C5A54; }
  .signature-nom { font-size: 13px; font-weight: bold; color: #0F3D3E; border-top: 1px solid #0F3D3E; padding-top: 4px; margin: 0 20px; }
  .signature-role { font-size: 10px; color: #5C5A54; }
</style>
</head>
<body>
  <div class="page">
    <p class="brand">TBIBNA</p>
    <div class="titre-cert">Certificat de réussite</div>
    <div class="sous-titre">Plateforme d'activités médicales</div>

    <p class="decerne">Ce certificat est décerné à</p>
    <div class="nom">{$nom}</div>

    <p class="texte">pour avoir réalisé avec succès l'activité</p>
    <div class="activite">« {$titre} »</div>
    {$categorie}
    {$duree}
    <div class="note">Note obtenue : {$note} / 20</div>

    <table class="pied">
      <tr>
        <td>Délivré le {$date}</td>
        <td>{$medecin}</td>
        <td>N° {$numero}</td>
      </tr>
    </table>
  </div>
</body>
</html>
HTML;
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private function nomUtilisateur(object $profil, string $defaut): string
    {
        try {
            $utilisateur = method_exists($profil, 'getUtilisateur') ? $profil->getUtilisateur() : null;

            if ($utilisateur) {
                $prenom = method_exists($utilisateur, 'getPrenom') ? ($utilisateur->getPrenom() ?? '') : '';
                $nom    = method_exists($utilisateur, 'getNom') ? ($utilisateur->getNom() ?? '') : '';

                return trim($prenom . ' ' . $nom) ?: $defaut;
            }
        } catch (DocumentNotFoundException) {
            // compte supprimé
        }

        return $defaut;
    }

    private function nomMedecinActivite(Activite $activite): ?string
    {
        try {
            $medecin = $activite->getMedecin();
            if (!$medecin) {
                return null;
            }

            $nom = $this->nomUtilisateur($medecin, '');

            return $nom !== '' ? 'Dr. ' . $nom : null;
        } catch (DocumentNotFoundException) {
            return null;
        }
    }

    private function libelleCategorie(?string $code): ?string
    {
        if (!$code) {
            return null;
        }

        $libelle = array_search($code, Activite::CATEGORIES, true);

        return $libelle !== false ? (string) $libelle : $code;
    }

    private function formatNote(float $note): string
    {
        return rtrim(rtrim(number_format($note, 2, ',', ''), '0'), ',');
    }

    private function dateFr(\DateTimeInterface $date): string
    {
        $mois = [1 => 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

        return $date->format('j') . ' ' . $mois[(int) $date->format('n')] . ' ' . $date->format('Y');
    }
}