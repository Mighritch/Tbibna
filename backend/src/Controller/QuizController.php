<?php

namespace App\Controller;

use App\Document\{Cours, User};
use App\Repository\CoursRepository;
use App\Service\QuizGenerator;
use Doctrine\ODM\MongoDB\DocumentManager;
use Dompdf\{Dompdf, Options};
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\{JsonResponse, Request, Response};
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/cours/{id}/quiz')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class QuizController extends AbstractController
{
    private const SEUIL_CERTIFICAT = 70.0;

    public function __construct(
        private CoursRepository $coursRepository,
        private DocumentManager $dm,
        private QuizGenerator $generator,
        private LoggerInterface $logger,
    ) {}

    #[Route('', name: 'cours_quiz_voir', methods: ['GET'])]
    public function voir(string $id): JsonResponse
    {
        $cours = $this->coursRepository->find($id);
        if (!$cours) return $this->json(['error' => 'Cours introuvable.'], 404);

        $gestion = $this->estProprietaire($cours) || $this->isGranted('ROLE_ADMIN');
        if (!$gestion && !$this->peutRepondre($cours)) {
            return $this->json(['error' => "Aucun quiz disponible pour vous sur ce cours."], 403);
        }

        return $this->reponse($cours, $gestion);
    }

    #[Route('/generer', name: 'cours_quiz_generer', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function generer(string $id, Request $request): JsonResponse
    {
        $cours = $this->coursRepository->find($id);
        if (!$cours) return $this->json(['error' => 'Cours introuvable.'], 404);
        if (!$this->estProprietaire($cours)) return $this->json(['error' => "Seul l'auteur peut générer le quiz."], 403);

        $data = json_decode($request->getContent(), true) ?? [];
        $nombre = max(3, min(10, (int) ($data['nombre'] ?? 5)));
        $texte = trim((string) ($data['texte'] ?? ''));

        try {
            if ($texte === '') {
                $public = $this->getParameter('kernel.project_dir') . '/public';
                $base = realpath($public . '/uploads/cours');
                $chemin = realpath($public . $cours->getContenuCours());
                if (!$base || !$chemin || !str_starts_with($chemin, $base . DIRECTORY_SEPARATOR)) {
                    return $this->json(['error' => 'Fichier du cours introuvable.'], 404);
                }
                $texte = $this->generator->extraireTexte($chemin);
            }
            $questions = $this->generator->generer($cours, $texte, $nombre);
        } catch (\RuntimeException $e) {
            $code = $e->getCode() >= 400 ? $e->getCode() : 500;
            $this->logger->warning('Quiz : ' . $e->getMessage());
            return $this->json(['error' => $code === 500 ? 'Impossible de générer le quiz.' : $e->getMessage()], $code);
        } catch (\Throwable $e) {
            $this->logger->error('Quiz : ' . $e->getMessage());
            return $this->json(['error' => 'Impossible de lire ce fichier. Collez le texte du cours.'], 422);
        }

        $cours->setQuiz(['version' => uniqid(), 'publie' => false, 'questions' => $questions]);
        $this->dm->flush();

        return $this->reponse($cours, true);
    }

    #[Route('/publication', name: 'cours_quiz_publier', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function publier(string $id, Request $request): JsonResponse
    {
        $cours = $this->coursRepository->find($id);
        if (!$cours || !$cours->getQuiz()) return $this->json(['error' => 'Quiz introuvable.'], 404);
        if (!$this->estProprietaire($cours)) return $this->json(['error' => 'Accès refusé.'], 403);

        $quiz = $cours->getQuiz();
        $quiz['publie'] = (bool) (json_decode($request->getContent(), true)['publie'] ?? false);
        $cours->setQuiz($quiz);
        $this->dm->flush();

        return $this->reponse($cours, true);
    }

    #[Route('/corriger', name: 'cours_quiz_corriger', methods: ['POST'])]
    public function corriger(string $id, Request $request): JsonResponse
    {
        $cours = $this->coursRepository->find($id);
        if (!$cours) return $this->json(['error' => 'Cours introuvable.'], 404);
        if (!$this->peutRepondre($cours)) return $this->json(['error' => 'Accès refusé.'], 403);

        $data = json_decode($request->getContent(), true) ?? [];
        $quiz = $cours->getQuiz();
        if (($data['version'] ?? null) !== $quiz['version']) {
            return $this->json(['error' => 'Le quiz a été modifié. Fermez puis rouvrez-le.'], 409);
        }

        $score = 0;
        $corrections = [];
        foreach ($quiz['questions'] as $i => $q) {
            if (($data['reponses'][$i] ?? null) === $q['bonneReponse']) $score++;
            $corrections[] = ['bonneReponse' => $q['bonneReponse'], 'explication' => $q['explication']];
        }

        $total = count($corrections);
        $pourcentage = $total > 0 ? round(($score / $total) * 100, 1) : 0.0;
        $reussi = $pourcentage >= self::SEUIL_CERTIFICAT;
        $user = $this->getUser();
        $certificat = null;

        if ($reussi && $user instanceof User && $user->getId()) {
            $certificat = $cours->enregistrerCertificat($user->getId(), $score, $total, $pourcentage);
            $this->dm->flush();
        } elseif ($user instanceof User && $user->getId()) {
            $certificat = $cours->getCertificatByUser($user->getId());
        }

        return $this->json([
            'score' => $score,
            'total' => $total,
            'pourcentage' => $pourcentage,
            'reussi' => $reussi,
            'seuilCertificat' => self::SEUIL_CERTIFICAT,
            'aCertificat' => $certificat !== null,
            'certificat' => $certificat,
            'corrections' => $corrections,
        ]);
    }

    #[Route('/certificat', name: 'cours_quiz_certificat', methods: ['GET'])]
    public function certificat(string $id): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User || !$user->getId()) {
            return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
        }

        $cours = $this->coursRepository->find($id);
        if (!$cours) {
            return $this->json(['error' => 'Cours introuvable.'], 404);
        }

        $certificat = $cours->getCertificatByUser($user->getId());
        if (!$certificat) {
            return $this->json(['error' => 'Vous devez obtenir au moins 70% au quiz pour télécharger ce certificat.'], 403);
        }

        $nomComplet = trim(($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? '')) ?: 'Participant';
        if (in_array('ROLE_MEDECIN', $user->getRoles(), true) && !str_starts_with(strtolower($nomComplet), 'dr')) {
            $nomComplet = 'Dr. ' . $nomComplet;
        }

        $auteurUser = $cours->getMedecin()?->getUtilisateur();
        $auteurNom = trim(($auteurUser?->getPrenom() ?? '') . ' ' . ($auteurUser?->getNom() ?? ''));
        $auteurLabel = $auteurNom !== '' ? 'Dr. ' . $auteurNom : 'L’équipe pédagogique Tbibna';

        $dateObj = !empty($certificat['dateObtention']) ? new \DateTime($certificat['dateObtention']) : new \DateTime();
        $dateFormatee = $dateObj->format('d/m/Y');

        $html = $this->construireHtmlCertificat(
            $nomComplet,
            $cours->getTitre() ?? 'Cours médical',
            $auteurLabel,
            (int) $certificat['score'],
            (int) $certificat['total'],
            (float) $certificat['pourcentage'],
            $dateFormatee,
            (string) $certificat['code'],
            (string) ($cours->getNiveauCours() ?? ''),
            (int) ($cours->getDuree() ?? 0)
        );

        $options = new Options();
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('isRemoteEnabled', false);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper('A4', 'landscape');
        $dompdf->render();

        $slugTitre = preg_replace('/[^a-zA-Z0-9_-]+/', '-', $cours->getTitre() ?? 'cours');
        $filename = 'certificat-' . trim($slugTitre, '-') . '.pdf';

        return new Response($dompdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control' => 'private, no-store, must-revalidate',
        ]);
    }

    private function construireHtmlCertificat(
        string $beneficiaire,
        string $titreCours,
        string $auteur,
        int $score,
        int $total,
        float $pourcentage,
        string $date,
        string $code,
        string $niveau,
        int $duree
    ): string {
        $eBeneficiaire = htmlspecialchars($beneficiaire, ENT_QUOTES, 'UTF-8');
        $eTitre = htmlspecialchars($titreCours, ENT_QUOTES, 'UTF-8');
        $eAuteur = htmlspecialchars($auteur, ENT_QUOTES, 'UTF-8');
        $eDate = htmlspecialchars($date, ENT_QUOTES, 'UTF-8');
        $eCode = htmlspecialchars($code, ENT_QUOTES, 'UTF-8');
        $eNiveau = htmlspecialchars($niveau, ENT_QUOTES, 'UTF-8');
        $meta = array_filter([
            $eNiveau !== '' ? "Niveau : {$eNiveau}" : null,
            $duree > 0 ? "Durée : {$duree} min" : null,
        ]);
        $metaHtml = !empty($meta) ? implode(' &nbsp;•&nbsp; ', $meta) : '';

        return <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
  @page { margin: 0; }
  body {
    margin: 0;
    padding: 28px;
    background-color: #FBF9F4;
    font-family: 'DejaVu Sans', sans-serif;
    color: #0F3D3E;
  }
  .outer-border {
    border: 8px solid #0F3D3E;
    padding: 10px;
    background-color: #FFFFFF;
  }
  .inner-border {
    border: 2px solid #F4C95D;
    padding: 40px 55px;
    text-align: center;
  }
  .brand {
    font-size: 26px;
    font-weight: bold;
    color: #0F3D3E;
    letter-spacing: 3px;
    margin-bottom: 6px;
  }
  .subtitle {
    font-size: 12px;
    color: #737873;
    text-transform: uppercase;
    letter-spacing: 2px;
    margin-bottom: 24px;
  }
  .title {
    font-size: 32px;
    font-weight: bold;
    color: #0F3D3E;
    margin: 0 0 18px 0;
  }
  .gold-line {
    width: 120px;
    height: 3px;
    background-color: #F4C95D;
    margin: 0 auto 24px auto;
  }
  .text {
    font-size: 14px;
    color: #5C5A54;
    margin: 0 0 12px 0;
  }
  .recipient {
    font-size: 28px;
    font-weight: bold;
    color: #2A6B59;
    margin: 10px 0 18px 0;
  }
  .course {
    font-size: 20px;
    font-weight: bold;
    color: #0F3D3E;
    margin: 10px 0 8px 0;
  }
  .meta {
    font-size: 12px;
    color: #737873;
    margin-bottom: 22px;
  }
  .score-box {
    display: inline-block;
    background-color: #EBF3F0;
    border: 1px solid #2A6B59;
    color: #0F3D3E;
    padding: 10px 24px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: bold;
    margin-bottom: 34px;
  }
  table.footer {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
  }
  table.footer td {
    width: 33.33%;
    vertical-align: bottom;
    font-size: 12px;
    color: #5C5A54;
    padding: 0 10px;
  }
  .sig-line {
    border-top: 1px solid #0F3D3E;
    padding-top: 6px;
    font-weight: bold;
    color: #0F3D3E;
    font-size: 13px;
  }
  .code {
    font-size: 11px;
    color: #737873;
  }
</style>
</head>
<body>
  <div class="outer-border">
    <div class="inner-border">
      <div class="brand">TBIBNA</div>
      <div class="subtitle">Plateforme de formation médicale</div>
      <h1 class="title">Certificat de Réussite</h1>
      <div class="gold-line"></div>
      <p class="text">Ce certificat atteste que</p>
      <div class="recipient">{$eBeneficiaire}</div>
      <p class="text">a complété et validé avec succès l'évaluation du cours</p>
      <div class="course">« {$eTitre} »</div>
      <div class="meta">{$metaHtml}</div>
      <div class="score-box">Score obtenu : {$score} / {$total} ({$pourcentage}%)</div>
      <table class="footer">
        <tr>
          <td style="text-align:left;">
            <div class="sig-line">{$eDate}</div>
            <div>Date d'obtention</div>
          </td>
          <td style="text-align:center;">
            <div class="code">Référence : {$eCode}</div>
          </td>
          <td style="text-align:right;">
            <div class="sig-line">{$eAuteur}</div>
            <div>Formateur</div>
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>
HTML;
    }

    private function estProprietaire(Cours $cours): bool
    {
        $user = $this->getUser();
        return $user instanceof User && $cours->getMedecin()?->getUtilisateur()?->getId() === $user->getId();
    }

    private function peutRepondre(Cours $cours): bool
    {
        $user = $this->getUser();
        return $user instanceof User && $cours->getStatut() === 'approuve'
            && $cours->isInscritParUser($user->getId()) && $cours->isQuizPublie();
    }

    private function reponse(Cours $cours, bool $gestion): JsonResponse
    {
        $quiz = $cours->getQuiz();
        if ($quiz && !$gestion) {
            $quiz['questions'] = array_map(
                static fn(array $q) => ['question' => $q['question'], 'choix' => $q['choix']],
                $quiz['questions']
            );
        }

        $user = $this->getUser();
        $certificat = ($user instanceof User && $user->getId()) ? $cours->getCertificatByUser($user->getId()) : null;

        return $this->json([
            'gestion' => $this->estProprietaire($cours),
            'quiz' => $quiz,
            'aCertificat' => $certificat !== null,
            'certificat' => $certificat,
            'seuilCertificat' => self::SEUIL_CERTIFICAT,
        ]);
    }
}