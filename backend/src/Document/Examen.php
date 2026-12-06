<?php

namespace App\Document;

use App\Repository\ExamenRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "examens", repositoryClass: ExamenRepository::class)]
class Examen
{
    public const SPECIALITES = [
        'Premiers secours',
        'Simulation médicale',
        'Anatomie',
        'Cardiologie',
        'Chirurgie',
        'Pédiatrie',
        'Dermatologie',
        'Neurologie',
        'Médecine générale',
        'Santé publique',
        'Hygiène hospitalière',
        'Nutrition',
        'Secourisme',
        'Radiologie',
        'Pharmacie',
        'Santé mentale',
        'Gynécologie',
        'Ophtalmologie',
        'Médecine d\'urgence',
        'Biologie médicale',
    ];

    public const NIVEAUX = [
        'Débutant',
        'Intermédiaire',
        'Avancé',
        'Expert',
    ];

    public const TYPES_EXAMEN = [
        'QCM',
        'Vrai/Faux',
        'Questions ouvertes',
        'Mixte',
    ];

    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $titre = null;

    #[ODM\Field(type: "string")]
    private ?string $specialite = null;

    #[ODM\Field(type: "string")]
    private ?string $niveau = null;

    #[ODM\Field(type: "string")]
    private ?string $typeExamen = 'QCM';

    #[ODM\Field(type: "string")]
    private ?string $instructions = null;

    #[ODM\Field(type: "int")]
    private ?int $duree = null;

    #[ODM\Field(type: "int")]
    private ?int $pointsTotaux = null;

    #[ODM\Field(type: "int")]
    private ?int $pointsDePassage = null;

    #[ODM\Field(type: "int")]
    private int $tentativeMax = 1;

    #[ODM\Field(type: "float")]
    private ?float $noteMinimaleObtenue = null;

    #[ODM\Field(type: "float")]
    private ?float $meilleureNote = null;

    #[ODM\Field(type: "string")]
    private ?string $medecinId = null;

    #[ODM\Field(type: "string")]
    private string $statut = "brouillon";

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $dateCreation = null;

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $dateModification = null;

    #[ODM\Field(type: "collection")]
    private array $questions = [];

    #[ODM\Field(type: "collection")]
    private array $favorisUserIds = [];

    #[ODM\Field(type: "collection")]
    private array $terminesUserIds = [];

    #[ODM\Field(type: "collection")]
    private array $correctionEnvoyeeUserIds = [];

    #[ODM\Field(type: "string")]
    private ?string $correctionGlobale = null;

    #[ODM\Field(type: "hash")]
    private array $correctionQuestions = [];

