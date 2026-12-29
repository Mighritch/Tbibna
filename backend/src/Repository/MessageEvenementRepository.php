<?php

namespace App\Repository;

use App\Document\MessageEvenement;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;

class MessageEvenementRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, MessageEvenement::class);
    }

    /** Les derniers messages, du plus ancien au plus récent. */
    public function findDerniers(string $evenementId, int $limite = 100): array
    {
        return array_reverse(array_values(
            $this->findBy(['evenementId' => $evenementId], ['creeLe' => 'DESC'], $limite)
        ));
    }
}