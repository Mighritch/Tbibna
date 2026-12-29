<?php

namespace App\Document;

use App\Repository\MessageEvenementRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "messages_evenements", repositoryClass: MessageEvenementRepository::class)]
class MessageEvenement
{
    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "date")]
    private \DateTime $creeLe;

    public function __construct(
        #[ODM\Field(type: "string")]
        private string $evenementId = '',
        #[ODM\Field(type: "string")]
        private string $auteurId = '',
        #[ODM\Field(type: "string")]
        private string $auteurNom = '',
        #[ODM\Field(type: "string")]
        private string $contenu = '',
    ) {
        $this->creeLe = new \DateTime();
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    public function getEvenementId(): string
    {
        return $this->evenementId;
    }

    public function getAuteurId(): string
    {
        return $this->auteurId;
    }

    public function getAuteurNom(): string
    {
        return $this->auteurNom;
    }

    public function getContenu(): string
    {
        return $this->contenu;
    }

    public function getCreeLe(): \DateTime
    {
        return $this->creeLe;
    }
}