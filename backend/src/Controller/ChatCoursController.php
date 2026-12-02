<?php

namespace App\Controller;

use App\Document\MessageCours;
use App\Document\Notification;
use App\Document\User;
use App\Repository\CoursRepository;
use App\Repository\MessageCoursRepository;
use App\Service\MercureNotificationPublisher;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Chat privé entre le médecin auteur d'un cours et les utilisateurs inscrits (étudiants ou médecins).
 */
#[Route('/api/cours/{id}/chat')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class ChatCoursController extends AbstractController
{
    private const MAX_LENGTH = 2000;

    public function __construct(
        private DocumentManager $dm,
        private CoursRepository $coursRepository,
        private MessageCoursRepository $messageRepository,
        private MercureNotificationPublisher $mercurePublisher,
    ) {}

    /**
     * (Auteur) Liste des conversations du cours : inscrits avec dernier message et nombre de non lus.
     */
    #[Route('/conversations', name: 'cours_chat_conversations', methods: ['GET'])]
    public function conversations(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            $auteurId = $cours->getMedecin()?->getUtilisateur()?->getId();
            if (!$user || $auteurId === null || (string) $auteurId !== (string) $user->getId()) {
                return $this->json(['error' => 'Accès réservé à l\'auteur du cours.'], 403);
            }

            $groupes = [];
            foreach ($this->messageRepository->findByCours($id) as $m) {
                $pid = $m->getParticipantId();
                if (!isset($groupes[$pid])) {
                    $groupes[$pid] = [
                        'participantId' => $pid,
                        'participantNom' => $m->getParticipantNom(),
                        'participantRole' => $m->getParticipantRole(),
                        'dernierMessage' => mb_strimwidth((string) $m->getContenu(), 0, 80, '…'),
                        'dateDernierMessage' => $m->getDateEnvoi()?->format(DATE_ATOM),
                        'nonLus' => 0,
                        'estInscrit' => $cours->isInscritParUser($pid),
                    ];
                }
                if (!$m->isDeAuteur() && !$m->isLu()) {
                    $groupes[$pid]['nonLus']++;
                }
            }

            // Inscrits qui n'ont pas encore écrit : l'auteur peut engager la discussion
            $sansMessage = [];
            foreach ($cours->getInscritsUserIds() as $inscritId) {
                if (isset($groupes[$inscritId])) {
                    continue;
                }
                $u = $this->dm->getRepository(User::class)->find($inscritId);
                if (!$u) {
                    continue;
                }
                $sansMessage[] = [
                    'participantId' => (string) $inscritId,
                    'participantNom' => $this->nomComplet($u),
                    'participantRole' => $this->roleDe($u),
                    'dernierMessage' => null,
                    'dateDernierMessage' => null,
                    'nonLus' => 0,
                    'estInscrit' => true,
                ];
            }
            usort($sansMessage, static fn(array $a, array $b) => strcasecmp($a['participantNom'], $b['participantNom']));

            return $this->json(['conversations' => array_merge(array_values($groupes), $sansMessage)]);
        } catch (\Throwable $e) {
            return $this->json(['error' => 'Erreur serveur', 'message' => $e->getMessage()], 500);
        }
    }

    /**
     * Messages d'une conversation.
     * - Participant : sa propre conversation avec l'auteur.
     * - Auteur : ?participantId=... obligatoire.
     */
    #[Route('/messages', name: 'cours_chat_messages', methods: ['GET'])]
    public function messages(string $id, Request $request): JsonResponse
    {
        try {
            $ctx = $this->contexte($id, $request->query->get('participantId'));
            if ($ctx instanceof JsonResponse) {
                return $ctx;
            }
            [$cours, $user, $estAuteur, $participantId] = $ctx;

            $messages = $this->messageRepository->findConversation($id, $participantId);

            // Le lecteur marque comme lus les messages de l'autre partie
            $this->messageRepository->marquerLus($id, $participantId, !$estAuteur);

            $participant = $this->dm->getRepository(User::class)->find($participantId);

            return $this->json([
                'messages' => array_map(fn(MessageCours $m) => $this->serializeMessage($m, $estAuteur), $messages),
                'participant' => [
                    'id' => $participantId,
                    'nom' => $participant ? $this->nomComplet($participant) : ($messages[0] ?? null)?->getParticipantNom() ?? 'Utilisateur',
                    'role' => $participant ? $this->roleDe($participant) : null,
                ],
                'auteur' => ['nom' => $this->nomComplet($cours->getMedecin()?->getUtilisateur())],
            ]);
        } catch (\Throwable $e) {
            return $this->json(['error' => 'Erreur serveur', 'message' => $e->getMessage()], 500);
        }
    }

    #[Route('/messages', name: 'cours_chat_envoyer', methods: ['POST'])]
    public function envoyer(string $id, Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent(), true);
            if (!is_array($data)) {
                return $this->json(['error' => 'Données invalides.'], 400);
            }

            $ctx = $this->contexte($id, $data['participantId'] ?? null);
            if ($ctx instanceof JsonResponse) {
                return $ctx;
            }
            [$cours, $user, $estAuteur, $participantId, $auteurId] = $ctx;

            $contenu = trim((string) ($data['contenu'] ?? ''));
            if ($contenu === '') {
                return $this->json(['error' => 'Le message ne peut pas être vide.'], 400);
            }
            if (mb_strlen($contenu) > self::MAX_LENGTH) {
                return $this->json(['error' => 'Le message ne doit pas dépasser ' . self::MAX_LENGTH . ' caractères.'], 400);
            }

            $participant = $estAuteur ? $this->dm->getRepository(User::class)->find($participantId) : $user;

            $message = (new MessageCours())
                ->setCoursId($id)
                ->setParticipantId($participantId)
                ->setParticipantNom($this->nomComplet($participant))
                ->setParticipantRole($participant ? $this->roleDe($participant) : 'etudiant')
                ->setExpediteurId((string) $user->getId())
                ->setExpediteurNom($this->nomComplet($user))
                ->setDeAuteur($estAuteur)
                ->setContenu($contenu);

            // Une notification seulement s'il n'y a pas déjà un message non lu du même expéditeur (anti-spam)
            $dejaNonLu = $this->messageRepository->countNonLus($id, $participantId, $estAuteur) > 0;

            $this->dm->persist($message);

            $notif = null;
            if (!$dejaNonLu) {
                $notif = $this->buildNotification($cours->getTitre() ?? '', $message, $estAuteur, $auteurId, $participantId, $participant);
                $this->dm->persist($notif);
            }

            $this->dm->flush();

            if ($notif && $notif->getDestinataireUserId()) {
                try {
                    $this->mercurePublisher->publish($notif, $notif->getDestinataireUserId());
                } catch (\Throwable) {
                    // La notification temps réel ne doit jamais bloquer l'envoi du message
                }
            }

            return $this->json(['message' => $this->serializeMessage($message, $estAuteur)], 201);
        } catch (\Throwable $e) {
            return $this->json(['error' => 'Erreur serveur', 'message' => $e->getMessage()], 500);
        }
    }

    /**
     * Vérifie les droits et détermine la conversation visée.
     *
     * @return array{0: \App\Document\Cours, 1: User, 2: bool, 3: string, 4: string}|JsonResponse
     */
    private function contexte(string $id, mixed $participantIdParam): array|JsonResponse
    {
        /** @var User|null $user */
        $user = $this->getUser();
        if (!$user || !$user->getId()) {
            return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
        }

        $cours = $this->coursRepository->find($id);
        if (!$cours) {
            return $this->json(['error' => 'Cours introuvable.'], 404);
        }
        if ($cours->getStatut() !== 'approuve') {
            return $this->json(['error' => 'Ce cours n\'est pas encore disponible.'], 403);
        }

        $userId = (string) $user->getId();
        $auteurId = (string) ($cours->getMedecin()?->getUtilisateur()?->getId() ?? '');
        $estAuteur = $auteurId !== '' && $auteurId === $userId;

        if ($estAuteur) {
            $participantId = trim((string) $participantIdParam);
            if ($participantId === '') {
                return $this->json(['error' => 'Sélectionnez une conversation.'], 400);
            }
            $conversationExiste = $this->messageRepository->countConversation($id, $participantId) > 0;
            if (!$cours->isInscritParUser($participantId) && !$conversationExiste) {
                return $this->json(['error' => 'Cet utilisateur n\'est pas inscrit à votre cours.'], 404);
            }
        } else {
            if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
                return $this->json(['error' => 'Accès refusé.'], 403);
            }
            if (!$cours->isInscritParUser($userId)) {
                return $this->json(['error' => 'Inscrivez-vous à ce cours pour discuter avec le médecin.'], 403);
            }
            $participantId = $userId;
        }

        return [$cours, $user, $estAuteur, $participantId, $auteurId];
    }

    private function serializeMessage(MessageCours $m, bool $lecteurEstAuteur): array
    {
        return [
            'id' => $m->getId(),
            'contenu' => $m->getContenu(),
            'deAuteur' => $m->isDeAuteur(),
            'estMoi' => $m->isDeAuteur() === $lecteurEstAuteur,
            'expediteurNom' => $m->getExpediteurNom(),
            'dateEnvoi' => $m->getDateEnvoi()?->format(DATE_ATOM),
            'lu' => $m->isLu(),
        ];
    }

    private function nomComplet(?object $u): string
    {
        if (!$u) {
            return 'Utilisateur';
        }
        $nom = trim(($u->getPrenom() ?? '') . ' ' . ($u->getNom() ?? ''));
        return $nom !== '' ? $nom : 'Utilisateur';
    }

    private function roleDe(object $u): string
    {
        return in_array('ROLE_MEDECIN', $u->getRoles(), true) ? 'medecin' : 'etudiant';
    }

    private function buildNotification(
        string $titreCours,
        MessageCours $message,
        bool $deAuteur,
        string $auteurId,
        string $participantId,
        ?object $participant
    ): Notification {
        $notif = new Notification();
        $apercu = mb_strimwidth((string) $message->getContenu(), 0, 100, '…');

        if ($deAuteur) {
            $role = $participant ? $this->roleDe($participant) : 'etudiant';
            $notif
                ->setDestinataireUserId($participantId)
                ->setLien($role === 'medecin' ? '/dashboard/medecin/cours' : '/dashboard/etudiant/cours')
                ->setTitre('Nouveau message du médecin')
                ->setMessage(sprintf('Cours « %s » — %s : %s', $titreCours, $message->getExpediteurNom(), $apercu));
        } else {
            $notif
                ->setDestinataireUserId($auteurId)
                ->setLien('/dashboard/medecin/cours')
                ->setTitre('Nouveau message sur votre cours')
                ->setMessage(sprintf('Cours « %s » — %s : %s', $titreCours, $message->getExpediteurNom(), $apercu));
        }

        return $notif->setType('message_cours');
    }
}