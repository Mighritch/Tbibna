<?php

namespace App\Document;

use App\Repository\CertificatRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: 'certificats', repositoryClass: CertificatRepository::class)]
#[ODM\UniqueIndex(keys: ['numero' => 'asc'])]
#[ODM\UniqueIndex(keys: ['soumission' => 'asc'], sparse: true)]
#[ODM\UniqueIndex(keys: ['formation' => 'asc', 'participantEmail' => 'asc'], sparse: true)]
#[ODM\UniqueIndex(keys: ['evenement' => 'asc', 'participantEmail' => 'asc'], sparse: true)]
class Certificat
{
    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: 'string')]
    private string $numero;

    #[ODM\ReferenceOne(targetDocument: SoumissionActivite::class, storeAs: 'id')]
    private ?SoumissionActivite $soumission = null;

    #[ODM\ReferenceOne(targetDocument: Activite::class, storeAs: 'id')]
    private ?Activite $activite = null;

    #[ODM\ReferenceOne(targetDocument: Etudiant::class, storeAs: 'id')]
    private ?Etudiant $etudiant = null;

    #[ODM\ReferenceOne(targetDocument: Formation::class, storeAs: 'id')]
    private ?Formation $formation = null;

    #[ODM\ReferenceOne(targetDocument: Evenement::class, storeAs: 'id')]
    private ?Evenement $evenement = null;

    #[ODM\Field(type: 'string', nullable: true)]
    private ?string $participantEmail = null;

    #[ODM\Field(type: 'string')]
    private string $type = 'activite';

    #[ODM\Field(type: 'string')]
    private string $nomBeneficiaire = '';

    #[ODM\Field(type: 'string')]
    private string $titreActivite = '';

    #[ODM\Field(type: 'string', nullable: true)]
    private ?string $categorie = null;

    #[ODM\Field(type: 'string', nullable: true)]
    private ?string $nomMedecin = null;

    #[ODM\Field(type: 'int', nullable: true)]
    private ?int $dureeMinutes = null;

    #[ODM\Field(type: 'float')]
    private float $note = 0.0;

    #[ODM\Field(type: 'date_immutable')]
    private \DateTimeImmutable $delivreLe;

    public function __construct()
    {
        $this->delivreLe = new \DateTimeImmutable();
        $this->numero = 'TBN-' . date('Y') . '-' . strtoupper(bin2hex(random_bytes(4)));
    }

    public function getId(): ?string { return $this->id; }
    public function getNumero(): string { return $this->numero; }

    public function getSoumission(): ?SoumissionActivite { return $this->soumission; }
    public function setSoumission(?SoumissionActivite $s): self { $this->soumission = $s; return $this; }

    public function getActivite(): ?Activite { return $this->activite; }
    public function setActivite(?Activite $a): self { $this->activite = $a; return $this; }

    public function getEtudiant(): ?Etudiant { return $this->etudiant; }
    public function setEtudiant(?Etudiant $e): self { $this->etudiant = $e; return $this; }

    public function getFormation(): ?Formation { return $this->formation; }
    public function setFormation(?Formation $f): self { $this->formation = $f; return $this; }

    public function getEvenement(): ?Evenement { return $this->evenement; }
    public function setEvenement(?Evenement $e): self { $this->evenement = $e; return $this; }

    public function getParticipantEmail(): ?string { return $this->participantEmail; }
    public function setParticipantEmail(?string $v): self { $this->participantEmail = $v; return $this; }

    public function getType(): string { return $this->type; }
    public function setType(string $v): self { $this->type = $v; return $this; }

    public function getNomBeneficiaire(): string { return $this->nomBeneficiaire; }
    public function setNomBeneficiaire(string $v): self { $this->nomBeneficiaire = $v; return $this; }

    public function getTitreActivite(): string { return $this->titreActivite; }
    public function setTitreActivite(string $v): self { $this->titreActivite = $v; return $this; }

    public function getCategorie(): ?string { return $this->categorie; }
    public function setCategorie(?string $v): self { $this->categorie = $v; return $this; }

    public function getNomMedecin(): ?string { return $this->nomMedecin; }
    public function setNomMedecin(?string $v): self { $this->nomMedecin = $v; return $this; }

    public function getDureeMinutes(): ?int { return $this->dureeMinutes; }
    public function setDureeMinutes(?int $v): self { $this->dureeMinutes = $v; return $this; }

    public function getNote(): float { return $this->note; }
    public function setNote(float $v): self { $this->note = $v; return $this; }

    public function getDelivreLe(): \DateTimeImmutable { return $this->delivreLe; }
}