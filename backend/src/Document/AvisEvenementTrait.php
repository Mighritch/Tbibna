<?php

namespace App\Document;

use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

/** Avis écrits d'un évènement. À inclure dans App\Document\Evenement. */
trait AvisEvenementTrait
{
    /** Indexés par ID utilisateur */
    #[ODM\Field(type: "hash")]
    private array $avisEvenement = [];

    public function getAvisEvenement(): array
    {
        return $this->avisEvenement ?? [];
    }

    public function getAvisDe(string $userId): ?array
    {
        return $this->getAvisEvenement()[$userId] ?? null;
    }

    /** La modification d'un avis conserve son état de modération. */
    public function publierAvis(string $userId, string $auteurNom, string $commentaire): void
    {
        $this->modifierAvis($userId, [
            'auteurNom' => $auteurNom,
            'commentaire' => $commentaire,
            'date' => (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM),
        ]);
    }

    /** Efface le texte mais garde la modération, pour éviter de la contourner en republiant. */
    public function retirerAvis(string $userId): void
    {
        $this->modifierAvis($userId, ['commentaire' => null]);
    }

    public function masquerAvis(string $userId, bool $masque): void
    {
        $this->modifierAvis($userId, ['masque' => $masque]);
    }

    public function signalerAvis(string $userId, string $motif): void
    {
        $this->modifierAvis($userId, ['signale' => true, 'motifSignalement' => $motif]);
    }

    private function modifierAvis(string $userId, array $changements): void
    {
        $avis = $this->getAvisEvenement();
        $avis[$userId] = array_merge($avis[$userId] ?? [], $changements);
        $this->avisEvenement = $avis;
    }
}