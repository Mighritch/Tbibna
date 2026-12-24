<?php

namespace App\Repository;

use App\Document\Certificat;
use App\Document\Evenement;
use App\Document\Formation;
use Doctrine\Bundle\MongoDBBundle\ManagerRegistry;
use Doctrine\Bundle\MongoDBBundle\Repository\ServiceDocumentRepository;

class CertificatRepository extends ServiceDocumentRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Certificat::class);
    }

    public function findOneByFormationAndEmail(Formation $formation, string $email): ?Certificat
    {
        return $this->findOneBy([
            'formation' => $formation->getId(),
            'participantEmail' => $email,
        ]);
    }

    public function findOneByEvenementAndEmail(Evenement $evenement, string $email): ?Certificat
    {
        return $this->findOneBy([
            'evenement' => $evenement->getId(),
            'participantEmail' => $email,
        ]);
    }
}