<?php

namespace App\Repository;

use App\Document\Notification;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;
use Doctrine\ODM\MongoDB\Query\Builder;

/**
 * @extends ServiceDocumentRepository<Notification>
 */
class NotificationRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Notification::class);
    }

    /**
     * Construit le filtre ciblant soit un rôle de l'utilisateur, soit directement son userId,
     * tout en excluant les notifications où excludeUserId correspond à l'utilisateur courant.
     *
     * @param string[] $roles
     */
    private function createTargetQueryBuilder(array $roles, string $userId): Builder
    {
        $qb = $this->createQueryBuilder();

        $orConditions = [
            $qb->expr()->field('destinataireUserId')->equals($userId),
        ];

        if (!empty($roles)) {
            $orConditions[] = $qb->expr()->field('destinataireRole')->in($roles);
        }

        $qb->addOr(...$orConditions);
        $qb->field('excludeUserId')->notEqual($userId);

        return $qb;
    }

    /**
     * @param string[] $roles
     * @return Notification[]
     */
    public function findForUser(array $roles, string $userId, int $limit = 50): array
    {
        return $this->createTargetQueryBuilder($roles, $userId)
            ->sort('createdAt', 'desc')
            ->limit($limit)
            ->getQuery()
            ->execute()
            ->toArray(false);
    }

    /** @param string[] $roles */
    public function countUnreadForUser(array $roles, string $userId): int
    {
        return (int) $this->createTargetQueryBuilder($roles, $userId)
            ->field('readBy')->notEqual($userId)
            ->count()
            ->getQuery()
            ->execute();
    }

    /** @param string[] $roles */
    public function findLatestUnreadForUser(array $roles, string $userId): ?Notification
    {
        return $this->createTargetQueryBuilder($roles, $userId)
            ->field('readBy')->notEqual($userId)
            ->sort('createdAt', 'desc')
            ->limit(1)
            ->getQuery()
            ->getSingleResult();
    }

    /**
     * @param string[] $roles
     * @return Notification[]
     */
    public function findUnreadForUser(array $roles, string $userId): array
    {
        return $this->createTargetQueryBuilder($roles, $userId)
            ->field('readBy')->notEqual($userId)
            ->getQuery()
            ->execute()
            ->toArray(false);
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