<?php

namespace App\Document;

use App\Repository\EvenementRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "evenements", repositoryClass: EvenementRepository::class)]
class Evenement
{
    use ListeAttenteTrait;
    use AvisEvenementTrait;

    public const STATUT_EN_ATTENTE = 'en_attente';
    public const STATUT_ACCEPTE    = 'accepte';
    public const STATUT_REFUSE     = 'refuse';

    public const TYPE_CONGRES    = 'congres';
    public const TYPE_CONFERENCE = 'conference';
    public const TYPE_SEMINAIRE  = 'seminaire';

    public const TYPES = [
        self::TYPE_CONGRES,
        self::TYPE_CONFERENCE,
        self::TYPE_SEMINAIRE,
    ];

    public const MODE_PRESENTIEL = 'presentiel';
    public const MODE_ONLINE     = 'online';
    public const MODE_HYBRIDE    = 'hybride';

    public const MODES = [
        self::MODE_PRESENTIEL,
        self::MODE_ONLINE,
        self::MODE_HYBRIDE,
    ];

    public const PUBLIC_ETUDIANTS = 'etudiants';
    public const PUBLIC_MEDECINS  = 'medecins';
    public const PUBLIC_LES_DEUX  = 'les_deux';

    public const PUBLICS_CIBLES = [
        self::PUBLIC_ETUDIANTS,
        self::PUBLIC_MEDECINS,
        self::PUBLIC_LES_DEUX,
    ];

    public const PAIEMENT_ESPECES  = 'especes';
    public const PAIEMENT_CARTE    = 'carte';
    public const PAIEMENT_VIREMENT = 'virement';

    public const MODES_PAIEMENT = [
        self::PAIEMENT_ESPECES  => 'Espèces',
        self::PAIEMENT_CARTE    => 'Carte bancaire',
        self::PAIEMENT_VIREMENT => 'Virement',
    ];

    public const SPECIALITES = [
        "Premiers secours",
        "Simulation médicale",
        "Anatomie",
        "Cardiologie",
        "Chirurgie",
        "Pédiatrie",
        "Dermatologie",
        "Neurologie",
        "Médecine générale",
        "Santé publique",
        "Hygiène hospitalière",
        "Nutrition",
        "Secourisme",
        "Radiologie",
        "Pharmacie",
        "Santé mentale",
        "Gynécologie",
        "Ophtalmologie",
        "Médecine d'urgence",
        "Biologie médicale",
    ];

    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $titre = null;

    #[ODM\Field(type: "string")]
    private ?string $description = null;

    #[ODM\Field(type: "string")]
    private ?string $typeEvenement = null;

    #[ODM\Field(type: "string")]
    private ?string $modeEvenement = self::MODE_PRESENTIEL;

    #[ODM\Field(type: "string")]
    private ?string $programme = null;

    #[ODM\Field(type: "string")]
    private ?string $specialite = null;

    #[ODM\Field(type: "collection")]
    private array $specialites = [];

    #[ODM\Field(type: "string")]
    private ?string $publicCible = null;

    #[ODM\Field(type: "string")]
    private ?string $objectifs = null;

    #[ODM\Field(type: "date")]
    private ?\DateTime $dateDebut = null;

    #[ODM\Field(type: "date")]
    private ?\DateTime $dateFin = null;

    #[ODM\Field(type: "date", nullable: true)]
    private ?\DateTime $dateLimiteInscription = null;

    #[ODM\Field(type: "int")]
    private ?int $duree = null;

    #[ODM\Field(type: "string")]
    private ?string $localisation = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $lienVisio = null;

    #[ODM\Field(type: "int")]
    private ?int $nombreDeParticipant = null;

    #[ODM\Field(type: "float")]
    private ?float $prix = null;

    #[ODM\Field(type: "string")]
    private string $statut = self::STATUT_EN_ATTENTE;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $auteurId = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $auteurNom = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $motifRefus = null;

    #[ODM\Field(type: "date", nullable: true)]
    private ?\DateTime $dateDecision = null;

