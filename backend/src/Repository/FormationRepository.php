<?php

namespace App\Repository;

use App\Document\Formation;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;

class FormationRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Formation::class);
    }

    public function findAcceptees(): array
    {
        return $this->findBy(
            ['statut' => Formation::STATUT_ACCEPTEE],
            ['id' => 'desc']
        );
    }

    public function findByCreator(string $identifier): array
    {
        return $this->findBy(['createdBy' => $identifier], ['id' => 'desc']);
    }

    public function findForMedecin(string $identifier): array
    {
        $qb = $this->createQueryBuilder();
        $qb->addOr($qb->expr()->field('createdBy')->equals($identifier));
        $qb->addOr(
            $qb->expr()
                ->field('statut')->equals(Formation::STATUT_ACCEPTEE)
                ->field('createdBy')->notEqual($identifier)
        );
        $qb->sort('id', 'desc');

        return $qb->getQuery()->execute()->toArray();
    }

    public function findFavorisByUser(string $identifier): array
    {
        return $this->findBy(
            [
                'statut' => Formation::STATUT_ACCEPTEE,
                'favorisBy' => $identifier,
            ],
            ['id' => 'desc']
        );
    }

    public function findInscriptionsByUser(string $identifier): array
    {
        return $this->findBy(
            [
                'statut' => Formation::STATUT_ACCEPTEE,
                'inscritsBy' => $identifier,
            ],
            ['id' => 'desc']
        );
    }

    public function findForAdmin(?string $statut = null): array
    {
        $criteria = $statut ? ['statut' => $statut] : [];

        return $this->findBy($criteria, ['id' => 'desc']);
    }
}