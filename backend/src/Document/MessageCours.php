<?php

namespace App\Document;

use App\Repository\MessageCoursRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

/**
 * Message échangé dans le chat d'un cours.
 * Une conversation = (cours, participant) : un inscrit discute en privé avec le médecin auteur.
 */
#[ODM\Document(collection: "messages_cours", repositoryClass: MessageCoursRepository::class)]
#[ODM\Index(keys: ["coursId" => "asc", "participantId" => "asc", "dateEnvoi" => "asc"])]
class MessageCours
{
    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $coursId = null;

    // Utilisateur (étudiant ou médecin inscrit) qui discute avec l'auteur
    #[ODM\Field(type: "string")]
    private ?string $participantId = null;

    #[ODM\Field(type: "string")]
    private ?string $participantNom = null;

    // "etudiant" | "medecin"
    #[ODM\Field(type: "string")]
    private ?string $participantRole = null;

    #[ODM\Field(type: "string")]
    private ?string $expediteurId = null;

    #[ODM\Field(type: "string")]
    private ?string $expediteurNom = null;

    // true si le message vient du médecin auteur du cours
    #[ODM\Field(type: "bool")]
    private bool $deAuteur = false;

    #[ODM\Field(type: "string")]
    private ?string $contenu = null;

    #[ODM\Field(type: "date")]
    private ?\DateTime $dateEnvoi = null;

    // Lu par le destinataire
    #[ODM\Field(type: "bool")]
    private bool $lu = false;

    public function __construct()
    {
        $this->dateEnvoi = new \DateTime();
    }

    public function getId(): ?string { return $this->id; }

    public function getCoursId(): ?string { return $this->coursId; }
    public function setCoursId(string $coursId): static { $this->coursId = $coursId; return $this; }

    public function getParticipantId(): ?string { return $this->participantId; }
    public function setParticipantId(string $participantId): static { $this->participantId = $participantId; return $this; }

    public function getParticipantNom(): ?string { return $this->participantNom; }
    public function setParticipantNom(string $participantNom): static { $this->participantNom = $participantNom; return $this; }

    public function getParticipantRole(): ?string { return $this->participantRole; }
    public function setParticipantRole(string $participantRole): static { $this->participantRole = $participantRole; return $this; }

    public function getExpediteurId(): ?string { return $this->expediteurId; }
    public function setExpediteurId(string $expediteurId): static { $this->expediteurId = $expediteurId; return $this; }

    public function getExpediteurNom(): ?string { return $this->expediteurNom; }
    public function setExpediteurNom(string $expediteurNom): static { $this->expediteurNom = $expediteurNom; return $this; }

    public function isDeAuteur(): bool { return $this->deAuteur; }
    public function setDeAuteur(bool $deAuteur): static { $this->deAuteur = $deAuteur; return $this; }

    public function getContenu(): ?string { return $this->contenu; }
    public function setContenu(string $contenu): static { $this->contenu = $contenu; return $this; }

    public function getDateEnvoi(): ?\DateTime { return $this->dateEnvoi; }
    public function setDateEnvoi(\DateTime $dateEnvoi): static { $this->dateEnvoi = $dateEnvoi; return $this; }

    public function isLu(): bool { return $this->lu; }
    public function setLu(bool $lu): static { $this->lu = $lu; return $this; }
}