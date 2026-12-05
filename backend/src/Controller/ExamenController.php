<?php

namespace App\Controller;

use App\Document\Examen;
use App\Document\InscriptionExamen;
use App\Document\Notification;
use App\Document\TentativeExamen;
use App\Document\User;
use App\Repository\ExamenRepository;
use App\Repository\InscriptionExamenRepository;
use App\Service\ExamenCorrecteur;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\ExpressionLanguage\Expression;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/examens')]
class ExamenController extends AbstractController
{
    public function __construct(
        private readonly DocumentManager $dm,
        private readonly ExamenRepository $examenRepository,
        private readonly InscriptionExamenRepository $inscriptionRepository,
        private readonly ExamenCorrecteur $correcteur
    ) {}

    #[Route('/referentiels', name: 'examen_referentiels', methods: ['GET'])]
    public function referentiels(): JsonResponse
    {
        return $this->json([
            'specialites' => Examen::SPECIALITES,
            'niveaux' => Examen::NIVEAUX,
            'typesExamen' => Examen::TYPES_EXAMEN,
        ]);
    }

    #[Route('/publies', name: 'examen_list_publies', methods: ['GET'])]
    #[IsGranted('ROLE_ETUDIANT')]
    public function listPublished(Request $request): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $specialite = $request->query->get('specialite');
        $niveau = $request->query->get('niveau');
        $typeExamen = $request->query->get('typeExamen');

        $examens = $this->examenRepository->findPublished($specialite, $niveau, $typeExamen);

        $data = array_map(function (Examen $e) use ($user) {
            $inscrit = $this->inscriptionRepository->isInscrit(
                $e->getId(),
                $user->getId()
            );

            $questionsCount = count($this->questionsNormalisees($e));

            return [
                'id' => $e->getId(),
                'titre' => $e->getTitre(),
                'specialite' => $e->getSpecialite(),
                'niveau' => $e->getNiveau(),
                'typeExamen' => $e->getTypeExamen(),
                'instructions' => $this->questionsDansInstructions($e) ? null : $e->getInstructions(),
                'duree' => $e->getDuree(),
                'pointsTotaux' => $e->getPointsTotaux(),
                'pointsDePassage' => $e->getPointsDePassage(),
                'tentativeMax' => $e->getTentativeMax(),
                'noteMinimaleObtenue' => $e->getNoteMinimaleObtenue(),
                'meilleureNote' => $e->getMeilleureNote(),
                'statut' => $e->getStatut(),
                'dateCreation' => $e->getDateCreation()?->format('Y-m-d H:i'),
                'questionsCount' => $questionsCount,
                'inscrit' => $inscrit,
                'isFavori' => $e->isFavoriByUser($user->getId()),
                'isTermine' => $e->isTermineByUser($user->getId()),
            ];
        }, $examens);

