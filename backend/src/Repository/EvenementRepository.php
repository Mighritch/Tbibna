<?php

namespace App\Repository;

use App\Document\Evenement;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;

class EvenementRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Evenement::class);
    }

    public function findPublies(?array $publics = null): array
    {
        $criteria = ['statut' => Evenement::STATUT_ACCEPTE];

        if ($publics !== null) {
            $criteria['publicCible'] = ['$in' => $publics];
        }

        return $this->findBy($criteria, ['dateDebut' => 'ASC']);
    }

    public function findFavorisByUser(string $userId, ?array $publics = null): array
    {
        $criteria = [
            'statut' => Evenement::STATUT_ACCEPTE,
            'favorisUserIds' => $userId,
        ];

        if ($publics !== null) {
            $criteria['publicCible'] = ['$in' => $publics];
        }

        return $this->findBy($criteria, ['dateDebut' => 'ASC']);
    }

    public function findInscritsByUser(string $userId): array
    {
        return $this->findBy(
            [
                'statut' => Evenement::STATUT_ACCEPTE,
                'inscritsUserIds' => $userId,
            ],
            ['dateDebut' => 'ASC']
        );
    }

    public function findByAuteur(string $auteurId): array
    {
        return $this->findBy(['auteurId' => $auteurId], ['dateDebut' => 'DESC']);
    }

    public function findForMedecin(string $auteurId): array
    {
        $qb = $this->createQueryBuilder();
        $qb->addOr($qb->expr()->field('auteurId')->equals($auteurId));
        $qb->addOr(
            $qb->expr()
                ->field('statut')->equals(Evenement::STATUT_ACCEPTE)
                ->field('auteurId')->notEqual($auteurId)
                ->field('publicCible')->in([Evenement::PUBLIC_MEDECINS, Evenement::PUBLIC_LES_DEUX])
        );
        $qb->sort('dateDebut', 'DESC');

        return $qb->getQuery()->execute()->toArray();
    }

    public function findForAdmin(?string $statut = null): array
    {
        $criteria = $statut ? ['statut' => $statut] : [];

        return $this->findBy($criteria, ['dateDebut' => 'DESC']);
    }
}