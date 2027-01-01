<?php

namespace App\Controller;

use App\Document\{Cours, User};
use App\Repository\CoursRepository;
use App\Service\QuizGenerator;
use Doctrine\ODM\MongoDB\DocumentManager;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\{JsonResponse, Request};
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/cours/{id}/quiz')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class QuizController extends AbstractController
{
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

        // Toujours en brouillon : le médecin relit avant de publier.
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

        return $this->json(['score' => $score, 'total' => count($corrections), 'corrections' => $corrections]);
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
            // Les réponses ne sont jamais envoyées à l'étudiant avant la correction.
            $quiz['questions'] = array_map(
                static fn(array $q) => ['question' => $q['question'], 'choix' => $q['choix']],
                $quiz['questions']
            );
        }

        return $this->json(['gestion' => $this->estProprietaire($cours), 'quiz' => $quiz]);
    }
}