<?php

namespace App\Document;

use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

/**
 * Une tentative de passage d'un examen par un étudiant ou un médecin.
 */
#[ODM\Document(collection: "tentatives_examen")]
#[ODM\Index(keys: ["examenId" => "asc", "userId" => "asc"])]
class TentativeExamen
{
    public const STATUT_EN_COURS = 'en_cours';
    public const STATUT_SOUMIS = 'soumis';

    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $examenId = null;

    #[ODM\Field(type: "string")]
    private ?string $userId = null;

    #[ODM\Field(type: "int")]
    private int $numero = 1;

    #[ODM\Field(type: "string")]
    private string $statut = self::STATUT_EN_COURS;

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $dateDebut = null;

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $dateSoumission = null;

    /** Durée autorisée en secondes (figée au démarrage) */
    #[ODM\Field(type: "int")]
    private int $dureeSecondes = 0;

    #[ODM\Field(type: "hash")]
    private array $reponses = [];

    #[ODM\Field(type: "float")]
    private ?float $note = null;

    #[ODM\Field(type: "bool")]
    private bool $reussi = false;

    /** true si certaines questions (ouvertes) attendent une correction manuelle */
    #[ODM\Field(type: "bool")]
    private bool $enAttenteCorrection = false;

    #[ODM\Field(type: "bool")]
    private bool $tempsEcoule = false;

    #[ODM\Field(type: "collection")]
    private array $details = [];

    public function __construct()
    {
        $this->dateDebut = new \DateTimeImmutable();
    }

    public function getId(): ?string { return $this->id; }

    public function getExamenId(): ?string { return $this->examenId; }
    public function setExamenId(string $examenId): static { $this->examenId = $examenId; return $this; }

    public function getUserId(): ?string { return $this->userId; }
    public function setUserId(string $userId): static { $this->userId = $userId; return $this; }

    public function getNumero(): int { return $this->numero; }
    public function setNumero(int $numero): static { $this->numero = $numero; return $this; }

    public function getStatut(): string { return $this->statut; }
    public function setStatut(string $statut): static { $this->statut = $statut; return $this; }

    public function getDateDebut(): ?\DateTimeImmutable { return $this->dateDebut; }
    public function setDateDebut(\DateTimeImmutable $d): static { $this->dateDebut = $d; return $this; }

    public function getDateSoumission(): ?\DateTimeImmutable { return $this->dateSoumission; }
    public function setDateSoumission(?\DateTimeImmutable $d): static { $this->dateSoumission = $d; return $this; }

    public function getDureeSecondes(): int { return $this->dureeSecondes; }
    public function setDureeSecondes(int $s): static { $this->dureeSecondes = max(0, $s); return $this; }

    public function getReponses(): array { return $this->reponses; }
    public function setReponses(array $r): static { $this->reponses = $r; return $this; }

    public function getNote(): ?float { return $this->note; }
    public function setNote(?float $n): static { $this->note = $n; return $this; }

    public function isReussi(): bool { return $this->reussi; }
    public function setReussi(bool $r): static { $this->reussi = $r; return $this; }

    public function isEnAttenteCorrection(): bool { return $this->enAttenteCorrection; }
    public function setEnAttenteCorrection(bool $b): static { $this->enAttenteCorrection = $b; return $this; }

    public function isTempsEcoule(): bool { return $this->tempsEcoule; }
    public function setTempsEcoule(bool $b): static { $this->tempsEcoule = $b; return $this; }

    public function getDetails(): array { return $this->details; }
    public function setDetails(array $d): static { $this->details = $d; return $this; }

    public function getDateLimite(): \DateTimeImmutable
    {
        return $this->dateDebut->modify(sprintf('+%d seconds', $this->dureeSecondes));
    }

    public function getSecondesRestantes(?\DateTimeImmutable $now = null): int
    {
        $now ??= new \DateTimeImmutable();
        return max(0, $this->getDateLimite()->getTimestamp() - $now->getTimestamp());
    }
}