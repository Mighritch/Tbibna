<?php

namespace App\Document;

use App\Repository\CertificatRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

/**
 * Certificat délivré automatiquement lorsqu'une soumission obtient une note >= 10/20.
 * Les informations affichées sur le PDF sont "figées" (snapshot) au moment de la
 * délivrance : le certificat reste valide même si le compte ou l'activité est modifié.
 */
#[ODM\Document(collection: 'certificats', repositoryClass: CertificatRepository::class)]
#[ODM\UniqueIndex(keys: ['numero' => 'asc'])]
#[ODM\UniqueIndex(keys: ['soumission' => 'asc'])]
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