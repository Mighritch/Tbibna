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
    #[Route('', name: 'app_notification_index', methods: ['GET'])]
    public function index(NotificationRepository $repo): JsonResponse
    {
        $user = $this->currentUser();
        $userId = (string) $user->getId();
        $roles = $user->getRoles();

        $items = $repo->findForUser($roles, $userId, 50);

        return $this->json([
            'notifications' => array_map(
                fn(Notification $n) => $this->serialize($n, $user),
                $items
            ),
            'unread' => $repo->countUnreadForUser($roles, $userId),
        ]);
    }

    #[Route('/unread-count', name: 'app_notification_unread_count', methods: ['GET'])]
    public function unreadCount(NotificationRepository $repo): JsonResponse
    {
        $user = $this->currentUser();
        $userId = (string) $user->getId();
        $roles = $user->getRoles();

        $latest = $repo->findLatestUnreadForUser($roles, $userId);

        return $this->json([
            'count'  => $repo->countUnreadForUser($roles, $userId),
            'latest' => $latest ? $this->serialize($latest, $user) : null,
        ]);
    }

    #[Route('/read-all', name: 'app_notification_read_all', methods: ['PUT'])]
    public function readAll(NotificationRepository $repo, DocumentManager $dm): JsonResponse
    {
        $user = $this->currentUser();
        $userId = (string) $user->getId();
        $roles = $user->getRoles();

        foreach ($repo->findUnreadForUser($roles, $userId) as $n) {
            $n->markReadBy($userId);
        }
        $dm->flush();

        return $this->json(['message' => 'Toutes les notifications sont marquées comme lues.']);
    }

    #[Route('/{id}/read', name: 'app_notification_read', methods: ['PUT'])]
    public function markRead(string $id, NotificationRepository $repo, DocumentManager $dm): JsonResponse
    {
        $user = $this->currentUser();
        $userId = (string) $user->getId();

        $notification = $repo->find($id);
        if (!$notification) {
            return $this->json(['message' => 'Notification introuvable.'], 404);
        }

        if (!$this->canAccess($notification, $user)) {
            return $this->json(['message' => 'Accès refusé.'], 403);
        }

        $notification->markReadBy($userId);
        $dm->flush();

        return $this->json(['message' => 'Notification lue.']);
    }

    private function canAccess(Notification $notification, User $user): bool
    {
        $userId = (string) $user->getId();

        if ($notification->getExcludeUserId() === $userId) {
            return false;
        }

        if ($notification->getDestinataireUserId() === $userId) {
            return true;
        }

        $role = $notification->getDestinataireRole();
        return $role !== null && in_array($role, $user->getRoles(), true);
    }

    private function currentUser(): User
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            throw $this->createAccessDeniedException('Utilisateur non authentifié.');
        }
        return $user;
    }

    private function serialize(Notification $n, User $user): array
    {
        $userId = (string) $user->getId();
        $lien = $n->getLien();
        $roles = $user->getRoles();

        if ($n->getType() === 'nouveau_cours_publie') {
            if (in_array('ROLE_MEDECIN', $roles, true)) {
                $lien = '/dashboard/medecin/cours';
            } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
                $lien = '/dashboard/etudiant/cours';
            }
        } elseif ($n->getType() === 'nouvel_examen_publie') {
            if (in_array('ROLE_MEDECIN', $roles, true)) {
                $lien = '/dashboard/medecin/examens';
            } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
                $lien = '/dashboard/etudiant/examens';
            }
        } elseif ($n->getType() === 'nouvel_examen' && in_array('ROLE_ADMIN', $roles, true)) {
            $lien = '/dashboard/admin/examens';
        } elseif (in_array($n->getType(), ['examen_accepte', 'examen_refuse', 'examen_soumis'], true) && in_array('ROLE_MEDECIN', $roles, true)) {
            $lien = '/dashboard/medecin/examens';
        } elseif ($n->getType() === 'examen_note') {
            if (in_array('ROLE_MEDECIN', $roles, true)) {
                $lien = '/dashboard/medecin/examens';
            } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
                $lien = '/dashboard/etudiant/examens';
            }
        } elseif (in_array($n->getType(), ['nouvelle_formation', 'nouvelle_formation_admin', 'formation_soumise'], true) && in_array('ROLE_ADMIN', $roles, true)) {
            $lien = '/dashboard/admin/formations';
        } elseif (in_array($n->getType(), ['formation_acceptee', 'formation_refusee'], true) && in_array('ROLE_MEDECIN', $roles, true)) {
            $lien = '/dashboard/medecin/formations';
        } elseif ($n->getType() === 'nouvel_evenement' && in_array('ROLE_ADMIN', $roles, true)) {
            $lien = '/dashboard/admin/evenements';
        } elseif (in_array($n->getType(), ['evenement_accepte', 'evenement_refuse'], true) && in_array('ROLE_MEDECIN', $roles, true)) {
            $lien = '/dashboard/medecin/evenements';
        } elseif ($n->getType() === 'nouvel_evenement_publie') {
            if (in_array('ROLE_MEDECIN', $roles, true)) {
                $lien = '/dashboard/medecin/evenements';
            } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
                $lien = '/dashboard/etudiant/evenements';
            }
        }

        return [
            'id'        => $n->getId(),
            'type'      => $n->getType(),
            'titre'     => $n->getTitre(),
            'message'   => $n->getMessage(),
            'lien'      => $lien,
            'lu'        => $n->isReadBy($userId),
            'createdAt' => $n->getCreatedAt()?->format('c'),
        ];
    }
}