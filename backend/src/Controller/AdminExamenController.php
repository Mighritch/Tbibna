<?php

namespace App\Controller;

use App\Document\Examen;
use App\Document\Notification;
use App\Repository\ExamenRepository;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/admin/examens')]
#[IsGranted('ROLE_ADMIN')]
class AdminExamenController extends AbstractController
{
    public function __construct(
        private DocumentManager $dm,
        private ExamenRepository $examenRepository
    ) {}

    /**
     * Liste de tous les examens (pour l'admin)
     */
    #[Route('', name: 'admin_examen_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $examens = $this->examenRepository->findAllOrdered();

        $data = array_map(fn(Examen $e) => [
            'id' => $e->getId(),
            'titre' => $e->getTitre(),
            'specialite' => $e->getSpecialite(),
            'niveau' => $e->getNiveau(),
            'typeExamen' => $e->getTypeExamen(),
            'instructions' => $e->getInstructions(),
            'duree' => $e->getDuree(),
            'pointsTotaux' => $e->getPointsTotaux(),
            'pointsDePassage' => $e->getPointsDePassage(),
            'tentativeMax' => $e->getTentativeMax(),
            'noteMinimaleObtenue' => $e->getNoteMinimaleObtenue(),
            'meilleureNote' => $e->getMeilleureNote(),
            'statut' => $e->getStatut(),
            'medecinId' => $e->getMedecinId(),
            'dateCreation' => $e->getDateCreation()?->format('Y-m-d H:i'),
            'dateModification' => $e->getDateModification()?->format('Y-m-d H:i'),
            'questionsCount' => count($e->getQuestions()),
        ], $examens);

        return $this->json($data);
    }

    /**
     * Voir un examen en détail
     */
    #[Route('/{id}', name: 'admin_examen_show', methods: ['GET'])]
    public function show(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], 404);
        }

        return $this->json([
            'id' => $examen->getId(),
            'titre' => $examen->getTitre(),
            'specialite' => $examen->getSpecialite(),
            'niveau' => $examen->getNiveau(),
            'typeExamen' => $examen->getTypeExamen(),
            'instructions' => $examen->getInstructions(),
            'duree' => $examen->getDuree(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeMax' => $examen->getTentativeMax(),
            'noteMinimaleObtenue' => $examen->getNoteMinimaleObtenue(),
            'meilleureNote' => $examen->getMeilleureNote(),
            'statut' => $examen->getStatut(),
            'medecinId' => $examen->getMedecinId(),
            'questions' => $examen->getQuestions(),
            'dateCreation' => $examen->getDateCreation()?->format('Y-m-d H:i'),
            'dateModification' => $examen->getDateModification()?->format('Y-m-d H:i'),
        ]);
    }

    /**
     * Approuver / publier un examen et notifier le médecin
     */
    #[Route('/{id}/approve', name: 'admin_examen_approve', methods: ['PATCH'])]
    public function approve(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], 404);
        }

        if ($examen->getStatut() === 'publié') {
            return $this->json(['message' => 'Cet examen est déjà publié'], 200);
        }

        $examen->setStatut('publié');
        $examen->setDateModification(new \DateTimeImmutable());

        if ($examen->getMedecinId()) {
            $notification = new Notification();
            $notification->setType('examen_accepte');
            $notification->setTitre('Examen approuvé et publié');
            $notification->setMessage(sprintf(
                'Votre examen « %s » (%s - %s) a été validé par l\'administration et est désormais publié.',
                $examen->getTitre(),
                $examen->getSpecialite() ?? 'Général',
                $examen->getNiveau() ?? ''
            ));
            $notification->setLien('/dashboard/medecin/examens');
            $notification->setDestinataireUserId((string) $examen->getMedecinId());

            $this->dm->persist($notification);
        }

        $this->dm->flush();

        return $this->json([
            'id' => $examen->getId(),
            'statut' => $examen->getStatut(),
            'message' => 'Examen publié avec succès et médecin notifié',
        ]);
    }

    /**
     * Rejeter / archiver un examen et notifier le médecin
     */
    #[Route('/{id}/reject', name: 'admin_examen_reject', methods: ['PATCH'])]
    public function reject(string $id, Request $request): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], 404);
        }

        if ($examen->getStatut() === 'archivé') {
            return $this->json(['message' => 'Cet examen est déjà archivé'], 200);
        }

        $motif = null;
        if ($request->getContent() !== '') {
            try {
                $payload = $request->toArray();
                $motif = isset($payload['motif']) ? trim((string) $payload['motif']) : null;
            } catch (\Throwable) {
                $motif = null;
            }
        }

        $examen->setStatut('archivé');
        $examen->setDateModification(new \DateTimeImmutable());

        if ($examen->getMedecinId()) {
            $message = sprintf(
                'Votre examen « %s » a été refusé / archivé par l\'administration.',
                $examen->getTitre()
            );
            if ($motif) {
                $message .= ' Motif : ' . $motif;
            }

            $notification = new Notification();
            $notification->setType('examen_refuse');
            $notification->setTitre('Examen refusé / archivé');
            $notification->setMessage($message);
            $notification->setLien('/dashboard/medecin/examens');
            $notification->setDestinataireUserId((string) $examen->getMedecinId());

            $this->dm->persist($notification);
        }

        $this->dm->flush();

        return $this->json([
            'id' => $examen->getId(),
            'statut' => $examen->getStatut(),
            'message' => 'Examen rejeté / archivé et médecin notifié',
        ]);
    }
}