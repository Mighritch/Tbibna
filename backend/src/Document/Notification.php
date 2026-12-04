<?php

namespace App\Document;

use App\Repository\NotificationRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "notifications", repositoryClass: NotificationRepository::class)]
class Notification
{
    #[ODM\Id]
    private ?string $id = null;

    /** Ex : "nouvelle_activite", "activite_acceptee", "activite_refusee", "nouvel_examen_publie" */
    #[ODM\Field(type: "string")]
    private string $type = '';

    #[ODM\Field(type: "string")]
    private string $titre = '';

    #[ODM\Field(type: "string")]
    private string $message = '';

    /** Lien frontend vers lequel la notification redirige */
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $lien = null;

    /** Rôle destinataire (ex : ROLE_ADMIN, ROLE_ETUDIANT, ROLE_MEDECIN) : visible par tous les utilisateurs ayant ce rôle */
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $destinataireRole = null;

    /** ID du User destinataire précis (ex : médecin propriétaire de l'activité ou de l'examen) */
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $destinataireUserId = null;

    /** ID d'un User à exclure lorsqu'on cible un rôle entier (ex : exclure l'auteur d'un examen) */
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $excludeUserId = null;

    /** IDs des utilisateurs qui ont déjà lu la notification */
    #[ODM\Field(type: "collection")]
    private array $readBy = [];

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $createdAt = null;

    public function __construct()
    {
        $this->createdAt = new \DateTimeImmutable();
        $this->readBy = [];
    }

    public function getId(): ?string { return $this->id; }

    public function getType(): string { return $this->type; }
    public function setType(string $type): static { $this->type = $type; return $this; }

    public function getTitre(): string { return $this->titre; }
    public function setTitre(string $titre): static { $this->titre = $titre; return $this; }

    public function getMessage(): string { return $this->message; }
    public function setMessage(string $message): static { $this->message = $message; return $this; }

    public function getLien(): ?string { return $this->lien; }
    public function setLien(?string $lien): static { $this->lien = $lien; return $this; }

    public function getDestinataireRole(): ?string { return $this->destinataireRole; }
    public function setDestinataireRole(?string $role): static { $this->destinataireRole = $role; return $this; }

    public function getDestinataireUserId(): ?string { return $this->destinataireUserId; }
    public function setDestinataireUserId(?string $userId): static { $this->destinataireUserId = $userId; return $this; }

    public function getExcludeUserId(): ?string { return $this->excludeUserId; }
    public function setExcludeUserId(?string $excludeUserId): static { $this->excludeUserId = $excludeUserId; return $this; }

    public function getReadBy(): array { return $this->readBy ?? []; }

    public function isReadBy(string $userId): bool
    {
        return in_array($userId, $this->getReadBy(), true);
    }

    public function markReadBy(string $userId): static
    {
        $readBy = $this->getReadBy();
        if (!in_array($userId, $readBy, true)) {
            $readBy[] = $userId;
            $this->readBy = $readBy;
        }
        return $this;
    }

    public function getCreatedAt(): ?\DateTimeImmutable { return $this->createdAt; }
}