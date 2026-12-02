<?php

namespace App\Repository;

use App\Document\MessageCours;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;

class MessageCoursRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, MessageCours::class);
    }

    /**
     * Derniers messages d'une conversation, du plus ancien au plus récent.
     *
     * @return MessageCours[]
     */
    public function findConversation(string $coursId, string $participantId, int $limit = 200): array
    {
        $it = $this->createQueryBuilder()
            ->field('coursId')->equals($coursId)
            ->field('participantId')->equals($participantId)
            ->sort('dateEnvoi', 'desc')
            ->limit($limit)
            ->getQuery()
            ->execute();

        return array_reverse(iterator_to_array($it, false));
    }

    /**
     * Tous les messages d'un cours (du plus récent au plus ancien), pour la liste des conversations.
     *
     * @return MessageCours[]
     */
    public function findByCours(string $coursId, int $limit = 2000): array
    {
        $it = $this->createQueryBuilder()
            ->field('coursId')->equals($coursId)
            ->sort('dateEnvoi', 'desc')
            ->limit($limit)
            ->getQuery()
            ->execute();

        return iterator_to_array($it, false);
    }

    public function countConversation(string $coursId, string $participantId): int
    {
        return (int) $this->createQueryBuilder()
            ->field('coursId')->equals($coursId)
            ->field('participantId')->equals($participantId)
            ->count()
            ->getQuery()
            ->execute();
    }

    /**
     * Messages non lus envoyés par l'auteur ($deAuteur = true) ou par le participant ($deAuteur = false).
     */
    public function countNonLus(string $coursId, string $participantId, bool $deAuteur): int
    {
        return (int) $this->createQueryBuilder()
            ->field('coursId')->equals($coursId)
            ->field('participantId')->equals($participantId)
            ->field('deAuteur')->equals($deAuteur)
            ->field('lu')->equals(false)
            ->count()
            ->getQuery()
            ->execute();
    }

    /**
     * Marque comme lus les messages reçus par le lecteur.
     * $deAuteur = true  → le participant lit les messages de l'auteur
     * $deAuteur = false → l'auteur lit les messages du participant
     */
    public function marquerLus(string $coursId, string $participantId, bool $deAuteur): void
    {
        $this->createQueryBuilder()
            ->updateMany()
            ->field('lu')->set(true)
            ->field('coursId')->equals($coursId)
            ->field('participantId')->equals($participantId)
            ->field('deAuteur')->equals($deAuteur)
            ->field('lu')->equals(false)
            ->getQuery()
            ->execute();
    }
}