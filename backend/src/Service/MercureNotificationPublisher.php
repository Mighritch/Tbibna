<?php

namespace App\Service;

use App\Document\Notification;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;

class MercureNotificationPublisher
{
    public function __construct(private HubInterface $hub) {}

    /**
     * Publie une notification en temps réel via Mercure.
     *
     * @param Notification $notification
     * @param string|null  $targetUserId
     * @param string[]     $targetRoles
     */
    public function publish(Notification $notification, ?string $targetUserId = null, array $targetRoles = []): void
    {
        $topics = [];

        if ($targetUserId !== null && $targetUserId !== '') {
            $topics[] = "https://tbibna.local/notifications/user/{$targetUserId}";
        }

        foreach ($targetRoles as $role) {
            $topics[] = "https://tbibna.local/notifications/role/{$role}";
        }

        if (empty($topics)) {
            return;
        }

        $payload = json_encode([
            'id'        => $notification->getId(),
            'type'      => $notification->getType(),
            'titre'     => $notification->getTitre(),
            'message'   => $notification->getMessage(),
            'lien'      => $notification->getLien(),
            'lu'        => false,
            'createdAt' => $notification->getCreatedAt()?->format('c') ?? (new \DateTimeImmutable())->format('c'),
        ], JSON_THROW_ON_ERROR);

        try {
            $this->hub->publish(new Update($topics, $payload));
        } catch (\Throwable) {
            // Si le hub Mercure est temporairement hors ligne, la notification reste sauvegardée dans MongoDB
        }
    }
}