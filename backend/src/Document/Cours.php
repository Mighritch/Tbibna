<?php

namespace App\Document;

use App\Repository\CoursRepository;
use Doctrine\ODM\MongoDB\Mapping\Annotations as ODM;

#[ODM\Document(collection: "cours", repositoryClass: CoursRepository::class)]
class Cours
{
    #[ODM\Id]
    private ?string $id = null;

    #[ODM\Field(type: "string")]
    private ?string $titre = null;

    #[ODM\Field(type: "string")]
    private ?string $description = null;

    #[ODM\Field(type: "int")]
    private ?int $duree = null;

    #[ODM\Field(type: "string")]
    private ?string $langueCours = null;

    #[ODM\Field(type: "string")]
    private ?string $contenuCours = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $nomOriginalFichier = null;

    #[ODM\Field(type: "string")]
    private ?string $typeContenu = null;

    #[ODM\Field(type: "string")]
    private ?string $niveauCours = null;

    #[ODM\Field(type: "collection")]
    private array $specialites = [];

    #[ODM\Field(type: "collection")]
    private array $notes = [];

    #[ODM\Field(type: "collection")]
    private array $avis = [];

    #[ODM\Field(type: "collection")]
    private array $notesPersonnelles = [];

    #[ODM\Field(type: "collection")]
    private array $resumesPersonnels = [];

    #[ODM\Field(type: "collection")]
    private array $flashcardsPersonnelles = [];

    #[ODM\Field(type: "collection")]
    private array $objectifs = [];

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $motifRejet = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $prerequis = null;

    #[ODM\Field(type: "string", nullable: true)]
    private ?string $publicCible = null;

    #[ODM\Field(type: "collection")]
    private array $publicsCibles = [];

    #[ODM\Field(type: "string")]
    private string $statut = 'en_attente';

    #[ODM\ReferenceOne(targetDocument: Medecin::class, storeAs: "id")]
    private ?Medecin $medecin = null;

    #[ODM\Field(type: "date")]
    private ?\DateTime $dateCreation = null;

    #[ODM\Field(type: "collection")]
    private array $favorisUserIds = [];

    #[ODM\Field(type: "collection")]
    private array $inscritsUserIds = [];

    #[ODM\Field(type: "collection")]
    private array $terminesUserIds = [];

    #[ODM\Field(type: "hash", nullable: true)]
    private ?array $quiz = null;

    #[ODM\Field(type: "collection")]
    private array $certificats = [];

    public function __construct()
    {
        $this->dateCreation = new \DateTime();
        $this->statut = 'en_attente';
        $this->favorisUserIds = [];
        $this->inscritsUserIds = [];
        $this->terminesUserIds = [];
        $this->specialites = [];
        $this->notes = [];
        $this->avis = [];
        $this->notesPersonnelles = [];
        $this->resumesPersonnels = [];
        $this->flashcardsPersonnelles = [];
        $this->objectifs = [];
        $this->publicsCibles = [];
        $this->certificats = [];
    }

    public function getCertificats(): array
    {
        return array_values($this->certificats);
    }

    public function getCertificatByUser(?string $userId): ?array
    {
        if (!$userId) {
            return null;
        }
        foreach ($this->certificats as $entry) {
            if (($entry['userId'] ?? null) === $userId) {
                return [
                    'code' => $entry['code'] ?? '',
                    'score' => (int) ($entry['score'] ?? 0),
                    'total' => (int) ($entry['total'] ?? 0),
                    'pourcentage' => (float) ($entry['pourcentage'] ?? 0),
                    'dateObtention' => $entry['dateObtention'] ?? null,
                ];
            }
        }
        return null;
    }

    public function hasCertificatByUser(?string $userId): bool
    {
        return $this->getCertificatByUser($userId) !== null;
    }

