<?php

namespace App\Repository;

use App\Document\Notification;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;

/**
 * @extends ServiceDocumentRepository<Notification>
 */
class NotificationRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Notification::class);
    }

    /** @return Notification[] */
    public function findByRole(string $role, int $limit = 50): array
    {
        return $this->createQueryBuilder()
            ->field('destinataireRole')->equals($role)
            ->sort('createdAt', 'desc')
            ->limit($limit)
            ->getQuery()
            ->execute()
            ->toArray(false);
    }

    public function countUnread(string $role, string $userId): int
    {
        return (int) $this->createQueryBuilder()
            ->field('destinataireRole')->equals($role)
            ->field('readBy')->notEqual($userId)
            ->count()
            ->getQuery()
            ->execute();
    }

    public function findLatestUnread(string $role, string $userId): ?Notification
    {
        return $this->createQueryBuilder()
            ->field('destinataireRole')->equals($role)
            ->field('readBy')->notEqual($userId)
            ->sort('createdAt', 'desc')
            ->limit(1)
            ->getQuery()
            ->getSingleResult();
    }

    /** @return Notification[] */
    public function findUnread(string $role, string $userId): array
    {
        return $this->createQueryBuilder()
            ->field('destinataireRole')->equals($role)
            ->field('readBy')->notEqual($userId)
            ->getQuery()
            ->execute()
            ->toArray(false);
    }
}