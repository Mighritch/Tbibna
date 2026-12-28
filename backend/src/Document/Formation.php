<?php

namespace App\Document;

use App\Repository\FormationRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "formations", repositoryClass: FormationRepository::class)]
class Formation
{
    public const STATUT_EN_ATTENTE = 'en_attente';
    public const STATUT_ACCEPTEE = 'acceptee';
    public const STATUT_REFUSEE = 'refusee';

    public const METHODE_CARTE = 'carte';
    public const METHODE_VIREMENT = 'virement';
    public const METHODE_ESPECE = 'espece';
    public const METHODES_PAIEMENT = [
        self::METHODE_CARTE,
        self::METHODE_VIREMENT,
        self::METHODE_ESPECE,
    ];
    public const PAIEMENT_EN_ATTENTE = 'en_attente';
    public const PAIEMENT_PAYE = 'paye';

    public const PUBLICS_CIBLES_AUTORISES = [
        'Étudiants en médecine',
        'Médecins généralistes',
        'Médecins spécialistes',
    ];

    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $titre = null;

    #[ODM\Field(type: "string")]
    private ?string $description = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $specialite = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $niveau = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $langue = null;

    #[ODM\Field(type: "raw", nullable: true)]
    private array|string|null $publicCible = [];

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $programme = null;

    #[ODM\Field(type: "int")]
    private ?int $duree = null;

    #[ODM\Field(type: "int", nullable: true)]
    private ?int $capaciteMax = null;

    #[ODM\Field(type: "int")]
    private int $nombreInscrits = 0;

    #[ODM\Field(type: "date")]
    private ?\DateTime $dateDebut = null;

    #[ODM\Field(type: "date")]
    private ?\DateTime $dateFin = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $heureDebut = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $heureFin = null;

    #[ODM\Field(type: "float")]
    private ?float $prix = null;

    #[ODM\Field(type: "bool")]
    private ?bool $gratuit = null;

    #[ODM\Field(type: "string")]
    private ?string $objectifs = null;

    #[ODM\Field(type: "string")]
    private string $statut = self::STATUT_EN_ATTENTE;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $motifRefus = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $createdBy = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $rib = null;

    #[ODM\Field(type: "collection")]
    private array $favorisBy = [];

    #[ODM\Field(type: "collection")]
    private array $inscritsBy = [];

    /** E-mails en attente d'une place, dans l'ordre d'arrivée */
    #[ODM\Field(type: "collection")]
    private array $listeAttente = [];

    #[ODM\Field(type: "collection")]
    private array $avis = [];

    /** E-mails des auteurs dont l'avis est masqué (conservé même s'ils suppriment puis republient) */
    #[ODM\Field(type: "collection")]
    private array $avisMasques = [];

    #[ODM\Field(type: "collection")]
    private array $paiements = [];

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

    public function getLangue(): ?string
    {
        return $this->langue;
    }

    public function setLangue(?string $langue): static
    {
        $this->langue = $langue;
        return $this;
    }

    public function getPublicCible(): array
    {
        if (is_array($this->publicCible)) {
            return $this->publicCible;
        }

        if (is_string($this->publicCible) && trim($this->publicCible) !== '') {
            return array_values(array_filter(array_map('trim', explode(',', $this->publicCible))));
        }

        return [];
    }

    public function setPublicCible(array|string|null $publicCible): static
    {
        if (is_string($publicCible)) {
            $publicCible = explode(',', $publicCible);
        }

        $this->publicCible = is_array($publicCible)
            ? array_values(array_unique(array_filter(
                array_map(static fn($item) => trim((string) $item), $publicCible),
                static fn(string $item) => $item !== ''
            )))
            : [];

        return $this;
    }

    public function getProgramme(): ?string
    {
        return $this->programme;
    }

