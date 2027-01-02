<?php

namespace App\Document;

use App\Repository\ActiviteRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

#[ODM\Document(collection: "activites", repositoryClass: ActiviteRepository::class)]
class Activite
{
    public const DIFFICULTES = [
        'Facile' => 'facile',
        'Moyen' => 'moyen',
        'Difficile' => 'difficile',
    ];

    public const STATUTS = [
        'En attente' => 'en_attente',
        'Acceptée'   => 'accepte',
        'Refusée'    => 'refuse',
    ];

    public const LANGUES = [
        'Français' => 'francais',
        'Anglais'  => 'anglais',
        'Arabe'    => 'arabe',
    ];

    public const MODES = [
        'Présentiel' => 'presentiel',
        'En ligne'   => 'online',
        'Hybride'    => 'hybride',
    ];

    public const CATEGORIES = [
        'Premiers secours'     => 'premiers_secours',
        'Simulation médicale'  => 'simulation_medicale',
        'Anatomie'             => 'anatomie',
        'Cardiologie'          => 'cardiologie',
        'Chirurgie'            => 'chirurgie',
        'Pédiatrie'            => 'pediatrie',
        'Dermatologie'         => 'dermatologie',
        'Neurologie'           => 'neurologie',
        'Médecine générale'    => 'medecine_generale',
        'Santé publique'       => 'sante_publique',
        'Hygiène hospitalière' => 'hygiene_hospitaliere',
        'Nutrition'            => 'nutrition',
        'Secourisme'           => 'secourisme',
        'Radiologie'           => 'radiologie',
        'Pharmacie'            => 'pharmacie',
        'Santé mentale'        => 'sante_mentale',
        'Gynécologie'          => 'gynecologie',
        'Ophtalmologie'        => 'ophtalmologie',
        'Médecine d\'urgence'  => 'medecine_urgence',
        'Biologie médicale'    => 'biologie_medicale',
    ];

    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "Le titre est obligatoire.")]
    #[Assert\Length(min: 3, max: 150)]
    private ?string $titre = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "La description est obligatoire.")]
    private ?string $description = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "Les instructions sont obligatoires.")]
    private ?string $instructions = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "Les objectifs sont obligatoires.")]
    private ?string $objectifs = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "La difficulté est obligatoire.")]
    #[Assert\Choice(choices: ['facile', 'moyen', 'difficile'])]
    private ?string $difficulte = null;

    #[ODM\Field(type: "int")]
    #[Assert\NotBlank(message: "La durée est obligatoire.")]
    #[Assert\Positive(message: "La durée doit être supérieure à 0.")]
    private ?int $duree = null;

    #[ODM\Field(type: "float", nullable: true)]
    #[Assert\Range(min: 0, max: 20, notInRangeMessage: "La note doit être comprise entre {{ min }} et {{ max }}.")]
    private ?float $note = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "La langue est obligatoire.")]
    #[Assert\Choice(choices: ['francais', 'anglais', 'arabe'])]
    private ?string $langue = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "La catégorie est obligatoire.")]
    #[Assert\Choice(choices: [
        'premiers_secours',
        'simulation_medicale',
        'anatomie',
        'cardiologie',
        'chirurgie',
        'pediatrie',
        'dermatologie',
        'neurologie',
        'medecine_generale',
        'sante_publique',
        'hygiene_hospitaliere',
        'nutrition',
        'secourisme',
        'radiologie',
        'pharmacie',
        'sante_mentale',
        'gynecologie',
        'ophtalmologie',
        'medecine_urgence',
        'biologie_medicale',
    ])]
    private ?string $categorie = null;

    #[ODM\Field(type: "string")]
    #[Assert\NotBlank(message: "Le mode d'activité est obligatoire.")]
    #[Assert\Choice(choices: ['presentiel', 'online', 'hybride'], message: "Le mode d'activité est invalide.")]
    private ?string $mode = 'presentiel';

    #[ODM\Field(type: "string", nullable: true)]
    #[Assert\Length(max: 255, maxMessage: "La localisation ne doit pas dépasser {{ limit }} caractères.")]
    private ?string $localisation = null;

    private const VISIO_BASE_URL = 'https://meet.jit.si/';

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $lienVisio = null;

    #[ODM\Field(type: "date_immutable", nullable: true)]
    private ?\DateTimeImmutable $dateLimiteDepot = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $motifRefus = null;

    #[ODM\Field(type: "int", nullable: true)]
    #[Assert\Positive(message: "Le nombre maximum de participants doit être supérieur à 0.")]
    private ?int $maxParticipants = null;

    #[ODM\Field(type: "float")]
    #[Assert\PositiveOrZero(message: "Le prix ne peut pas être négatif.")]
    private float $prix = 0.0;

    #[ODM\Field(type: "string")]
    #[Assert\Choice(choices: ['en_attente', 'accepte', 'refuse'])]
    private string $statut = 'en_attente';

    #[ODM\ReferenceOne(targetDocument: Medecin::class, storeAs: "id")]
    private ?Medecin $medecin = null;

    #[ODM\Field(type: "date_immutable")]
    private ?\DateTimeImmutable $createdAt = null;

    /**
     * IDs des utilisateurs (étudiants OU médecins) qui ont mis l'activité en favoris
     */
    #[ODM\Field(type: "collection")]
    private array $favoris = [];

    #[ODM\Field(type: "collection")]
    private array $participants = [];

    public function __construct()
    {
        $this->createdAt = new \DateTimeImmutable();
        $this->statut = 'en_attente';
        $this->favoris = [];
        $this->participants = [];
        $this->prix = 0.0;
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    public function getTitre(): ?string
    {
        return $this->titre;
    }

    public function setTitre(?string $titre): static
    {
        $this->titre = $titre;
        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): static
    {
        $this->description = $description;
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

    public function getObjectifs(): ?string
    {
        return $this->objectifs;
    }

    public function setObjectifs(?string $objectifs): static
    {
        $this->objectifs = $objectifs;
        return $this;
    }

    public function getDifficulte(): ?string
    {
        return $this->difficulte;
    }

    public function setDifficulte(?string $difficulte): static
    {
        $this->difficulte = $difficulte;
        return $this;
    }

    public function getDuree(): ?int
    {
        return $this->duree;
    }

    public function setDuree(?int $duree): static
    {
        $this->duree = $duree;
        return $this;
    }

    public function getNote(): ?float
    {
        return $this->note;
    }

    public function setNote(?float $note): static
    {
        $this->note = $note;
        return $this;
    }

    public function getLangue(): ?string
    {
        return $this->langue;
    }

    public function setLangue(?string $langue): static
    {
        $this->langue = $langue;
        return $this;
    }

    public function getCategorie(): ?string
    {
        return $this->categorie;
    }

    public function setCategorie(?string $categorie): static
    {
        $this->categorie = $categorie;
        return $this;
    }

    public function getMode(): ?string
    {
        return $this->mode;
    }

    public function setMode(?string $mode): static
    {
        $this->mode = $mode;
        $this->synchroniserLienVisio();
        if ($mode === 'online') {
            $this->localisation = null;
        }
        return $this;
    }

    public function getLocalisation(): ?string
    {
        return $this->localisation;
    }

    public function setLocalisation(?string $localisation): static
    {
        $localisation = trim($localisation ?? '');
        $this->localisation = ($this->mode === 'online' || $localisation === '') ? null : $localisation;
        return $this;
    }

    #[Assert\Callback]
    public function validerLocalisation(ExecutionContextInterface $context): void
    {
        if (in_array($this->mode, ['presentiel', 'hybride'], true) && $this->localisation === null) {
            $context->buildViolation('La localisation est obligatoire en présentiel et en hybride.')
                ->atPath('localisation')
                ->addViolation();
        }
    }

    public function getLienVisio(): ?string
    {
        return $this->lienVisio;
    }

    /**
     * En ligne / hybride : génère le lien une seule fois (il reste stable ensuite).
     * Présentiel : supprime le lien.
     */
    private function synchroniserLienVisio(): void
    {
        if (!in_array($this->mode, ['online', 'hybride'], true)) {
            $this->lienVisio = null;
            return;
        }

        $this->lienVisio ??= self::VISIO_BASE_URL . 'activite-' . bin2hex(random_bytes(16));
    }

    public function getDateLimiteDepot(): ?\DateTimeImmutable
    {
        return $this->dateLimiteDepot;
    }

    public function setDateLimiteDepot(?\DateTimeImmutable $dateLimiteDepot): static
    {
        $this->dateLimiteDepot = $dateLimiteDepot;
        return $this;
    }

    public function getMotifRefus(): ?string
    {
        return $this->motifRefus;
    }

    public function setMotifRefus(?string $motifRefus): static
    {
        $this->motifRefus = $motifRefus;
        return $this;
    }

    public function getMaxParticipants(): ?int
    {
        return $this->maxParticipants;
    }

    public function setMaxParticipants(?int $maxParticipants): static
    {
        $this->maxParticipants = $maxParticipants;
        return $this;
    }

    public function getPrix(): float
    {
        return $this->prix;
    }

    public function setPrix(float $prix): static
    {
        $this->prix = $prix;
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

    public function getMedecin(): ?Medecin
    {
        return $this->medecin;
    }

    public function setMedecin(?Medecin $medecin): static
    {
        $this->medecin = $medecin;
        return $this;
    }

    public function getCreatedAt(): ?\DateTimeImmutable
    {
        return $this->createdAt;
    }

    // ========== FAVORIS (null-safe) ==========
    public function getFavoris(): array
    {
        return $this->favoris ?? [];
    }

    public function setFavoris(array $favoris): self
    {
        $this->favoris = $favoris;
        return $this;
    }

    public function addFavori(string $userId): self
    {
        $favoris = $this->getFavoris();
        if (!in_array($userId, $favoris, true)) {
            $favoris[] = $userId;
            $this->favoris = $favoris;
        }
        return $this;
    }

    public function removeFavori(string $userId): self
    {
        $this->favoris = array_values(array_filter(
            $this->getFavoris(),
            fn($id) => $id !== $userId
        ));
        return $this;
    }

    public function isFavoriPar(string $userId): bool
    {
        return in_array($userId, $this->getFavoris(), true);
    }

    // ========== PARTICIPANTS (null-safe) ==========
    public function getParticipants(): array
    {
        return $this->participants ?? [];
    }

    public function setParticipants(array $participants): self
    {
        $this->participants = $participants;
        return $this;
    }

    public function addParticipant(string $etudiantId): self
    {
        $participants = $this->getParticipants();
        if (!in_array($etudiantId, $participants, true)) {
            $participants[] = $etudiantId;
            $this->participants = $participants;
        }
        return $this;
    }

    public function removeParticipant(string $etudiantId): self
    {
        $this->participants = array_values(array_filter(
            $this->getParticipants(),
            fn($id) => $id !== $etudiantId
        ));
        return $this;
    }

    public function isParticipant(string $etudiantId): bool
    {
        return in_array($etudiantId, $this->getParticipants(), true);
    }
}