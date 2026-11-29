<?php

namespace App\Document;

use App\Repository\AvisActiviteRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Avis (note + commentaire) laissé par un participant (étudiant ou médecin)
 * sur une activité à laquelle il est inscrit. Un seul avis par auteur et par activité.
 */
#[ODM\Document(collection: "avis_activites", repositoryClass: AvisActiviteRepository::class)]
#[ODM\Index(keys: ['activiteId' => 'asc', 'auteurId' => 'asc'], options: ['unique' => true])]
class AvisActivite
{
    public const TYPE_ETUDIANT = 'etudiant';
    public const TYPE_MEDECIN = 'medecin';

    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $activiteId = null;

    /** ID du profil Etudiant ou Medecin (même valeur que dans Activite::$participants) */
    #[ODM\Field(type: "string")]
    private ?string $auteurId = null;

    #[ODM\Field(type: "string")]
    #[Assert\Choice(choices: [self::TYPE_ETUDIANT, self::TYPE_MEDECIN])]
    private ?string $auteurType = null;

    #[ODM\Field(type: "string")]
    private string $auteurNom = '';

    #[ODM\Field(type: "int")]
    #[Assert\NotNull(message: "La note est obligatoire.")]
    #[Assert\Range(min: 1, max: 5, notInRangeMessage: "La note doit être comprise entre {{ min }} et {{ max }}.")]
    private ?int $note = null;

    #[ODM\Field(type: "string", nullable: true)]
    #[Assert\Length(max: 1000, maxMessage: "Le commentaire ne doit pas dépasser {{ limit }} caractères.")]
    private ?string $commentaire = null;

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $createdAt = null;

    #[ODM\Field(type: "date_immutable", nullable: true)]
    private ?\DateTimeImmutable $updatedAt = null;

    public function __construct()
    {
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?string { return $this->id; }

    public function getActiviteId(): ?string { return $this->activiteId; }
    public function setActiviteId(string $activiteId): static { $this->activiteId = $activiteId; return $this; }

    public function getAuteurId(): ?string { return $this->auteurId; }
    public function setAuteurId(string $auteurId): static { $this->auteurId = $auteurId; return $this; }

    public function getAuteurType(): ?string { return $this->auteurType; }
    public function setAuteurType(string $auteurType): static { $this->auteurType = $auteurType; return $this; }

    public function getAuteurNom(): string { return $this->auteurNom; }
    public function setAuteurNom(string $auteurNom): static { $this->auteurNom = $auteurNom; return $this; }

    public function getNote(): ?int { return $this->note; }
    public function setNote(?int $note): static { $this->note = $note; return $this; }

    public function getCommentaire(): ?string { return $this->commentaire; }
    public function setCommentaire(?string $commentaire): static { $this->commentaire = $commentaire; return $this; }

    public function getCreatedAt(): ?\DateTimeImmutable { return $this->createdAt; }

    public function getUpdatedAt(): ?\DateTimeImmutable { return $this->updatedAt; }
    public function setUpdatedAt(?\DateTimeImmutable $updatedAt): static { $this->updatedAt = $updatedAt; return $this; }
}