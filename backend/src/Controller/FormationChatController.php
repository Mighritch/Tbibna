<?php

namespace App\Controller;

use App\Document\Formation;
use App\Document\MessageFormation;
use App\Document\User;
use App\Repository\FormationRepository;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/formations/{id}/messages')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class FormationChatController extends AbstractController
{
    public function __construct(
        private DocumentManager $dm,
        private FormationRepository $repository
    ) {}

    #[Route('', name: 'api_formations_chat_list', methods: ['GET'])]
    public function list(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);
        if (!$formation || !$this->estMembre($formation)) {
            return $this->json(['error' => 'Chat réservé au formateur et aux inscrits confirmés'], 403);
        }

        // Les 200 derniers messages, du plus ancien au plus récent
        $messages = array_reverse(array_values(
            $this->dm->getRepository(MessageFormation::class)->findBy(['formationId' => $id], ['id' => 'desc'], 200)
        ));

        return $this->json($this->serialiser($formation, $messages));
    }

    #[Route('', name: 'api_formations_chat_send', methods: ['POST'])]
    public function send(string $id, Request $request): JsonResponse
    {
        $formation = $this->repository->find($id);
        if (!$formation || !$this->estMembre($formation)) {
            return $this->json(['error' => 'Chat réservé au formateur et aux inscrits confirmés'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $contenu = is_array($data) && is_string($data['contenu'] ?? null) ? trim($data['contenu']) : '';

        if ($contenu === '' || mb_strlen($contenu) > 1000) {
            return $this->json(['error' => 'Le message doit contenir entre 1 et 1000 caractères'], 400);
        }

        $message = new MessageFormation($id, $this->getUser()->getUserIdentifier(), $contenu);
        $this->dm->persist($message);
        $this->dm->flush();

        return $this->json($this->serialiser($formation, [$message])[0], 201);
    }

    private function estMembre(Formation $f): bool
    {
        $email = $this->getUser()->getUserIdentifier();

        return $f->getStatut() === Formation::STATUT_ACCEPTEE
            && ($f->getCreatedBy() === $email
                || ($f->isInscritBy($email) && $f->hasPaiementValide($email)));
    }

    /** Les e-mails ne sont pas envoyés aux participants */
    private function serialiser(Formation $formation, array $messages): array
    {
        $emails = array_values(array_unique(array_map(fn(MessageFormation $m) => $m->getAuteur(), $messages)));
        $noms = [];
        if ($emails) {
            foreach ($this->dm->getRepository(User::class)->findBy(['email' => ['$in' => $emails]]) as $user) {
                $noms[$user->getEmail()] = trim(
                    (method_exists($user, 'getPrenom') ? $user->getPrenom() : '') . ' ' .
                    (method_exists($user, 'getNom') ? $user->getNom() : '')
                );
            }
        }
        $moi = $this->getUser()->getUserIdentifier();

        return array_map(fn(MessageFormation $m) => [
            'id'        => $m->getId(),
            'auteur'    => ($noms[$m->getAuteur()] ?? '') ?: 'Participant',
            'formateur' => $m->getAuteur() === $formation->getCreatedBy(),
            'isMine'    => $m->getAuteur() === $moi,
            'contenu'   => $m->getContenu(),
            'createdAt' => $m->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ], $messages);
    }
}