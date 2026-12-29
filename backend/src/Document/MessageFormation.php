<?php

namespace App\Document;

use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "messages_formation")]
#[ODM\Index(keys: ['formationId' => 'asc'])]
class MessageFormation
{
    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "date")]
    private \DateTime $createdAt;

    public function __construct(
        #[ODM\Field(type: "string")]
        private string $formationId,
        #[ODM\Field(type: "string")]
        private string $auteur,
        #[ODM\Field(type: "string")]
        private string $contenu
    ) {
        $this->createdAt = new \DateTime();
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    public function getAuteur(): string
    {
        return $this->auteur;
    }

    public function getContenu(): string
    {
        return $this->contenu;
    }

    public function getCreatedAt(): \DateTime
    {
        return $this->createdAt;
    }
}