    #[ODM\Field(type: "collection")]
    private array $favorisUserIds = [];

    #[ODM\Field(type: "collection")]
    private array $inscritsUserIds = [];

    #[ODM\Field(type: "hash")]
    private array $notes = [];

    #[ODM\Field(type: "hash")]
    private array $modesPaiement = [];

    #[ODM\Field(type: "hash")]
    private array $detailsPaiementCarte = [];

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $rib = null;

    /** userId => date de confirmation du paiement (format ATOM) */
    #[ODM\Field(type: "hash")]
    private array $paiementsConfirmes = [];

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

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(string $description): static
    {
        $this->description = $description;
        return $this;
    }

    public function getTypeEvenement(): ?string
    {
        return $this->typeEvenement;
    }

    public function setTypeEvenement(string $typeEvenement): static
    {
        $this->typeEvenement = $typeEvenement;
        return $this;
    }

    public function getModeEvenement(): ?string
    {
        return $this->modeEvenement;
    }

    public function setModeEvenement(string $modeEvenement): static
    {
        $this->modeEvenement = $modeEvenement;
        return $this;
    }

    public function getProgramme(): ?string
    {
        return $this->programme;
    }

    public function setProgramme(string $programme): static
    {
        $this->programme = $programme;
        return $this;
    }

    public function getSpecialite(): ?string
    {
        return $this->specialite;
    }

    public function getSpecialites(): array
    {
        if ($this->specialites) {
            return $this->specialites;
        }

        return $this->specialite ? [$this->specialite] : [];
    }

    public function setSpecialites(array $specialites): static
    {
        $this->specialites = array_values(array_unique($specialites));
        $this->specialite = implode(', ', $this->specialites);
        return $this;
    }

    public function getPublicCible(): ?string
    {
        return $this->publicCible;
    }

    public function setPublicCible(string $publicCible): static
    {
        $this->publicCible = $publicCible;
        return $this;
    }

    public function getObjectifs(): ?string
    {
        return $this->objectifs;
    }

    public function setObjectifs(string $objectifs): static
    {
        $this->objectifs = $objectifs;
        return $this;
    }

    public function getDateDebut(): ?\DateTime
    {
        return $this->dateDebut;
    }

    public function setDateDebut(\DateTime $dateDebut): static
    {
        $this->dateDebut = $dateDebut;
        $this->actualiserDuree();
        return $this;
    }

    public function getDateFin(): ?\DateTime
    {
        return $this->dateFin;
    }

    public function setDateFin(\DateTime $dateFin): static
    {
        $this->dateFin = $dateFin;
        $this->actualiserDuree();
        return $this;
    }

    public function getDateLimiteInscription(): ?\DateTime
    {
        return $this->dateLimiteInscription;
    }

    public function setDateLimiteInscription(?\DateTime $dateLimiteInscription): static
    {
        $this->dateLimiteInscription = $dateLimiteInscription;
        return $this;
    }

    /**
     * Durée en heures, calculée à partir des dates et des heures.
     * La valeur enregistrée ne sert que si une date manque.
     */
    public function getDuree(): ?int
    {
        return $this->calculerDuree() ?? $this->duree;
    }

    /**
     * Nombre de jours (début et fin inclus) x heures par jour (heure fin - heure début).
     * Exemple : du 01/03 à 09:00 au 03/03 à 17:00 = 3 jours x 8 h = 24 h.
     * Si l'heure de fin n'est pas après l'heure de début (évènement de nuit),
     * on compte le temps réellement écoulé. Le résultat est arrondi à l'heure supérieure.
     */
    private function calculerDuree(): ?int
    {
        if ($this->dateDebut === null || $this->dateFin === null || $this->dateFin <= $this->dateDebut) {
            return null;
        }

        $fuseau = new \DateTimeZone('Africa/Tunis');
        $debut = \DateTimeImmutable::createFromMutable($this->dateDebut)->setTimezone($fuseau);
        $fin = \DateTimeImmutable::createFromMutable($this->dateFin)->setTimezone($fuseau);

        $minutesParJour = ((int) $fin->format('H') * 60 + (int) $fin->format('i'))
            - ((int) $debut->format('H') * 60 + (int) $debut->format('i'));

        if ($minutesParJour <= 0) {
            return (int) ceil(($fin->getTimestamp() - $debut->getTimestamp()) / 3600);
        }

        $jours = $debut->setTime(0, 0)->diff($fin->setTime(0, 0))->days + 1;

        return (int) ceil($jours * $minutesParJour / 60);
    }

