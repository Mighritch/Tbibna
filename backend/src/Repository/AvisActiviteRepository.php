<?php

namespace App\Repository;

use App\Document\AvisActivite;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;

class AvisActiviteRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, AvisActivite::class);
    }

    /** @return AvisActivite[] */
    public function findByActivite(string $activiteId): array
    {
        return $this->findBy(['activiteId' => $activiteId], ['createdAt' => 'DESC']);
    }

    public function findOneByActiviteEtAuteur(string $activiteId, string $auteurId): ?AvisActivite
    {
        return $this->findOneBy(['activiteId' => $activiteId, 'auteurId' => $auteurId]);
    }

    public function supprimerParActivite(string $activiteId): void
    {
        $this->createQueryBuilder()
            ->remove()
            ->field('activiteId')->equals($activiteId)
            ->getQuery()
            ->execute();
    }
}