    public function enregistrerCertificat(string $userId, int $score, int $total, float $pourcentage): array
    {
        $now = (new \DateTime())->format('Y-m-d H:i:s');

        foreach ($this->certificats as &$entry) {
            if (($entry['userId'] ?? null) === $userId) {
                if ($pourcentage >= (float) ($entry['pourcentage'] ?? 0)) {
                    $entry['score'] = $score;
                    $entry['total'] = $total;
                    $entry['pourcentage'] = $pourcentage;
                    $entry['dateObtention'] = $now;
                }
                $saved = [
                    'code' => $entry['code'],
                    'score' => (int) $entry['score'],
                    'total' => (int) $entry['total'],
                    'pourcentage' => (float) $entry['pourcentage'],
                    'dateObtention' => $entry['dateObtention'],
                ];
                unset($entry);
                return $saved;
            }
        }
        unset($entry);

        $nouveau = [
            'userId' => $userId,
            'code' => 'TBB-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8)),
            'score' => $score,
            'total' => $total,
            'pourcentage' => $pourcentage,
            'dateObtention' => $now,
        ];
        $this->certificats[] = $nouveau;

        return [
            'code' => $nouveau['code'],
            'score' => $nouveau['score'],
            'total' => $nouveau['total'],
            'pourcentage' => $nouveau['pourcentage'],
            'dateObtention' => $nouveau['dateObtention'],
        ];
    }

    public function getQuiz(): ?array
    {
        return $this->quiz;
    }

    public function setQuiz(?array $quiz): static
    {
        $this->quiz = $quiz;
        return $this;
    }