    private function actualiserDuree(): void
    {
        $this->duree = $this->calculerDuree() ?? $this->duree;
    }

    public function setDuree(int $duree): static
    {
        $this->duree = $duree;
        return $this;
    }

    public function getLocalisation(): ?string
    {
        return $this->localisation;
    }

    public function setLocalisation(string $localisation): static
    {
        $this->localisation = $localisation;
        return $this;
    }

    public function getLienVisio(): ?string
    {
        return $this->lienVisio;
    }

    public function setLienVisio(?string $lienVisio): static
    {
        $this->lienVisio = $lienVisio;
        return $this;
    }

    public function getNombreDeParticipant(): ?int
    {
        return $this->nombreDeParticipant;
    }

    public function setNombreDeParticipant(int $nombreDeParticipant): static
    {
        $this->nombreDeParticipant = $nombreDeParticipant;
        return $this;
    }

    public function getPrix(): ?float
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

    public function getAuteurId(): ?string
    {
        return $this->auteurId;
    }

    public function setAuteurId(?string $v): static
    {
        $this->auteurId = $v;
        return $this;
    }

    public function getAuteurNom(): ?string
    {
        return $this->auteurNom;
    }

    public function setAuteurNom(?string $v): static
    {
        $this->auteurNom = $v;
        return $this;
    }

    public function getMotifRefus(): ?string
    {
        return $this->motifRefus;
    }

    public function setMotifRefus(?string $v): static
    {
        $this->motifRefus = $v;
        return $this;
    }

    public function getDateDecision(): ?\DateTime
    {
        return $this->dateDecision;
    }

    public function setDateDecision(?\DateTime $v): static
    {
        $this->dateDecision = $v;
        return $this;
    }

    public function getFavorisUserIds(): array
    {
        return $this->favorisUserIds;
    }

    public function isFavoriBy(?string $userId): bool
    {
        if ($userId === null) {
            return false;
        }

        return in_array($userId, $this->favorisUserIds, true);
    }

    public function toggleFavori(string $userId): bool
    {
        if ($this->isFavoriBy($userId)) {
            $this->favorisUserIds = array_values(
                array_filter($this->favorisUserIds, fn (string $id) => $id !== $userId)
            );
            return false;
        }

        $this->favorisUserIds[] = $userId;
        return true;
    }

    public function getInscritsUserIds(): array
    {
        return $this->inscritsUserIds;
    }

    public function getNombreInscrits(): int
    {
        return count($this->inscritsUserIds);
    }

    public function getPlacesRestantes(): int
    {
        $max = $this->nombreDeParticipant ?? 0;
        return max(0, $max - $this->getNombreInscrits());
    }

    public function isComplet(): bool
    {
        if ($this->nombreDeParticipant === null) {
            return false;
        }

        return $this->getNombreInscrits() >= $this->nombreDeParticipant;
    }

    public function isDateLimiteDepassee(): bool
    {
        if ($this->dateLimiteInscription === null) {
            return false;
        }

        return $this->dateLimiteInscription < new \DateTime();
    }

    public function isEvenementCommence(): bool
    {
        if ($this->dateDebut === null) {
            return false;
        }

        return $this->dateDebut <= new \DateTime();
    }

    public function isEvenementTermine(): bool
    {
        if ($this->dateFin === null) {
            return false;
        }

        return $this->dateFin <= new \DateTime();
    }

    public function isInscriptionOuverte(): bool
    {
        return $this->statut === self::STATUT_ACCEPTE
            && !$this->isComplet()
            && !$this->isDateLimiteDepassee()
            && !$this->isEvenementCommence()
            && !$this->isEvenementTermine();
    }

