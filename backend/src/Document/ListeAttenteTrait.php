<?php

namespace App\Document;

use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

/** Liste d'attente d'un évènement. À inclure dans App\Document\Evenement. */
trait ListeAttenteTrait
{
    /** IDs des utilisateurs en attente d'une place, dans l'ordre d'arrivée */
    #[ODM\Field(type: "collection")]
    private array $listeAttenteUserIds = [];

    public function getListeAttenteUserIds(): array
    {
        return $this->listeAttenteUserIds ?? [];
    }

    public function getPositionListeAttente(?string $userId): ?int
    {
        $index = array_search($userId, $this->getListeAttenteUserIds(), true);

        return $index === false ? null : $index + 1;
    }

    public function rejoindreListeAttente(string $userId): void
    {
        if ($this->getPositionListeAttente($userId) === null) {
            $this->listeAttenteUserIds = [...$this->getListeAttenteUserIds(), $userId];
        }
    }

    public function quitterListeAttente(string $userId): void
    {
        $this->listeAttenteUserIds = array_values(
            array_filter($this->getListeAttenteUserIds(), fn (string $id) => $id !== $userId)
        );
    }
}