    public function isQuizPublie(): bool
    {
        return (bool) ($this->quiz['publie'] ?? false);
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

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(string $description): static
    {
        $this->description = $description;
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

    public function getLangueCours(): ?string
    {
        return $this->langueCours;
    }

    public function setLangueCours(string $langueCours): static
    {
        $this->langueCours = $langueCours;
        return $this;
    }

    public function getContenuCours(): ?string
    {
        return $this->contenuCours;
    }

    public function setContenuCours(string $contenuCours): static
    {
        $this->contenuCours = $contenuCours;
        return $this;
    }

    public function getNomOriginalFichier(): ?string
    {
        return $this->nomOriginalFichier;
    }

    public function setNomOriginalFichier(?string $nomOriginalFichier): static
    {
        $this->nomOriginalFichier = $nomOriginalFichier;
        return $this;
    }

    public function getTypeContenu(): ?string
    {
        return $this->typeContenu;
    }

    public function setTypeContenu(string $typeContenu): static
    {
        $this->typeContenu = $typeContenu;
        return $this;
    }

    public function getNiveauCours(): ?string
    {
        return $this->niveauCours;
    }

    public function setNiveauCours(string $niveauCours): static
    {
        $this->niveauCours = $niveauCours;
        return $this;
    }

    public function getSpecialites(): array
    {
        return $this->specialites;
    }

    public function setSpecialites(array $specialites): static
    {
        $this->specialites = array_values(array_unique(array_filter(array_map('trim', $specialites))));
        return $this;
    }

    public function getNotes(): array
    {
        return $this->notes;
    }

    public function setNotes(array $notes): static
    {
        $this->notes = $notes;
        return $this;
    }

    public function noterParUser(string $userId, int $note): void
    {
        $note = max(1, min(5, $note));
        $updated = false;

        foreach ($this->notes as &$entry) {
            if (($entry['userId'] ?? null) === $userId) {
                $entry['note'] = $note;
                $updated = true;
                break;
            }
        }
        unset($entry);

        if (!$updated) {
            $this->notes[] = [
                'userId' => $userId,
                'note' => $note,
            ];
        }

        foreach ($this->avis as &$avisEntry) {
            if (($avisEntry['userId'] ?? null) === $userId) {
                $avisEntry['note'] = $note;
                break;
            }
        }
        unset($avisEntry);
    }

    public function getMoyenneNotes(): ?float
    {
        if (empty($this->notes)) {
            return null;
        }
        $sum = array_sum(array_column($this->notes, 'note'));
        return round($sum / count($this->notes), 1);
    }

    public function getNombreNotes(): int
    {
        return count($this->notes);
    }

    public function getNoteByUser(?string $userId): ?int
    {
        if (!$userId) {
            return null;
        }
        foreach ($this->notes as $entry) {
            if (($entry['userId'] ?? null) === $userId) {
                return (int) $entry['note'];
            }
        }
        return null;
    }

    public function getAvis(): array
    {
        return array_values($this->avis);
    }

    public function getNombreAvis(): int
    {
        return count($this->avis);
    }

    public function getAvisByUser(?string $userId): ?array
    {
        if (!$userId) {
            return null;
        }
        foreach ($this->avis as $entry) {
            if (($entry['userId'] ?? null) === $userId) {
                return $entry;
            }
        }
        return null;
    }

    public function ajouterOuModifierAvis(
        string $userId,
        string $auteurNom,
        string $role,
        int $note,
        ?string $commentaire
    ): array {
        $note = max(1, min(5, $note));
        $now = (new \DateTime())->format('Y-m-d H:i:s');

        $this->noterParUser($userId, $note);

        foreach ($this->avis as &$entry) {
            if (($entry['userId'] ?? null) === $userId) {
                $entry['auteurNom'] = $auteurNom;
                $entry['role'] = $role;
                $entry['note'] = $note;
                $entry['commentaire'] = $commentaire;
                $entry['dateModification'] = $now;
                $saved = $entry;
                unset($entry);
                return $saved;
            }
        }
        unset($entry);

        $nouveau = [
            'userId' => $userId,
            'auteurNom' => $auteurNom,
            'role' => $role,
            'note' => $note,
            'commentaire' => $commentaire,
            'dateCreation' => $now,
            'dateModification' => null,
        ];
        $this->avis[] = $nouveau;

        return $nouveau;
    }

    public function supprimerAvisParUser(string $userId): bool
    {
        $before = count($this->avis);

        $this->avis = array_values(array_filter(
            $this->avis,
            static fn(array $e) => ($e['userId'] ?? null) !== $userId
        ));

        $this->notes = array_values(array_filter(
            $this->notes,
            static fn(array $e) => ($e['userId'] ?? null) !== $userId
        ));

        return count($this->avis) < $before;
    }

    public function getNotesPersonnelles(): array
    {
        return array_values($this->notesPersonnelles);
    }

    public function getNotePersonnelleByUser(?string $userId): ?array
    {
        if (!$userId) {
            return null;
        }
        foreach ($this->notesPersonnelles as $entry) {
            if (($entry['userId'] ?? null) === $userId) {
                return [
                    'contenu' => $entry['contenu'] ?? '',
                    'dateCreation' => $entry['dateCreation'] ?? null,
                    'dateModification' => $entry['dateModification'] ?? null,
                ];
            }
        }
        return null;
    }

    public function hasNotePersonnelleByUser(?string $userId): bool
    {
        $note = $this->getNotePersonnelleByUser($userId);
        return $note !== null && trim((string) ($note['contenu'] ?? '')) !== '';
    }

    public function sauvegarderNotePersonnelle(string $userId, string $contenu): array
    {
        $now = (new \DateTime())->format('Y-m-d H:i:s');

        foreach ($this->notesPersonnelles as &$entry) {
            if (($entry['userId'] ?? null) === $userId) {
                $entry['contenu'] = $contenu;
                $entry['dateModification'] = $now;
                $saved = [
                    'contenu' => $entry['contenu'],
                    'dateCreation' => $entry['dateCreation'] ?? $now,
                    'dateModification' => $entry['dateModification'],
                ];
                unset($entry);
                return $saved;
            }
        }
        unset($entry);

        $nouvelle = [
            'userId' => $userId,
            'contenu' => $contenu,
            'dateCreation' => $now,
            'dateModification' => $now,
        ];
        $this->notesPersonnelles[] = $nouvelle;

        return [
            'contenu' => $contenu,
            'dateCreation' => $now,
            'dateModification' => $now,
        ];
    }

    public function supprimerNotePersonnelleParUser(string $userId): bool
    {
        $before = count($this->notesPersonnelles);

        $this->notesPersonnelles = array_values(array_filter(
            $this->notesPersonnelles,
            static fn(array $e) => ($e['userId'] ?? null) !== $userId
        ));

        return count($this->notesPersonnelles) < $before;
    }

    public function getResumesPersonnels(): array
    {
        return array_values($this->resumesPersonnels);
    }

    public function getResumeByUser(?string $userId): ?array
    {
        if (!$userId) {
            return null;
        }
        foreach ($this->resumesPersonnels as $entry) {
            if (($entry['userId'] ?? null) === $userId) {
                return [
                    'contenu' => $entry['contenu'] ?? '',
                    'source' => $entry['source'] ?? 'manuel',
                    'dateCreation' => $entry['dateCreation'] ?? null,
                    'dateModification' => $entry['dateModification'] ?? null,
                ];
            }
        }
        return null;
    }

    public function hasResumeByUser(?string $userId): bool
    {
        $resume = $this->getResumeByUser($userId);
        return $resume !== null && trim((string) ($resume['contenu'] ?? '')) !== '';
    }

    public function sauvegarderResume(string $userId, string $contenu, string $source = 'manuel'): array
    {
        $now = (new \DateTime())->format('Y-m-d H:i:s');
        $source = in_array($source, ['manuel', 'ia'], true) ? $source : 'manuel';

        foreach ($this->resumesPersonnels as &$entry) {
            if (($entry['userId'] ?? null) === $userId) {
                $entry['contenu'] = $contenu;
                $entry['source'] = $source;
                $entry['dateModification'] = $now;
                $saved = [
                    'contenu' => $entry['contenu'],
                    'source' => $entry['source'],
                    'dateCreation' => $entry['dateCreation'] ?? $now,
                    'dateModification' => $entry['dateModification'],
                ];
                unset($entry);
                return $saved;
            }
        }
        unset($entry);

        $nouveau = [
            'userId' => $userId,
            'contenu' => $contenu,
            'source' => $source,
            'dateCreation' => $now,
            'dateModification' => $now,
        ];
        $this->resumesPersonnels[] = $nouveau;

        return [
            'contenu' => $contenu,
            'source' => $source,
            'dateCreation' => $now,
            'dateModification' => $now,
        ];
    }

    public function supprimerResumeParUser(string $userId): bool
    {
        $before = count($this->resumesPersonnels);

        $this->resumesPersonnels = array_values(array_filter(
            $this->resumesPersonnels,
            static fn(array $e) => ($e['userId'] ?? null) !== $userId
        ));

        return count($this->resumesPersonnels) < $before;
    }

    public function getFlashcardsPersonnelles(): array
    {
        return array_values($this->flashcardsPersonnelles);
    }

    public function getFlashcardsByUser(?string $userId): ?array
    {
        if (!$userId) {
            return null;
        }
        foreach ($this->flashcardsPersonnelles as $entry) {
            if (($entry['userId'] ?? null) === $userId) {
                return [
                    'cartes' => array_values($entry['cartes'] ?? []),
                    'dateCreation' => $entry['dateCreation'] ?? null,
                    'dateModification' => $entry['dateModification'] ?? null,
                ];
            }
        }
        return null;
    }

    public function getNombreFlashcardsByUser(?string $userId): int
    {
        $data = $this->getFlashcardsByUser($userId);
        return $data ? count($data['cartes']) : 0;
    }

    public function sauvegarderFlashcards(string $userId, array $cartes): array
    {
        $now = (new \DateTime())->format('Y-m-d H:i:s');
        $cartesClean = array_values($cartes);

        foreach ($this->flashcardsPersonnelles as &$entry) {
            if (($entry['userId'] ?? null) === $userId) {
                $entry['cartes'] = $cartesClean;
                $entry['dateModification'] = $now;
                $saved = [
                    'cartes' => $entry['cartes'],
                    'dateCreation' => $entry['dateCreation'] ?? $now,
                    'dateModification' => $entry['dateModification'],
                ];
                unset($entry);
                return $saved;
            }
        }
        unset($entry);

        $nouvelle = [
            'userId' => $userId,
            'cartes' => $cartesClean,
            'dateCreation' => $now,
            'dateModification' => $now,
        ];
        $this->flashcardsPersonnelles[] = $nouvelle;

        return [
            'cartes' => $cartesClean,
            'dateCreation' => $now,
            'dateModification' => $now,
        ];
    }

    public function supprimerFlashcardsParUser(string $userId): bool
    {
        $before = count($this->flashcardsPersonnelles);

        $this->flashcardsPersonnelles = array_values(array_filter(
            $this->flashcardsPersonnelles,
            static fn(array $e) => ($e['userId'] ?? null) !== $userId
        ));

        return count($this->flashcardsPersonnelles) < $before;
    }

    public function getObjectifs(): array
    {
        return $this->objectifs;
    }

    public function setObjectifs(array $objectifs): static
    {
        $this->objectifs = array_values(array_filter(array_map('trim', $objectifs)));
        return $this;
    }

    public function getMotifRejet(): ?string
    {
        return $this->motifRejet;
    }

    public function setMotifRejet(?string $motifRejet): static
    {
        $this->motifRejet = $motifRejet;
        return $this;
    }

    public function getPrerequis(): ?string
    {
        return $this->prerequis;
    }

    public function setPrerequis(?string $prerequis): static
    {
        $this->prerequis = $prerequis;
        return $this;
    }

    public function getPublicsCibles(): array
    {
        if (!empty($this->publicsCibles)) {
            return array_values($this->publicsCibles);
        }
        if ($this->publicCible !== null && trim($this->publicCible) !== '') {
            return [$this->publicCible];
        }
        return [];
    }

    public function setPublicsCibles(array $publicsCibles): static
    {
        $this->publicsCibles = array_values(array_unique(array_filter(array_map('trim', $publicsCibles))));
        $this->publicCible = null;
        return $this;
    }

    public function getPublicCible(): ?string
    {
        $publics = $this->getPublicsCibles();
        return empty($publics) ? null : implode(', ', $publics);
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

    public function getDateCreation(): ?\DateTime
    {
        return $this->dateCreation;
    }

    public function setDateCreation(\DateTime $dateCreation): static
    {
        $this->dateCreation = $dateCreation;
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

    public function getInscritsUserIds(): array
    {
        return array_values($this->inscritsUserIds);
    }

    public function setInscritsUserIds(array $inscritsUserIds): static
    {
        $this->inscritsUserIds = array_values(array_unique($inscritsUserIds));
        return $this;
    }

    public function getNombreInscrits(): int
    {
        return count($this->inscritsUserIds);
    }

    public function isInscritParUser(?string $userId): bool
    {
        if (!$userId) {
            return false;
        }
        return in_array($userId, $this->inscritsUserIds, true);
    }

    public function inscrire(string $userId): bool
    {
        if ($this->isInscritParUser($userId)) {
            return false;
        }
        $this->inscritsUserIds[] = $userId;
        return true;
    }

    public function desinscrire(string $userId): bool
    {
        if (!$this->isInscritParUser($userId)) {
            return false;
        }
        $this->inscritsUserIds = array_values(array_filter(
            $this->inscritsUserIds,
            static fn(string $id) => $id !== $userId
        ));
        $this->demarquerTermine($userId);
        return true;
    }

    public function getTerminesUserIds(): array
    {
        return array_values($this->terminesUserIds);
    }

    public function setTerminesUserIds(array $terminesUserIds): static
    {
        $this->terminesUserIds = array_values(array_unique($terminesUserIds));
        return $this;
    }

    public function getNombreTermines(): int
    {
        return count($this->terminesUserIds);
    }

    public function isTermineParUser(?string $userId): bool
    {
        if (!$userId) {
            return false;
        }
        return in_array($userId, $this->terminesUserIds, true);
    }

    public function marquerTermine(string $userId): bool
    {
        if ($this->isTermineParUser($userId)) {
            return false;
        }
        $this->terminesUserIds[] = $userId;
        return true;
    }

    public function demarquerTermine(string $userId): bool
    {
        if (!$this->isTermineParUser($userId)) {
            return false;
        }
        $this->terminesUserIds = array_values(array_filter(
            $this->terminesUserIds,
            static fn(string $id) => $id !== $userId
        ));
        return true;
    }

    public function toggleTermine(string $userId): bool
    {
        if ($this->isTermineParUser($userId)) {
            $this->demarquerTermine($userId);
            return false;
        }
        $this->marquerTermine($userId);
        return true;
    }
}