<?php

namespace App\Controller;

use App\Document\Notification;
use App\Document\User;
use App\Repository\NotificationRepository;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/notifications')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class NotificationController extends AbstractController
{
    /**
     * Pour l'instant seuls les administrateurs reçoivent des notifications.
     * Les autres rôles obtiennent une liste vide (la cloche reste simplement sans badge).
     */
    #[Route('', name: 'app_notification_index', methods: ['GET'])]
    public function index(NotificationRepository $repo): JsonResponse
    {
        if (!$this->isGranted('ROLE_ADMIN')) {
            return $this->json(['notifications' => [], 'unread' => 0]);
        }

        $userId = $this->currentUserId();
        $items = $repo->findByRole('ROLE_ADMIN', 50);

        return $this->json([
            'notifications' => array_map(
                fn(Notification $n) => $this->serialize($n, $userId),
                $items
            ),
            'unread' => $repo->countUnread('ROLE_ADMIN', $userId),
        ]);
    }

    /** Appelé toutes les ~5 s par la Navbar */
    #[Route('/unread-count', name: 'app_notification_unread_count', methods: ['GET'])]
    public function unreadCount(NotificationRepository $repo): JsonResponse
    {
        if (!$this->isGranted('ROLE_ADMIN')) {
            return $this->json(['count' => 0, 'latest' => null]);
        }

        $userId = $this->currentUserId();
        $latest = $repo->findLatestUnread('ROLE_ADMIN', $userId);

        return $this->json([
            'count'  => $repo->countUnread('ROLE_ADMIN', $userId),
            'latest' => $latest ? $this->serialize($latest, $userId) : null,
        ]);
    }

    #[Route('/read-all', name: 'app_notification_read_all', methods: ['PUT'])]
    public function readAll(NotificationRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$this->isGranted('ROLE_ADMIN')) {
            return $this->json(['message' => 'Accès refusé.'], 403);
        }

        $userId = $this->currentUserId();
        foreach ($repo->findUnread('ROLE_ADMIN', $userId) as $n) {
            $n->markReadBy($userId);
        }
        $dm->flush();

        return $this->json(['message' => 'Toutes les notifications sont marquées comme lues.']);
    }

    #[Route('/{id}/read', name: 'app_notification_read', methods: ['PUT'])]
    public function markRead(string $id, NotificationRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$this->isGranted('ROLE_ADMIN')) {
            return $this->json(['message' => 'Accès refusé.'], 403);
        }

        $notification = $repo->find($id);
        if (!$notification) {
            return $this->json(['message' => 'Notification introuvable.'], 404);
        }

        $notification->markReadBy($this->currentUserId());
        $dm->flush();

        return $this->json(['message' => 'Notification lue.']);
    }

    private function currentUserId(): string
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            throw $this->createAccessDeniedException('Utilisateur non authentifié.');
        }
        return (string) $user->getId();
    }

    private function serialize(Notification $n, string $userId): array
    {
        return [
            'id'        => $n->getId(),
            'type'      => $n->getType(),
            'titre'     => $n->getTitre(),
            'message'   => $n->getMessage(),
            'lien'      => $n->getLien(),
            'lu'        => $n->isReadBy($userId),
            'createdAt' => $n->getCreatedAt()?->format('c'),
        ];
    }
}