        return $this->json($data);
    }

    #[Route('/{id}/favori', name: 'examen_toggle_favori', methods: ['POST'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function toggleFavori(string $id): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User || !$user->getId()) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        if ($examen->getStatut() !== 'publié') {
            return $this->json([
                'error' => 'Cet examen ne peut pas être ajouté aux favoris'
            ], Response::HTTP_BAD_REQUEST);
        }

        if ($examen->getMedecinId() === $user->getId()) {
            return $this->json([
                'error' => 'Vous ne pouvez pas ajouter votre propre examen aux favoris'
            ], Response::HTTP_BAD_REQUEST);
        }

        $isFavori = $examen->toggleFavori($user->getId());
        $this->dm->flush();

        return $this->json([
            'isFavori' => $isFavori,
            'message' => $isFavori ? 'Examen ajouté aux favoris.' : 'Examen retiré des favoris.',
        ]);
    }

    /**
     * Marquer / démarquer un examen comme terminé (étudiants et médecins).
     */
    #[Route('/{id}/termine', name: 'examen_toggle_termine', methods: ['POST'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function toggleTermine(string $id): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User || !$user->getId()) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        if ($examen->getStatut() !== 'publié') {
            return $this->json([
                'error' => 'Seul un examen publié peut être marqué comme terminé'
            ], Response::HTTP_BAD_REQUEST);
        }

        if ((string) $examen->getMedecinId() === (string) $user->getId()) {
            return $this->json([
                'error' => 'Vous ne pouvez pas marquer votre propre examen comme terminé'
            ], Response::HTTP_BAD_REQUEST);
        }

        if (!$this->inscriptionRepository->isInscrit($id, $user->getId())) {
            return $this->json([
                'error' => 'Vous devez être inscrit à cet examen'
            ], Response::HTTP_FORBIDDEN);
        }

        $isTermine = $examen->toggleTermine((string) $user->getId());
        $this->dm->flush();

        return $this->json([
            'isTermine' => $isTermine,
            'message' => $isTermine
                ? 'Examen marqué comme terminé.'
                : 'Examen remis en cours.',
        ]);
    }

    /**
     * Inscription à un examen publié : étudiants et médecins.
     */
    #[Route('/{id}/inscrire', name: 'examen_inscrire', methods: ['POST'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function inscrire(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        if ($examen->getStatut() !== 'publié') {
            return $this->json([
                'error' => 'Cet examen n\'est pas encore publié'
            ], Response::HTTP_BAD_REQUEST);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        if ((string) $examen->getMedecinId() === (string) $user->getId()) {
            return $this->json([
                'error' => 'Vous ne pouvez pas vous inscrire à votre propre examen'
            ], Response::HTTP_BAD_REQUEST);
        }

        if ($this->inscriptionRepository->isInscrit($id, $user->getId())) {
            return $this->json([
                'error' => 'Vous êtes déjà inscrit à cet examen'
            ], Response::HTTP_BAD_REQUEST);
        }

        $inscription = new InscriptionExamen();
        $inscription->setExamenId($id);
        $inscription->setEtudiantId($user->getId());

        $this->dm->persist($inscription);
        $this->dm->flush();

        return $this->json([
            'message' => 'Inscription réussie. Vous pouvez maintenant passer l\'examen.',
            'inscriptionId' => $inscription->getId(),
        ], Response::HTTP_CREATED);
    }

    /**
     * Récupère la liste des inscrits à un examen (réservé au médecin propriétaire de l'examen).
     */
    #[Route('/{id}/inscrits', name: 'examen_list_inscrits', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function getInscrits(string $id): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        if ((string) $examen->getMedecinId() !== (string) $user->getId()) {
            return $this->json(
                ['error' => 'Vous ne pouvez consulter les inscrits que de vos propres examens'],
                Response::HTTP_FORBIDDEN
            );
        }

        $inscriptions = $this->dm->createQueryBuilder(InscriptionExamen::class)
            ->field('examenId')->equals((string) $id)
            ->sort('dateInscription', 'desc')
            ->getQuery()
            ->execute()
            ->toArray();

        $userRepo = $this->dm->getRepository(User::class);

        $inscritsData = array_map(function (InscriptionExamen $inscription) use ($userRepo, $examen) {
            $participantId = $inscription->getEtudiantId();
            $participant = $participantId ? $userRepo->find($participantId) : null;

            $nomComplet = 'Utilisateur inconnu';
            $email = null;
            $typeParticipant = 'Étudiant';

            if ($participant instanceof User) {
                $nom = method_exists($participant, 'getNomComplet')
                    ? $participant->getNomComplet()
                    : trim(($participant->getPrenom() ?? '') . ' ' . ($participant->getNom() ?? ''));

                $email = method_exists($participant, 'getEmail') ? $participant->getEmail() : null;
                $nomComplet = $nom !== '' ? $nom : ($email ?? 'Utilisateur');

                $roles = method_exists($participant, 'getRoles') ? $participant->getRoles() : [];
                if (in_array('ROLE_MEDECIN', $roles, true)) {
                    $typeParticipant = 'Médecin';
                }
            }

            $dateInscription = method_exists($inscription, 'getDateInscription')
                ? $inscription->getDateInscription()?->format('Y-m-d H:i')
                : null;

            $dateSoumission = method_exists($inscription, 'getDateSoumission')
                ? $inscription->getDateSoumission()?->format('Y-m-d H:i')
                : null;

            return [
                'inscriptionId' => $inscription->getId(),
                'userId' => $participantId,
                'nomComplet' => $nomComplet,
                'email' => $email,
                'typeParticipant' => $typeParticipant,
                'statut' => $inscription->getStatut() ?? 'inscrit',
                'isTermine' => $participantId ? $examen->isTermineByUser((string) $participantId) : false,
                'dateInscription' => $dateInscription,
                'dateSoumission' => $dateSoumission,
            ];
        }, $inscriptions);

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'total' => count($inscritsData),
            'inscrits' => $inscritsData,
        ]);
    }

    /**
     * Fiche d'un examen pour le candidat (étudiant ou médecin inscrit).
     * Les questions ne sont PAS renvoyées ici : elles sont délivrées par /demarrer
     * afin que le chronomètre soit contrôlé côté serveur.
     */
    #[Route('/{id}/etudiant', name: 'examen_show_etudiant', methods: ['GET'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function showForEtudiant(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        if ($examen->getStatut() !== 'publié') {
            return $this->json(['error' => 'Cet examen n\'est pas publié'], Response::HTTP_FORBIDDEN);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        if ((string) $examen->getMedecinId() === (string) $user->getId()) {
            return $this->json([
                'error' => 'Vous ne pouvez pas passer votre propre examen'
            ], Response::HTTP_FORBIDDEN);
        }

        if (!$this->inscriptionRepository->isInscrit($id, $user->getId())) {
            return $this->json([
                'error' => 'Vous devez vous inscrire à cet examen avant de le consulter'
            ], Response::HTTP_FORBIDDEN);
        }

        return $this->json([
            'id' => $examen->getId(),
            'titre' => $examen->getTitre(),
            'specialite' => $examen->getSpecialite(),
            'niveau' => $examen->getNiveau(),
            'typeExamen' => $examen->getTypeExamen(),
            'instructions' => $this->questionsDansInstructions($examen) ? null : $examen->getInstructions(),
            'duree' => $examen->getDuree(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeMax' => $examen->getTentativeMax(),
            'noteMinimaleObtenue' => $examen->getNoteMinimaleObtenue(),
            'meilleureNote' => $examen->getMeilleureNote(),
            'statut' => $examen->getStatut(),
            'questionsCount' => count($this->questionsNormalisees($examen)),
            'dateCreation' => $examen->getDateCreation()?->format('Y-m-d H:i'),
        ]);
    }

    /**
     * Démarre (ou reprend) une tentative. Renvoie les questions sans les corrections.
     */
    #[Route('/{id}/demarrer', name: 'examen_demarrer', methods: ['POST'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function demarrer(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }
        $userId = (string) $user->getId();

        if ($examen->getStatut() !== 'publié') {
            return $this->json(['error' => 'Cet examen n\'est pas publié'], Response::HTTP_FORBIDDEN);
        }

        if ((string) $examen->getMedecinId() === $userId) {
            return $this->json(['error' => 'Vous ne pouvez pas passer votre propre examen'], Response::HTTP_FORBIDDEN);
        }

        if (!$this->inscriptionRepository->isInscrit($id, $userId)) {
            return $this->json(['error' => 'Vous devez être inscrit pour passer cet examen'], Response::HTTP_FORBIDDEN);
        }

        $questions = $this->questionsNormalisees($examen);
        if (count($questions) === 0) {
            return $this->json(['error' => 'Cet examen ne contient aucune question'], Response::HTTP_BAD_REQUEST);
        }

        // Tentative en cours ?
        $tentative = $this->trouverTentativeEnCours($id, $userId);

        // Si elle a expiré : on la clôture automatiquement (elle compte comme tentative utilisée)
        if ($tentative && $tentative->getSecondesRestantes() <= 0) {
            $this->cloturer($tentative, $examen, $questions, [], true);
            $tentative = null;
        }

        if (!$tentative) {
            $utilisees = $this->compterTentativesSoumises($id, $userId);
            if ($utilisees >= $examen->getTentativeMax()) {
                return $this->json([
                    'error' => 'Vous avez utilisé toutes vos tentatives pour cet examen'
                ], Response::HTTP_FORBIDDEN);
            }

            $tentative = new TentativeExamen();
            $tentative->setExamenId((string) $id);
            $tentative->setUserId($userId);
            $tentative->setNumero($utilisees + 1);
            $tentative->setDureeSecondes(((int) $examen->getDuree()) * 60);
            $this->dm->persist($tentative);
            $this->dm->flush();
        }

        return $this->json([
            'tentativeId' => $tentative->getId(),
            'numeroTentative' => $tentative->getNumero(),
            'tentativeMax' => $examen->getTentativeMax(),
            'dateDebut' => $tentative->getDateDebut()?->format(\DATE_ATOM),
            'secondesRestantes' => $tentative->getSecondesRestantes(),
            'questions' => $this->correcteur->pourCandidat($questions),
        ]);
    }

    /**
     * Soumet les réponses de la tentative en cours. La note est calculée côté serveur.
     */
    #[Route('/{id}/soumettre', name: 'examen_soumettre', methods: ['POST'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function soumettre(string $id, Request $request): JsonResponse
    {
        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }
        $userId = (string) $user->getId();

        if (!$this->inscriptionRepository->isInscrit($id, $userId)) {
            return $this->json([
                'error' => 'Vous devez être inscrit pour soumettre cet examen'
            ], Response::HTTP_FORBIDDEN);
        }

        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['error' => 'Format JSON invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (!isset($data['reponses']) || !is_array($data['reponses'])) {
            return $this->json([
                'error' => 'Les réponses sont obligatoires et doivent être envoyées sous forme d\'objet'
            ], Response::HTTP_BAD_REQUEST);
        }

        $tentative = $this->trouverTentativeEnCours($id, $userId);
        if (!$tentative) {
            return $this->json([
                'error' => 'Aucune tentative en cours. Démarrez l\'examen avant de le soumettre.'
            ], Response::HTTP_BAD_REQUEST);
        }

        // Tolérance de 60 s (latence réseau / soumission automatique à 0:00)
        $tempsEcoule = $tentative->getSecondesRestantes() <= 0;
        $depassement = (new \DateTimeImmutable())->getTimestamp() - $tentative->getDateLimite()->getTimestamp();
        $reponses = $depassement > 60 ? [] : $data['reponses'];

        $questions = $this->questionsNormalisees($examen);
        $resultat = $this->cloturer($tentative, $examen, $questions, $reponses, $tempsEcoule);

        return $this->json($resultat);
    }

    /**
     * Historique des tentatives de l'utilisateur pour un examen.
     */
    #[Route('/{id}/resultats', name: 'examen_resultats', methods: ['GET'])]
    #[IsGranted(new Expression("is_granted('ROLE_ETUDIANT') or is_granted('ROLE_MEDECIN')"))]
    public function resultats(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }
        $userId = (string) $user->getId();

        /** @var TentativeExamen[] $tentatives */
        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $id)
            ->field('userId')->equals($userId)
            ->sort('numero', 'asc')
            ->getQuery()
            ->execute()
            ->toArray();

        $soumises = array_values(array_filter(
            $tentatives,
            static fn(TentativeExamen $t) => $t->getStatut() === TentativeExamen::STATUT_SOUMIS
        ));
        $enCours = null;
        foreach ($tentatives as $t) {
            if ($t->getStatut() === TentativeExamen::STATUT_EN_COURS) {
                $enCours = $t;
            }
        }

        return $this->json([
            'tentativeMax' => $examen->getTentativeMax(),
            'tentativesUtilisees' => count($soumises),
            'tentativesRestantes' => max(0, $examen->getTentativeMax() - count($soumises)),
            'enCours' => $enCours !== null && $enCours->getSecondesRestantes() > 0,
            'tentatives' => array_map(static fn(TentativeExamen $t) => [
                'id' => $t->getId(),
                'numero' => $t->getNumero(),
                'note' => $t->getNote(),
                'reussi' => $t->isReussi(),
                'enAttenteCorrection' => $t->isEnAttenteCorrection(),
                'tempsEcoule' => $t->isTempsEcoule(),
                'dateSoumission' => $t->getDateSoumission()?->format('Y-m-d H:i'),
            ], $soumises),
        ]);
    }

    // ------------------------------------------------------------------
    // Helpers privés (passage d'examen)
    // ------------------------------------------------------------------

    /** Vrai si l'examen n'a pas de questions structurées : le texte des instructions tient lieu de questions. */
    private function questionsDansInstructions(Examen $examen): bool
    {
        $q = $examen->getQuestions();
        $vide = !is_countable($q) || count($q) === 0;
        return $vide && trim((string) $examen->getInstructions()) !== '';
    }

    /** Questions de l'examen, ou à défaut celles extraites du champ « instructions ». */
    private function questionsNormalisees(Examen $examen): array
    {
        $questions = $this->correcteur->normaliser((array) $examen->getQuestions());
        if ($questions === [] && $this->questionsDansInstructions($examen)) {
            return $this->correcteur->depuisInstructions($examen->getInstructions());
        }
        return $questions;
    }

    private function trouverTentativeEnCours(string $examenId, string $userId): ?TentativeExamen
    {
        $t = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $examenId)
            ->field('userId')->equals($userId)
            ->field('statut')->equals(TentativeExamen::STATUT_EN_COURS)
            ->sort('dateDebut', 'desc')
            ->getQuery()
            ->getSingleResult();

        return $t instanceof TentativeExamen ? $t : null;
    }

    private function compterTentativesSoumises(string $examenId, string $userId): int
    {
        return (int) $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $examenId)
            ->field('userId')->equals($userId)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->count()
            ->getQuery()
            ->execute();
    }

    /**
     * Corrige, enregistre la tentative et met à jour inscription / statistiques de l'examen.
     */
    private function cloturer(
        TentativeExamen $tentative,
        Examen $examen,
        array $questions,
        array $reponses,
        bool $tempsEcoule
    ): array {
        $pointsTotaux = (float) ($examen->getPointsTotaux() ?? 20);
        $seuil = (float) ($examen->getPointsDePassage() ?? 0);

        $correction = $this->correcteur->corriger($questions, $reponses, $pointsTotaux);
        $note = $correction['note']; // null si aucune question corrigeable automatiquement
        $reussi = $note !== null && $note >= $seuil;

        $tentative->setReponses($reponses);
        $tentative->setNote($note);
        $tentative->setReussi($reussi);
        $tentative->setEnAttenteCorrection($correction['enAttente']);
        $tentative->setTempsEcoule($tempsEcoule);
        $tentative->setDetails($correction['details']);
        $tentative->setStatut(TentativeExamen::STATUT_SOUMIS);
        $tentative->setDateSoumission(new \DateTimeImmutable());

        if ($note !== null) {
            $examen->enregistrerNote($note);
        }

        $userId = (string) $tentative->getUserId();

        // Inscription : statut « soumis » (utilisé par la liste des inscrits du médecin)
        $inscription = $this->inscriptionRepository->findByExamenAndEtudiant((string) $examen->getId(), $userId);
        if ($inscription) {
            $inscription->setStatut('soumis');
            $inscription->setDateSoumission(new \DateTimeImmutable());
        }

        // Marque automatiquement l'examen comme terminé (sans « toggle »)
        if (!$examen->isTermineByUser($userId)) {
            $examen->toggleTermine($userId);
        }

        $this->dm->flush();

        $utilisees = $this->compterTentativesSoumises((string) $examen->getId(), $userId);
        $restantes = max(0, $examen->getTentativeMax() - $utilisees);
        $correctionVisible = $restantes === 0 || $reussi;

        $details = array_map(static function (array $d) use ($correctionVisible) {
            if (!$correctionVisible) {
                // On ne révèle pas les bonnes réponses tant que le candidat peut encore repasser
                unset($d['bonneReponse'], $d['explication']);
            }
            return $d;
        }, $correction['details']);

        return [
            'message' => 'Examen soumis avec succès',
            'tentativeId' => $tentative->getId(),
            'numero' => $tentative->getNumero(),
            'note' => $note,
            'pointsTotaux' => $pointsTotaux,
            'pointsDePassage' => $seuil,
            'reussi' => $reussi,
            'enAttenteCorrection' => $correction['enAttente'],
            'tempsEcoule' => $tempsEcoule,
            'tentativesRestantes' => $restantes,
            'correctionVisible' => $correctionVisible,
            'details' => $details,
        ];
    }

    #[Route('', name: 'examen_list_medecin', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function listForMedecin(): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $examens = $this->examenRepository->findForMedecin($user->getId());

        $data = array_map(function (Examen $e) use ($user) {
            $questionsCount = count($this->questionsNormalisees($e));
            $estProprietaire = (string) $e->getMedecinId() === (string) $user->getId();

            $auteurNom = null;
            if (!$estProprietaire && $e->getMedecinId()) {
                $auteur = $this->dm->getRepository(User::class)->find($e->getMedecinId());
                if ($auteur instanceof User) {
                    $auteurNom = method_exists($auteur, 'getNomComplet')
                        ? $auteur->getNomComplet()
                        : trim(($auteur->getPrenom() ?? '') . ' ' . ($auteur->getNom() ?? ''));
                }
            }

            // Compter le nombre d'inscrits si le médecin est propriétaire de l'examen
            $inscritsCount = 0;
            if ($estProprietaire && $e->getId()) {
                $inscritsCount = (int) $this->dm->createQueryBuilder(InscriptionExamen::class)
                    ->field('examenId')->equals((string) $e->getId())
                    ->count()
                    ->getQuery()
                    ->execute();
            }

            return [
                'id' => $e->getId(),
                'titre' => $e->getTitre(),
                'specialite' => $e->getSpecialite(),
                'niveau' => $e->getNiveau(),
                'typeExamen' => $e->getTypeExamen(),
                'instructions' => ($estProprietaire || !$this->questionsDansInstructions($e)) ? $e->getInstructions() : null,
                'duree' => $e->getDuree(),
                'pointsTotaux' => $e->getPointsTotaux(),
                'pointsDePassage' => $e->getPointsDePassage(),
                'tentativeMax' => $e->getTentativeMax(),
                'noteMinimaleObtenue' => $e->getNoteMinimaleObtenue(),
                'meilleureNote' => $e->getMeilleureNote(),
                'statut' => $e->getStatut(),
                'dateCreation' => $e->getDateCreation()?->format('Y-m-d H:i'),
                'questionsCount' => $questionsCount,
                'inscritsCount' => $inscritsCount,
                'estProprietaire' => $estProprietaire,
                'auteurNom' => $auteurNom ?: null,
                'isFavori' => !$estProprietaire && $e->isFavoriByUser($user->getId()),
                'isTermine' => !$estProprietaire && $e->isTermineByUser($user->getId()),
                'inscrit' => !$estProprietaire && $this->inscriptionRepository->isInscrit($e->getId(), $user->getId()),
            ];
        }, $examens);

        return $this->json($data);
    }

    #[Route('', name: 'examen_create', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function create(Request $request): JsonResponse
    {
        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['error' => 'Format JSON invalide'], Response::HTTP_BAD_REQUEST);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        if (empty($data['titre']) || empty($data['duree']) || empty($data['specialite']) || empty($data['niveau']) || empty($data['typeExamen'])) {
            return $this->json([
                'error' => 'Titre, spécialité, niveau, type d\'examen et durée sont obligatoires'
            ], Response::HTTP_BAD_REQUEST);
        }

        if (!in_array($data['specialite'], Examen::SPECIALITES, true)) {
            return $this->json(['error' => 'Spécialité invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (!in_array($data['niveau'], Examen::NIVEAUX, true)) {
            return $this->json(['error' => 'Niveau invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (!in_array($data['typeExamen'], Examen::TYPES_EXAMEN, true)) {
            return $this->json(['error' => 'Type d\'examen invalide'], Response::HTTP_BAD_REQUEST);
        }

        $examen = new Examen();
        $examen->setTitre($data['titre']);
        $examen->setSpecialite($data['specialite']);
        $examen->setNiveau($data['niveau']);
        $examen->setTypeExamen($data['typeExamen']);
        $examen->setInstructions($data['instructions'] ?? null);
        $examen->setDuree((int) $data['duree']);
        $examen->setPointsTotaux((int) ($data['pointsTotaux'] ?? 20));
        $examen->setPointsDePassage((int) ($data['pointsDePassage'] ?? 10));
        $examen->setTentativeMax((int) ($data['tentativeMax'] ?? 1));
        $examen->setNoteMinimaleObtenue(
            isset($data['noteMinimaleObtenue']) && $data['noteMinimaleObtenue'] !== ''
                ? (float) $data['noteMinimaleObtenue']
                : null
        );
        $examen->setMeilleureNote(
            isset($data['meilleureNote']) && $data['meilleureNote'] !== ''
                ? (float) $data['meilleureNote']
                : null
        );
        $examen->setMedecinId((string) $user->getId());
        $examen->setStatut('brouillon');
        $examen->setQuestions($data['questions'] ?? []);

        $this->dm->persist($examen);

        $medecinNom = method_exists($user, 'getNomComplet')
            ? $user->getNomComplet()
            : trim(($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? ''));
        $auteurLabel = $medecinNom !== '' ? 'Dr. ' . $medecinNom : ($user->getEmail() ?? 'Un médecin');

        $notification = new Notification();
        $notification->setType('nouvel_examen');
        $notification->setTitre('Nouvel examen à valider');
        $notification->setMessage(sprintf(
            '%s a soumis l\'examen « %s » (%s - %s) pour validation.',
            $auteurLabel,
            $examen->getTitre(),
            $examen->getSpecialite(),
            $examen->getNiveau()
        ));
        $notification->setLien('/dashboard/admin/examens');
        $notification->setDestinataireRole('ROLE_ADMIN');

        $this->dm->persist($notification);
        $this->dm->flush();

        return $this->json([
            'id' => $examen->getId(),
            'message' => 'Examen créé avec succès. Il est en attente de validation par un administrateur.',
            'statut' => $examen->getStatut(),
        ], Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'examen_show', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function show(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $estProprietaire = $examen->getMedecinId() === $user->getId();

        if (!$estProprietaire && $examen->getStatut() !== 'publié') {
            return $this->json(['error' => 'Accès refusé'], Response::HTTP_FORBIDDEN);
        }

        return $this->json([
            'id' => $examen->getId(),
            'titre' => $examen->getTitre(),
            'specialite' => $examen->getSpecialite(),
            'niveau' => $examen->getNiveau(),
            'typeExamen' => $examen->getTypeExamen(),
            'instructions' => $examen->getInstructions(),
            'duree' => $examen->getDuree(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeMax' => $examen->getTentativeMax(),
            'noteMinimaleObtenue' => $examen->getNoteMinimaleObtenue(),
            'meilleureNote' => $examen->getMeilleureNote(),
            'statut' => $examen->getStatut(),
            'questions' => $examen->getQuestions(),
            'dateCreation' => $examen->getDateCreation()?->format('Y-m-d H:i'),
            'estProprietaire' => $estProprietaire,
            'isFavori' => !$estProprietaire && $examen->isFavoriByUser($user->getId()),
            'isTermine' => !$estProprietaire && $examen->isTermineByUser($user->getId()),
            'inscrit' => !$estProprietaire && $this->inscriptionRepository->isInscrit($examen->getId(), $user->getId()),
        ]);
    }

    /**
     * Modifier un examen (propriétaire uniquement, même après publication).
     */
    #[Route('/{id}', name: 'examen_update', methods: ['PUT', 'PATCH'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function update(string $id, Request $request): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        if ((string) $examen->getMedecinId() !== (string) $user->getId()) {
            return $this->json(
                ['error' => 'Vous ne pouvez modifier que vos propres examens'],
                Response::HTTP_FORBIDDEN
            );
        }

        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['error' => 'Format JSON invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('titre', $data) && trim((string) $data['titre']) === '') {
            return $this->json(['error' => 'Le titre est obligatoire'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('duree', $data) && (int) $data['duree'] <= 0) {
            return $this->json(['error' => 'La durée doit être supérieure à 0'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('specialite', $data)
            && !in_array($data['specialite'], Examen::SPECIALITES, true)) {
            return $this->json(['error' => 'Spécialité invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('niveau', $data)
            && !in_array($data['niveau'], Examen::NIVEAUX, true)) {
            return $this->json(['error' => 'Niveau invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('typeExamen', $data)
            && !in_array($data['typeExamen'], Examen::TYPES_EXAMEN, true)) {
            return $this->json(['error' => 'Type d\'examen invalide'], Response::HTTP_BAD_REQUEST);
        }

        $pointsTotaux = array_key_exists('pointsTotaux', $data)
            ? (int) $data['pointsTotaux']
            : (int) $examen->getPointsTotaux();
        $pointsDePassage = array_key_exists('pointsDePassage', $data)
            ? (int) $data['pointsDePassage']
            : (int) $examen->getPointsDePassage();

        if ($pointsTotaux <= 0 || $pointsDePassage < 0 || $pointsDePassage > $pointsTotaux) {
            return $this->json(
                ['error' => 'Les points de passage doivent être compris entre 0 et les points totaux'],
                Response::HTTP_BAD_REQUEST
            );
        }

        if (array_key_exists('tentativeMax', $data) && (int) $data['tentativeMax'] < 1) {
            return $this->json(['error' => 'Le nombre de tentatives doit être au moins 1'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('titre', $data)) {
            $examen->setTitre(trim((string) $data['titre']));
        }
        if (array_key_exists('specialite', $data)) {
            $examen->setSpecialite($data['specialite']);
        }
        if (array_key_exists('niveau', $data)) {
            $examen->setNiveau($data['niveau']);
        }
        if (array_key_exists('typeExamen', $data)) {
            $examen->setTypeExamen($data['typeExamen']);
        }
        if (array_key_exists('instructions', $data)) {
            $examen->setInstructions($data['instructions'] !== '' ? $data['instructions'] : null);
        }
        if (array_key_exists('duree', $data)) {
            $examen->setDuree((int) $data['duree']);
        }
        if (array_key_exists('pointsTotaux', $data)) {
            $examen->setPointsTotaux($pointsTotaux);
        }
        if (array_key_exists('pointsDePassage', $data)) {
            $examen->setPointsDePassage($pointsDePassage);
        }
        if (array_key_exists('tentativeMax', $data)) {
            $examen->setTentativeMax((int) $data['tentativeMax']);
        }
        if (isset($data['questions']) && is_array($data['questions'])) {
            $examen->setQuestions($data['questions']);
        }

        $examen->setDateModification(new \DateTimeImmutable());

        if ($examen->getStatut() === 'publié') {
            $medecinNom = method_exists($user, 'getNomComplet')
                ? $user->getNomComplet()
                : trim(($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? ''));
            $auteurLabel = $medecinNom !== '' ? 'Dr. ' . $medecinNom : ($user->getEmail() ?? 'Un médecin');

            $notification = new Notification();
            $notification->setType('examen_modifie');
            $notification->setTitre('Examen publié modifié');
            $notification->setMessage(sprintf(
                '%s a modifié l\'examen publié « %s » (%s - %s).',
                $auteurLabel,
                $examen->getTitre(),
                $examen->getSpecialite() ?? 'Général',
                $examen->getNiveau() ?? ''
            ));
            $notification->setLien('/dashboard/admin/examens');
            $notification->setDestinataireRole('ROLE_ADMIN');

            $this->dm->persist($notification);
        }

        $this->dm->flush();

        $questions = $examen->getQuestions();

        return $this->json([
            'message' => 'Examen modifié avec succès.',
            'examen' => [
                'id' => $examen->getId(),
                'titre' => $examen->getTitre(),
                'specialite' => $examen->getSpecialite(),
                'niveau' => $examen->getNiveau(),
                'typeExamen' => $examen->getTypeExamen(),
                'instructions' => $examen->getInstructions(),
                'duree' => $examen->getDuree(),
                'pointsTotaux' => $examen->getPointsTotaux(),
                'pointsDePassage' => $examen->getPointsDePassage(),
                'tentativeMax' => $examen->getTentativeMax(),
                'noteMinimaleObtenue' => $examen->getNoteMinimaleObtenue(),
                'meilleureNote' => $examen->getMeilleureNote(),
                'statut' => $examen->getStatut(),
                'dateCreation' => $examen->getDateCreation()?->format('Y-m-d H:i'),
                'questionsCount' => is_countable($questions) ? count($questions) : 0,
            ],
        ]);
    }

    /**
     * Supprimer un examen (propriétaire uniquement, même après publication).
     */
    #[Route('/{id}', name: 'examen_delete', methods: ['DELETE'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function delete(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);

        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }

        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        if ((string) $examen->getMedecinId() !== (string) $user->getId()) {
            return $this->json(
                ['error' => 'Vous ne pouvez supprimer que vos propres examens'],
                Response::HTTP_FORBIDDEN
            );
        }

        $titre = $examen->getTitre();
        $etaitPublie = $examen->getStatut() === 'publié';

        $this->dm->createQueryBuilder(InscriptionExamen::class)
            ->remove()
            ->field('examenId')->equals((string) $id)
            ->getQuery()
            ->execute();

        $this->dm->remove($examen);

        if ($etaitPublie) {
            $medecinNom = method_exists($user, 'getNomComplet')
                ? $user->getNomComplet()
                : trim(($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? ''));
            $auteurLabel = $medecinNom !== '' ? 'Dr. ' . $medecinNom : ($user->getEmail() ?? 'Un médecin');

            $notification = new Notification();
            $notification->setType('examen_supprime');
            $notification->setTitre('Examen publié supprimé');
            $notification->setMessage(sprintf(
                '%s a supprimé l\'examen publié « %s ».',
                $auteurLabel,
                $titre
            ));
            $notification->setLien('/dashboard/admin/examens');
            $notification->setDestinataireRole('ROLE_ADMIN');

            $this->dm->persist($notification);
        }

        $this->dm->flush();

        return $this->json(['message' => 'Examen supprimé avec succès.']);
    }
}