    public function setProgramme(?string $programme): static
    {
        $this->programme = $programme;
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

    public function getCapaciteMax(): ?int
    {
        return $this->capaciteMax;
    }

    public function setCapaciteMax(?int $capaciteMax): static
    {
        $this->capaciteMax = $capaciteMax;
        return $this;
    }

    public function getNombreInscrits(): int
    {
        return $this->nombreInscrits;
    }

    public function setNombreInscrits(int $nombreInscrits): static
    {
        $this->nombreInscrits = max(0, $nombreInscrits);
        return $this;
    }

    public function getDateDebut(): ?\DateTime
    {
        return $this->dateDebut;
    }

    public function setDateDebut(?\DateTime $dateDebut): static
    {
        $this->dateDebut = $dateDebut;
        return $this;
    }

    public function getDateFin(): ?\DateTime
    {
        return $this->dateFin;
    }

    public function setDateFin(?\DateTime $dateFin): static
    {
        $this->dateFin = $dateFin;
        return $this;
    }

    public function getHeureDebut(): ?string
    {
        return $this->heureDebut;
    }

    public function setHeureDebut(?string $heureDebut): static
    {
        $this->heureDebut = $heureDebut;
        return $this;
    }

    public function getHeureFin(): ?string
    {
        return $this->heureFin;
    }

    public function setHeureFin(?string $heureFin): static
    {
        $this->heureFin = $heureFin;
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

    public function isGratuit(): ?bool
    {
        return $this->gratuit;
    }

    public function setGratuit(bool $gratuit): static
    {
        $this->gratuit = $gratuit;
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

    public function getStatut(): string
    {
        return $this->statut;
    }

    public function setStatut(string $statut): self
    {
        $this->statut = $statut;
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

    public function getCreatedBy(): ?string
    {
        return $this->createdBy;
    }

    public function setCreatedBy(?string $createdBy): self
    {
        $this->createdBy = $createdBy;
        return $this;
    }

    public function getRib(): ?string
    {
        return $this->rib;
    }

    public function setRib(?string $rib): static
    {
        $rib = preg_replace('/\s+/', '', (string) $rib);
        $this->rib = $rib !== '' ? $rib : null;
        return $this;
    }

    public function getFavorisBy(): array
    {
        return $this->favorisBy;
    }

    public function isFavoriBy(?string $userIdentifier): bool
    {
        if (!$userIdentifier) {
            return false;
        }
        return in_array($userIdentifier, $this->favorisBy, true);
    }

    public function toggleFavori(string $userIdentifier): bool
    {
        if ($this->isFavoriBy($userIdentifier)) {
            $this->favorisBy = array_values(
                array_filter($this->favorisBy, fn(string $id) => $id !== $userIdentifier)
            );
            return false;
        }

        $this->favorisBy[] = $userIdentifier;
        return true;
    }

    public function getInscritsBy(): array
    {
        return $this->inscritsBy;
    }

    public function isInscritBy(?string $userIdentifier): bool
    {
        if (!$userIdentifier) {
            return false;
        }
        return in_array($userIdentifier, $this->inscritsBy, true);
    }

    public function isComplet(): bool
    {
        return $this->capaciteMax !== null && $this->nombreInscrits >= $this->capaciteMax;
    }

    public function inscrire(string $userIdentifier): bool
    {
        if ($this->isInscritBy($userIdentifier) || $this->isComplet()) {
            return false;
        }

        $this->inscritsBy[] = $userIdentifier;
        $this->nombreInscrits = count($this->inscritsBy);
        $this->quitterListeAttente($userIdentifier);
        return true;
    }

    public function desinscrire(string $userIdentifier): bool
    {
        if (!$this->isInscritBy($userIdentifier)) {
            return false;
        }

        $this->inscritsBy = array_values(
            array_filter($this->inscritsBy, fn(string $id) => $id !== $userIdentifier)
        );
        $this->nombreInscrits = count($this->inscritsBy);
        return true;
    }

    public function getListeAttente(): array
    {
        return $this->listeAttente;
    }

    /** Position à partir de 1, ou null si l'utilisateur n'est pas dans la liste */
    public function getPositionListeAttente(?string $userIdentifier): ?int
    {
        $index = array_search($userIdentifier, $this->listeAttente, true);

        return $index === false ? null : $index + 1;
    }

    public function rejoindreListeAttente(string $userIdentifier): bool
    {
        if (!$this->isComplet()
            || $this->isInscritBy($userIdentifier)
            || $this->getPositionListeAttente($userIdentifier) !== null) {
            return false;
        }

        $this->listeAttente[] = $userIdentifier;
        return true;
    }

    public function quitterListeAttente(string $userIdentifier): bool
    {
        if ($this->getPositionListeAttente($userIdentifier) === null) {
            return false;
        }

        $this->listeAttente = array_values(
            array_filter($this->listeAttente, fn(string $id) => $id !== $userIdentifier)
        );
        return true;
    }

    public function getAvis(): array
    {
        return $this->avis;
    }

    public function getAvisBy(?string $userIdentifier): ?array
    {
        if (!$userIdentifier) {
            return null;
        }

        foreach ($this->avis as $item) {
            if (($item['userEmail'] ?? null) === $userIdentifier) {
                return $item;
            }
        }

        return null;
    }

    public function ajouterOuModifierAvis(string $userIdentifier, int $note, ?string $commentaire = null): bool
    {
        $now = (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM);
        $cleanCommentaire = $commentaire !== null && trim($commentaire) !== '' ? trim($commentaire) : null;

        foreach ($this->avis as $index => $item) {
            if (($item['userEmail'] ?? null) === $userIdentifier) {
                $this->avis[$index]['note'] = $note;
                $this->avis[$index]['commentaire'] = $cleanCommentaire;
                $this->avis[$index]['updatedAt'] = $now;
                return false;
            }
        }

        $this->avis[] = [
            'userEmail'   => $userIdentifier,
            'note'        => $note,
            'commentaire' => $cleanCommentaire,
            'createdAt'   => $now,
            'updatedAt'   => $now,
        ];

        return true;
    }

    public function supprimerAvis(string $userIdentifier): bool
    {
        $initialCount = count($this->avis);
        $this->avis = array_values(
            array_filter($this->avis, fn(array $item) => ($item['userEmail'] ?? null) !== $userIdentifier)
        );

        return count($this->avis) < $initialCount;
    }

    public function isAvisMasque(?string $userIdentifier): bool
    {
        return $userIdentifier !== null && in_array($userIdentifier, $this->avisMasques, true);
    }

    public function masquerAvis(string $userIdentifier, bool $masque): void
    {
        $autres = array_values(array_filter($this->avisMasques, fn(string $id) => $id !== $userIdentifier));
        $this->avisMasques = $masque ? [...$autres, $userIdentifier] : $autres;
    }

    public function signalerAvis(string $userIdentifier, string $motif): bool
    {
        foreach ($this->avis as $index => $item) {
            if (($item['userEmail'] ?? null) === $userIdentifier && empty($item['signale'])) {
                $this->avis[$index]['signale'] = true;
                $this->avis[$index]['motifSignalement'] = $motif;
                return true;
            }
        }

        return false;
    }

    public function getNombreAvis(): int
    {
        return count($this->avis);
    }

    public function getMoyenneNote(): ?float
    {
        $total = count($this->avis);
        if ($total === 0) {
            return null;
        }

        $sum = array_reduce($this->avis, fn(int $carry, array $item) => $carry + (int) ($item['note'] ?? 0), 0);
        return round($sum / $total, 1);
    }

    public function isPaiementRequis(): bool
    {
        return $this->gratuit !== true && (float) $this->prix > 0;
    }

    public function getPaiements(): array
    {
        return $this->paiements;
    }

    public function getPaiementBy(?string $userIdentifier): ?array
    {
        if (!$userIdentifier) {
            return null;
        }

        foreach ($this->paiements as $item) {
            if (($item['userEmail'] ?? null) === $userIdentifier) {
                return $item;
            }
        }

        return null;
    }

    public function hasPaiementValide(?string $userIdentifier): bool
    {
        if (!$this->isPaiementRequis()) {
            return true;
        }

        $paiement = $this->getPaiementBy($userIdentifier);

        return $paiement === null || ($paiement['statut'] ?? null) === self::PAIEMENT_PAYE;
    }

    public function enregistrerPaiement(
        string $userIdentifier,
        string $methode,
        string $statut,
        string $reference,
        ?string $carteDerniers4 = null,
        ?string $carteMarque = null
    ): void {
        $now = (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM);

        $this->supprimerPaiement($userIdentifier);

        $this->paiements[] = [
            'userEmail'      => $userIdentifier,
            'methode'        => $methode,
            'statut'         => $statut,
            'montant'        => (float) $this->prix,
            'reference'      => $reference,
            'carteDerniers4' => $carteDerniers4,
            'carteMarque'    => $carteMarque,
            'createdAt'      => $now,
            'updatedAt'      => $now,
        ];
    }

    public function changerStatutPaiement(string $userIdentifier, string $statut): bool
    {
        foreach ($this->paiements as $index => $item) {
            if (($item['userEmail'] ?? null) === $userIdentifier) {
                $this->paiements[$index]['statut'] = $statut;
                $this->paiements[$index]['updatedAt'] = (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM);
                return true;
            }
        }

        return false;
    }

    public function supprimerPaiement(string $userIdentifier): bool
    {
        $initialCount = count($this->paiements);
        $this->paiements = array_values(
            array_filter($this->paiements, fn(array $item) => ($item['userEmail'] ?? null) !== $userIdentifier)
        );

        return count($this->paiements) < $initialCount;
    }
}