    public function isInscritBy(?string $userId): bool
    {
        if ($userId === null) {
            return false;
        }

        return in_array($userId, $this->inscritsUserIds, true);
    }

    public function inscrireUser(string $userId): bool
    {
        if ($this->isInscritBy($userId)) {
            return false;
        }

        $this->inscritsUserIds[] = $userId;
        return true;
    }

    public function desinscrireUser(string $userId): bool
    {
        if (!$this->isInscritBy($userId)) {
            return false;
        }

        $this->inscritsUserIds = array_values(
            array_filter($this->inscritsUserIds, fn (string $id) => $id !== $userId)
        );
        unset($this->modesPaiement[$userId], $this->detailsPaiementCarte[$userId], $this->paiementsConfirmes[$userId]);
        return true;
    }

    /**
     * Modes de paiement acceptés : les évènements online et hybrides
     * se paient uniquement par carte bancaire ou par virement.
     */
    public function getModesPaiementAutorises(): array
    {
        if (in_array($this->modeEvenement, [self::MODE_ONLINE, self::MODE_HYBRIDE], true)) {
            return [self::PAIEMENT_CARTE, self::PAIEMENT_VIREMENT];
        }

        return array_keys(self::MODES_PAIEMENT);
    }

    public function getModePaiement(?string $userId): ?string
    {
        return $userId === null ? null : ($this->modesPaiement[$userId] ?? null);
    }

    public function setModePaiement(string $userId, string $mode): void
    {
        $this->modesPaiement[$userId] = $mode;
    }

    public function getDetailsPaiementCarte(?string $userId): ?array
    {
        return $userId === null ? null : ($this->detailsPaiementCarte[$userId] ?? null);
    }

    public function setDetailsPaiementCarte(string $userId, array $details): void
    {
        $this->detailsPaiementCarte[$userId] = $details;
    }

    public function isPaiementRequis(): bool
    {
        return (float) $this->prix > 0;
    }

    /** Un évènement gratuit ne demande aucune confirmation. */
    public function isPaiementConfirme(?string $userId): bool
    {
        if (!$this->isPaiementRequis()) {
            return true;
        }

        return $userId !== null && isset($this->paiementsConfirmes[$userId]);
    }

    public function getDatePaiementConfirme(?string $userId): ?string
    {
        return $userId === null ? null : ($this->paiementsConfirmes[$userId] ?? null);
    }

    public function confirmerPaiement(string $userId): void
    {
        $this->paiementsConfirmes[$userId] = (new \DateTime())->format(\DateTimeInterface::ATOM);
    }

    /** Discussion : le créateur et les inscrits (paiement confirmé si payant). */
    public function peutAccederDiscussion(?string $userId): bool
    {
        if ($userId === null) {
            return false;
        }

        return $this->auteurId === $userId
            || ($this->isInscritBy($userId) && $this->isPaiementConfirme($userId));
    }

    public function getRib(): ?string
    {
        return $this->rib;
    }

    public function setRib(?string $rib): static
    {
        $this->rib = $rib;
        return $this;
    }

    public function getNotes(): array
    {
        return $this->notes;
    }

    public function getNoteBy(?string $userId): ?int
    {
        if ($userId === null || !array_key_exists($userId, $this->notes)) {
            return null;
        }

        return (int) $this->notes[$userId];
    }

    public function setNoteUser(string $userId, int $note): void
    {
        $this->notes[$userId] = $note;
    }

    public function supprimerNoteUser(string $userId): bool
    {
        if (!array_key_exists($userId, $this->notes)) {
            return false;
        }

        unset($this->notes[$userId]);
        return true;
    }

    public function getNombreNotes(): int
    {
        return count($this->notes);
    }

    public function getNoteMoyenne(): ?float
    {
        $count = count($this->notes);
        if ($count === 0) {
            return null;
        }

        return round(array_sum($this->notes) / $count, 1);
    }
}