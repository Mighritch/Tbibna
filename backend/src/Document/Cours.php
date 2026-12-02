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

    // Chemin/URL relatif du fichier uploadé (ex: /uploads/cours/abc123.pdf)
    #[ODM\Field(type: "string")]
    private ?string $contenuCours = null;

    // Nom original du fichier envoyé par le médecin (pour affichage)
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $nomOriginalFichier = null;

    // Type du contenu : "pdf", "word" ou "video"
    #[ODM\Field(type: "string")]
    private ?string $typeContenu = null;

    #[ODM\Field(type: "string")]
    private ?string $niveauCours = null;

    // --- NOUVEAUX ATTRIBUTS ---

    // Liste des spécialités médicales concernées (ex: ["Cardiologie", "Médecine générale"])
    #[ODM\Field(type: "collection")]
    private array $specialites = [];

    // Notes attribuées par les utilisateurs : [['userId' => '...', 'note' => 5], ...]
    #[ODM\Field(type: "collection")]
    private array $notes = [];

    // Avis (commentaire + note) laissés par les étudiants et les médecins.
    // Un seul avis par utilisateur. Structure d'une entrée :
    // ['userId','auteurNom','role' ('etudiant'|'medecin'),'note','commentaire','dateCreation','dateModification']
    #[ODM\Field(type: "collection")]
    private array $avis = [];

    // Objectifs pédagogiques du cours
    #[ODM\Field(type: "collection")]
    private array $objectifs = [];

    // Motif de rejet saisi par l'administrateur
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $motifRejet = null;

    // Prérequis nécessaires pour suivre le cours
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $prerequis = null;

    // [LEGACY] Ancien public cible (une seule valeur). Conservé pour compatibilité
    // avec les cours déjà enregistrés ; ne plus l'utiliser pour les nouveaux cours.
    #[ODM\Field(type: "string", nullable: true)]
    private ?string $publicCible = null;

    // Publics cibles (plusieurs choix possibles)
    // ex: ["Étudiants en médecine", "Médecins généralistes"]
    #[ODM\Field(type: "collection")]
    private array $publicsCibles = [];

    // ---------------------------

    // Statut de validation : "en_attente" | "approuve" | "rejete"
    #[ODM\Field(type: "string")]
    private string $statut = 'en_attente';

    // Référence vers le médecin qui a créé le cours
    #[ODM\ReferenceOne(targetDocument: Medecin::class, storeAs: "id")]
    private ?Medecin $medecin = null;

    // Date de création (utile pour trier / afficher)
    #[ODM\Field(type: "date")]
    private ?\DateTime $dateCreation = null;

    // Liste des IDs des utilisateurs ayant mis ce cours en favori
    #[ODM\Field(type: "collection")]
    private array $favorisUserIds = [];

    // Liste des IDs des utilisateurs (étudiants ou médecins) inscrits à ce cours.
    // Seuls les inscrits (et le médecin auteur) peuvent voir/télécharger le contenu,
    // noter le cours et laisser un avis.
    #[ODM\Field(type: "collection")]
    private array $inscritsUserIds = [];

    public function __construct()
    {
        $this->dateCreation = new \DateTime();
        $this->statut = 'en_attente';
        $this->favorisUserIds = [];
        $this->inscritsUserIds = [];
        $this->specialites = [];
        $this->notes = [];
        $this->avis = [];
        $this->objectifs = [];
        $this->publicsCibles = [];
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

    // --- GETTERS & SETTERS DES NOUVEAUX ATTRIBUTS ---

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

    /**
     * Ajoute ou met à jour la note (1 à 5) d'un utilisateur
     */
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

        // Garde la note de l'avis (s'il existe) synchronisée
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

    // ----------------------- AVIS -----------------------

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

    /**
     * Crée ou met à jour l'avis d'un utilisateur (1 avis max par utilisateur)
     * et met à jour sa note (utilisée pour la moyenne du cours).
     *
     * @return array l'avis enregistré
     */
    public function ajouterOuModifierAvis(
        string $userId,
        string $auteurNom,
        string $role,
        int $note,
        ?string $commentaire
    ): array {
        $note = max(1, min(5, $note));
        $now = (new \DateTime())->format('Y-m-d H:i:s');

        // Met à jour la liste des notes (moyenne)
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

    /**
     * Supprime l'avis ET la note d'un utilisateur.
     */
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

    // ----------------------------------------------------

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

    /**
     * Retourne la liste des publics cibles.
     * Si le cours est ancien (une seule valeur en base), on la renvoie dans un tableau.
     */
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
        // On vide l'ancien champ pour éviter toute incohérence
        $this->publicCible = null;
        return $this;
    }

    /**
     * Représentation texte (ex: "Étudiants en médecine, Médecins généralistes").
     * Gardé pour compatibilité avec le code existant qui lisait getPublicCible().
     */
    public function getPublicCible(): ?string
    {
        $publics = $this->getPublicsCibles();
        return empty($publics) ? null : implode(', ', $publics);
    }

    // ------------------------------------------------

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

    // ------------------- INSCRIPTIONS -------------------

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

    /**
     * Inscrit l'utilisateur au cours.
     * @return bool true si l'inscription vient d'être créée, false s'il était déjà inscrit
     */
    public function inscrire(string $userId): bool
    {
        if ($this->isInscritParUser($userId)) {
            return false;
        }
        $this->inscritsUserIds[] = $userId;
        return true;
    }

    /**
     * Désinscrit l'utilisateur (son avis et sa note sont conservés).
     * @return bool true si l'utilisateur était inscrit
     */
    public function desinscrire(string $userId): bool
    {
        if (!$this->isInscritParUser($userId)) {
            return false;
        }
        $this->inscritsUserIds = array_values(array_filter(
            $this->inscritsUserIds,
            static fn(string $id) => $id !== $userId
        ));
        return true;
    }
}