    public function __construct()
    {
        $this->dateCreation = new \DateTimeImmutable();
        $this->dateModification = new \DateTimeImmutable();
        $this->questions = [];
        $this->favorisUserIds = [];
        $this->terminesUserIds = [];
        $this->correctionEnvoyeeUserIds = [];
        $this->correctionQuestions = [];
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    public function getTitre(): ?string
    {
        return $this->titre;
    }

    public function setTitre(string $titre): static
    {
        $this->titre = $titre;
        return $this;
    }

    public function getSpecialite(): ?string
    {
        return $this->specialite;
    }

    public function setSpecialite(?string $specialite): static
    {
        $this->specialite = $specialite;
        return $this;
    }

    public function getNiveau(): ?string
    {
        return $this->niveau;
    }

    public function setNiveau(?string $niveau): static
    {
        $this->niveau = $niveau;
        return $this;
    }

    public function getTypeExamen(): ?string
    {
        return $this->typeExamen;
    }

    public function setTypeExamen(?string $typeExamen): static
    {
        $this->typeExamen = $typeExamen;
        return $this;
    }

    public function getInstructions(): ?string
    {
        return $this->instructions;
    }

    public function setInstructions(?string $instructions): static
    {
        $this->instructions = $instructions;
        return $this;
    }

    public function getDuree(): ?int
    {
        return $this->duree;
    }

    public function setDuree(int $duree): static
    {
        $this->duree = $duree;
        return $this;
    }

    public function getPointsTotaux(): ?int
    {
        return $this->pointsTotaux;
    }

    public function setPointsTotaux(int $pointsTotaux): static
    {
        $this->pointsTotaux = $pointsTotaux;
        return $this;
    }

    public function getPointsDePassage(): ?int
    {
        return $this->pointsDePassage;
    }

    public function setPointsDePassage(int $pointsDePassage): static
    {
        $this->pointsDePassage = $pointsDePassage;
        return $this;
    }

    public function getTentativeMax(): int
    {
        return $this->tentativeMax;
    }

    public function setTentativeMax(int $tentativeMax): static
    {
        $this->tentativeMax = max(1, $tentativeMax);
        return $this;
    }

    public function getNoteMinimaleObtenue(): ?float
    {
        return $this->noteMinimaleObtenue;
    }

    public function setNoteMinimaleObtenue(?float $noteMinimaleObtenue): static
    {
        $this->noteMinimaleObtenue = $noteMinimaleObtenue;
        return $this;
    }

    public function getMeilleureNote(): ?float
    {
        return $this->meilleureNote;
    }

    public function setMeilleureNote(?float $meilleureNote): static
    {
        $this->meilleureNote = $meilleureNote;
        return $this;
    }

    public function enregistrerNote(float $note): static
    {
        if ($this->noteMinimaleObtenue === null || $note < $this->noteMinimaleObtenue) {
            $this->noteMinimaleObtenue = $note;
        }
        if ($this->meilleureNote === null || $note > $this->meilleureNote) {
            $this->meilleureNote = $note;
        }
        return $this;
    }

    public function getMedecinId(): ?string
    {
        return $this->medecinId;
    }

    public function setMedecinId(string $medecinId): static
    {
        $this->medecinId = $medecinId;
        return $this;
    }

    public function getStatut(): string
    {
        return $this->statut;
    }

    public function setStatut(string $statut): static
    {
        $this->statut = $statut;
        return $this;
    }

    public function getDateCreation(): ?\DateTimeImmutable
    {
        return $this->dateCreation;
    }

    public function setDateCreation(\DateTimeImmutable $dateCreation): static
    {
        $this->dateCreation = $dateCreation;
        return $this;
    }

    public function getDateModification(): ?\DateTimeImmutable
    {
        return $this->dateModification;
    }

    public function setDateModification(\DateTimeImmutable $dateModification): static
    {
        $this->dateModification = $dateModification;
        return $this;
    }

    public function getQuestions(): array
    {
        return $this->questions;
    }

    public function setQuestions(array $questions): static
    {
        $this->questions = $questions;
        return $this;
    }

    public function getFavorisUserIds(): array
    {
        return $this->favorisUserIds;
    }

    public function setFavorisUserIds(array $favorisUserIds): static
    {
        $this->favorisUserIds = array_values(array_unique($favorisUserIds));
        return $this;
    }

    public function isFavoriByUser(?string $userId): bool
    {
        if (!$userId) {
            return false;
        }
        return in_array($userId, $this->favorisUserIds, true);
    }

    public function toggleFavori(string $userId): bool
    {
        if ($this->isFavoriByUser($userId)) {
            $this->favorisUserIds = array_values(array_filter(
                $this->favorisUserIds,
                static fn(string $id) => $id !== $userId
            ));
            return false;
        }

        $this->favorisUserIds[] = $userId;
        return true;
    }

    public function getTerminesUserIds(): array
    {
        return $this->terminesUserIds;
    }

    public function isTermineByUser(?string $userId): bool
    {
        if (!$userId) {
            return false;
        }
        return in_array($userId, $this->terminesUserIds, true);
    }

    public function toggleTermine(string $userId): bool
    {
        if ($this->isTermineByUser($userId)) {
            $this->terminesUserIds = array_values(array_filter(
                $this->terminesUserIds,
                static fn(string $id) => $id !== $userId
            ));
            return false;
        }

        $this->terminesUserIds[] = $userId;
        return true;
    }

    public function getCorrectionEnvoyeeUserIds(): array
    {
        return $this->correctionEnvoyeeUserIds;
    }

    public function isCorrectionEnvoyeeToUser(?string $userId): bool
    {
        if (!$userId) {
            return false;
        }
        return in_array($userId, $this->correctionEnvoyeeUserIds, true);
    }

    public function marquerCorrectionEnvoyeeToUser(string $userId): static
    {
        if (!in_array($userId, $this->correctionEnvoyeeUserIds, true)) {
            $this->correctionEnvoyeeUserIds[] = $userId;
        }
        return $this;
    }

    public function getCorrectionGlobale(): ?string
    {
        return $this->correctionGlobale;
    }

    public function setCorrectionGlobale(?string $correctionGlobale): static
    {
        $this->correctionGlobale = $correctionGlobale;
        return $this;
    }

    public function getCorrectionQuestions(): array
    {
        return $this->correctionQuestions;
    }

    public function setCorrectionQuestions(array $correctionQuestions): static
    {
        $this->correctionQuestions = $correctionQuestions;
        return $this;
    }

    public function aCorrectionPrete(): bool
    {
        if (trim((string) $this->correctionGlobale) !== '') {
            return true;
        }
        foreach ($this->correctionQuestions as $item) {
            if (!is_array($item)) {
                continue;
            }
            $rep = $item['reponseAttendue'] ?? null;
            $exp = trim((string) ($item['explication'] ?? ''));
            if ($exp !== '' || ($rep !== null && $rep !== '' && $rep !== [])) {
                return true;
            }
        }
        return false;
    }
}