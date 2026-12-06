<?php

namespace App\Controller;

use App\Document\{Examen, InscriptionExamen, Notification, TentativeExamen, User};
use App\Repository\{ExamenRepository, InscriptionExamenRepository};
use App\Service\ExamenCorrecteur;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\{JsonResponse, Request, Response};
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/examens')]
class ExamenController extends AbstractController
{
    public function __construct(
        private readonly DocumentManager $dm,
        private readonly ExamenRepository $examenRepository,
        private readonly InscriptionExamenRepository $inscriptionRepository,
        private readonly ExamenCorrecteur $correcteur
    ) {}

    #[Route('/referentiels', name: 'api_examens_referentiels', methods: ['GET'])]
    public function referentiels(): JsonResponse
    {
        return $this->json([
            'specialites' => Examen::SPECIALITES,
            'niveaux' => Examen::NIVEAUX,
            'typesExamen' => Examen::TYPES_EXAMEN,
        ]);
    }

    #[Route('/publies', name: 'api_examens_publies', methods: ['GET'])]
    public function listPublished(Request $request): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        $examens = $this->examenRepository->findPublished(
            $request->query->get('specialite'),
            $request->query->get('niveau'),
            $request->query->get('typeExamen')
        );

        return $this->json(array_map(function (Examen $e) use ($user) {
            return $this->serializeExamenBase($e, !$this->questionsDansInstructions($e)) + [
                'inscrit' => $this->inscriptionRepository->isInscrit($e->getId(), $user->getId()),
                'isFavori' => $e->isFavoriByUser($user->getId()),
                'isTermine' => $e->isTermineByUser($user->getId()),
            ] + $this->dernierResultatUtilisateur((string) $e->getId(), (string) $user->getId(), $e->getTentativeMax());
        }, $examens));
    }

    #[Route('', name: 'api_examens_list', methods: ['GET'])]
    public function listForMedecin(): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }

        return $this->json(array_map(function (Examen $e) use ($user) {
            $estProprietaire = (string) $e->getMedecinId() === (string) $user->getId();
            $auteurNom = (!$estProprietaire && $e->getMedecinId()) ? $this->infosParticipant((string) $e->getMedecinId())['nomComplet'] : null;
            if ($auteurNom === 'Utilisateur inconnu') {
                $auteurNom = null;
            }

            $inscritsCount = ($estProprietaire && $e->getId()) ? (int) $this->dm->createQueryBuilder(InscriptionExamen::class)
                ->field('examenId')->equals((string) $e->getId())->count()->getQuery()->execute() : 0;

            $maResultat = !$estProprietaire
                ? $this->dernierResultatUtilisateur((string) $e->getId(), (string) $user->getId(), $e->getTentativeMax())
                : ['maNote' => null, 'monReussi' => null, 'monCorrigee' => false, 'monEnAttenteCorrection' => false, 'monCommentaire' => null, 'maTentativeNumero' => null, 'mesTentativesUtilisees' => 0, 'mesTentativesRestantes' => $e->getTentativeMax(), 'monMaxTentativesAtteint' => false];

            return $this->serializeExamenBase($e, $estProprietaire || !$this->questionsDansInstructions($e)) + [
                'inscritsCount' => $inscritsCount,
                'estProprietaire' => $estProprietaire,
                'auteurNom' => $auteurNom ?: null,
                'isFavori' => !$estProprietaire && $e->isFavoriByUser($user->getId()),
                'isTermine' => !$estProprietaire && $e->isTermineByUser($user->getId()),
                'inscrit' => !$estProprietaire && $this->inscriptionRepository->isInscrit($e->getId(), $user->getId()),
            ] + $maResultat;
        }, $this->examenRepository->findForMedecin($user->getId())));
    }

    #[Route('', name: 'api_examens_create', methods: ['POST'])]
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
            return $this->json(['error' => 'Titre, spécialité, niveau, type d\'examen et durée sont obligatoires'], Response::HTTP_BAD_REQUEST);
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

        $examen = (new Examen())
            ->setTitre($data['titre'])
            ->setSpecialite($data['specialite'])
            ->setNiveau($data['niveau'])
            ->setTypeExamen($data['typeExamen'])
            ->setInstructions($data['instructions'] ?? null)
            ->setDuree((int) $data['duree'])
            ->setPointsTotaux((int) ($data['pointsTotaux'] ?? 20))
            ->setPointsDePassage((int) ($data['pointsDePassage'] ?? 10))
            ->setTentativeMax((int) ($data['tentativeMax'] ?? 1))
            ->setNoteMinimaleObtenue(isset($data['noteMinimaleObtenue']) && $data['noteMinimaleObtenue'] !== '' ? (float) $data['noteMinimaleObtenue'] : null)
            ->setMeilleureNote(isset($data['meilleureNote']) && $data['meilleureNote'] !== '' ? (float) $data['meilleureNote'] : null)
            ->setMedecinId((string) $user->getId())
            ->setStatut('brouillon')
            ->setQuestions($data['questions'] ?? []);

        $this->dm->persist($examen);
        $this->notifierAdmin('nouvel_examen', 'Nouvel examen à valider', sprintf(
            '%s a soumis l\'examen « %s » (%s - %s) pour validation.',
            $this->formatMedecinLabel($user, 'Un médecin'),
            $examen->getTitre(),
            $examen->getSpecialite(),
            $examen->getNiveau()
        ));
        $this->dm->flush();

        return $this->json([
            'id' => $examen->getId(),
            'message' => 'Examen créé avec succès. Il est en attente de validation par un administrateur.',
            'statut' => $examen->getStatut(),
        ], Response::HTTP_CREATED);
    }

    #[Route('/{id}/favori', name: 'api_examens_toggle_favori', methods: ['POST'])]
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
            return $this->json(['error' => 'Cet examen ne peut pas être ajouté aux favoris'], Response::HTTP_BAD_REQUEST);
        }
        if ($examen->getMedecinId() === $user->getId()) {
            return $this->json(['error' => 'Vous ne pouvez pas ajouter votre propre examen aux favoris'], Response::HTTP_BAD_REQUEST);
        }

        $isFavori = $examen->toggleFavori($user->getId());
        $this->dm->flush();

        return $this->json(['isFavori' => $isFavori, 'message' => $isFavori ? 'Examen ajouté aux favoris.' : 'Examen retiré des favoris.']);
    }

    #[Route('/{id}/termine', name: 'api_examens_toggle_termine', methods: ['POST'])]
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
            return $this->json(['error' => 'Seul un examen publié peut être marqué comme terminé'], Response::HTTP_BAD_REQUEST);
        }
        if ((string) $examen->getMedecinId() === (string) $user->getId()) {
            return $this->json(['error' => 'Vous ne pouvez pas marquer votre propre examen comme terminé'], Response::HTTP_BAD_REQUEST);
        }
        if (!$this->inscriptionRepository->isInscrit($id, $user->getId())) {
            return $this->json(['error' => 'Vous devez être inscrit à cet examen'], Response::HTTP_FORBIDDEN);
        }

        $isTermine = $examen->toggleTermine((string) $user->getId());
        $this->dm->flush();

        return $this->json(['isTermine' => $isTermine, 'message' => $isTermine ? 'Examen marqué comme terminé.' : 'Examen remis en cours.']);
    }

    #[Route('/{id}/inscrire', name: 'api_examens_inscrire', methods: ['POST'])]
    public function inscrire(string $id): JsonResponse
    {
        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND);
        }
        if ($examen->getStatut() !== 'publié') {
            return $this->json(['error' => 'Cet examen n\'est pas encore publié'], Response::HTTP_BAD_REQUEST);
        }
        $user = $this->getUser();
        if (!$user instanceof User) {
            return $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED);
        }
        if ((string) $examen->getMedecinId() === (string) $user->getId()) {
            return $this->json(['error' => 'Vous ne pouvez pas vous inscrire à votre propre examen'], Response::HTTP_BAD_REQUEST);
        }
        if ($this->inscriptionRepository->isInscrit($id, $user->getId())) {
            return $this->json(['error' => 'Vous êtes déjà inscrit à cet examen'], Response::HTTP_BAD_REQUEST);
        }

        $inscription = (new InscriptionExamen())->setExamenId($id)->setEtudiantId($user->getId());
        $this->dm->persist($inscription);
        $this->dm->flush();

        return $this->json([
            'message' => 'Inscription réussie. Vous pouvez maintenant passer l\'examen.',
            'inscriptionId' => $inscription->getId(),
        ], Response::HTTP_CREATED);
    }

    #[Route('/{id}/inscrits', name: 'api_examens_inscrits', methods: ['GET'])]
    public function getInscrits(string $id): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez consulter les inscrits que de vos propres examens');
        if ($erreur) {
            return $erreur;
        }

        $inscriptions = $this->dm->createQueryBuilder(InscriptionExamen::class)
            ->field('examenId')->equals((string) $id)->sort('dateInscription', 'desc')->getQuery()->execute()->toArray();

        $inscritsData = array_map(function (InscriptionExamen $inscription) use ($examen) {
            $participantId = $inscription->getEtudiantId();
            $info = $this->infosParticipant($participantId ? (string) $participantId : null);

            return [
                'inscriptionId' => $inscription->getId(),
                'userId' => $participantId,
                'nomComplet' => $info['nomComplet'],
                'email' => $info['email'],
                'typeParticipant' => $info['typeParticipant'],
                'statut' => $inscription->getStatut() ?? 'inscrit',
                'isTermine' => $participantId ? $examen->isTermineByUser((string) $participantId) : false,
                'dateInscription' => method_exists($inscription, 'getDateInscription') ? $inscription->getDateInscription()?->format('Y-m-d H:i') : null,
                'dateSoumission' => method_exists($inscription, 'getDateSoumission') ? $inscription->getDateSoumission()?->format('Y-m-d H:i') : null,
            ];
        }, $inscriptions);

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'total' => count($inscritsData),
            'inscrits' => $inscritsData,
        ]);
    }

    #[Route('/{id}/notes', name: 'api_examens_notes', methods: ['GET'])]
    public function getNotes(string $id): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez consulter les notes que de vos propres examens');
        if ($erreur) {
            return $erreur;
        }

        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $id)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->sort('numero', 'asc')
            ->getQuery()->execute()->toArray();

        $inscriptions = $this->dm->createQueryBuilder(InscriptionExamen::class)
            ->field('examenId')->equals((string) $id)
            ->getQuery()->execute()->toArray();

        $parUtilisateur = [];
        $cacheInfos = [];

        foreach ($inscriptions as $ins) {
            $uid = (string) $ins->getEtudiantId();
            if ($uid === '') {
                continue;
            }
            $cacheInfos[$uid] ??= $this->infosParticipant($uid);
            $parUtilisateur[$uid] = [
                'userId' => $uid,
                'nomComplet' => $cacheInfos[$uid]['nomComplet'],
                'email' => $cacheInfos[$uid]['email'],
                'typeParticipant' => $cacheInfos[$uid]['typeParticipant'],
                'tentativesCount' => 0,
                'tentatives' => [],
                'meilleureNote' => null,
                'derniereNote' => null,
                'reussi' => false,
                'enAttenteCorrection' => false,
                'dateDerniereSoumission' => null,
            ];
        }

        foreach ($tentatives as $t) {
            $uid = (string) $t->getUserId();
            if ($uid === '') {
                continue;
            }
            if (!isset($parUtilisateur[$uid])) {
                $cacheInfos[$uid] ??= $this->infosParticipant($uid);
                $parUtilisateur[$uid] = [
                    'userId' => $uid,
                    'nomComplet' => $cacheInfos[$uid]['nomComplet'],
                    'email' => $cacheInfos[$uid]['email'],
                    'typeParticipant' => $cacheInfos[$uid]['typeParticipant'],
                    'tentativesCount' => 0,
                    'tentatives' => [],
                    'meilleureNote' => null,
                    'derniereNote' => null,
                    'reussi' => false,
                    'enAttenteCorrection' => false,
                    'dateDerniereSoumission' => null,
                ];
            }

            $note = $t->getNote();
            $enAttente = !$t->isCorrigee() && ($t->isEnAttenteCorrection() || $note === null);

            $parUtilisateur[$uid]['tentativesCount']++;
            $parUtilisateur[$uid]['tentatives'][] = [
                'tentativeId' => $t->getId(),
                'numero' => $t->getNumero(),
                'note' => $note,
                'reussi' => $t->isReussi(),
                'corrigee' => $t->isCorrigee(),
                'enAttenteCorrection' => $enAttente,
                'commentaire' => $t->getCommentaire(),
                'dateSoumission' => $t->getDateSoumission()?->format('Y-m-d H:i'),
            ];

            if ($note !== null) {
                if ($parUtilisateur[$uid]['meilleureNote'] === null || $note > $parUtilisateur[$uid]['meilleureNote']) {
                    $parUtilisateur[$uid]['meilleureNote'] = $note;
                }
                $parUtilisateur[$uid]['derniereNote'] = $note;
            }
            if ($t->isReussi()) {
                $parUtilisateur[$uid]['reussi'] = true;
            }
            if ($enAttente) {
                $parUtilisateur[$uid]['enAttenteCorrection'] = true;
            }
            $dateSoum = $t->getDateSoumission()?->format('Y-m-d H:i');
            if ($dateSoum !== null) {
                $parUtilisateur[$uid]['dateDerniereSoumission'] = $dateSoum;
            }
        }

        $liste = array_values($parUtilisateur);
        usort($liste, static function (array $a, array $b): int {
            if ($a['meilleureNote'] === null && $b['meilleureNote'] === null) {
                return strcmp($a['nomComplet'], $b['nomComplet']);
            }
            if ($a['meilleureNote'] === null) {
                return 1;
            }
            if ($b['meilleureNote'] === null) {
                return -1;
            }
            return $b['meilleureNote'] <=> $a['meilleureNote'];
        });

        $notesValides = array_values(array_filter(
            array_map(static fn(array $u) => $u['meilleureNote'], $liste),
            static fn($n) => $n !== null
        ));

        $moyenne = count($notesValides) > 0 ? round(array_sum($notesValides) / count($notesValides), 2) : null;
        $noteMin = count($notesValides) > 0 ? min($notesValides) : null;
        $noteMax = count($notesValides) > 0 ? max($notesValides) : null;
        $reussisCount = count(array_filter($liste, static fn(array $u) => $u['reussi']));

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'totalParticipants' => count($liste),
            'notesCount' => count($notesValides),
            'reussisCount' => $reussisCount,
            'moyenne' => $moyenne,
            'noteMin' => $noteMin,
            'noteMax' => $noteMax,
            'notes' => $liste,
        ]);
    }

    #[Route('/{id}/etudiant', name: 'api_examens_show_etudiant', methods: ['GET'])]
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
            return $this->json(['error' => 'Vous ne pouvez pas passer votre propre examen'], Response::HTTP_FORBIDDEN);
        }
        if (!$this->inscriptionRepository->isInscrit($id, $user->getId())) {
            return $this->json(['error' => 'Vous devez vous inscrire à cet examen avant de le consulter'], Response::HTTP_FORBIDDEN);
        }

        return $this->json($this->serializeExamenBase($examen, !$this->questionsDansInstructions($examen)));
    }

    #[Route('/{id}/demarrer', name: 'api_examens_demarrer', methods: ['POST'])]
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

        $tentative = $this->trouverTentativeEnCours($id, $userId);
        if ($tentative && $tentative->getSecondesRestantes() <= 0) {
            $this->cloturer($tentative, $examen, $questions, [], true);
            $tentative = null;
        }

        if (!$tentative) {
            $utilisees = $this->compterTentativesSoumises($id, $userId);
            if ($utilisees >= $examen->getTentativeMax()) {
                return $this->json(['error' => 'Vous avez utilisé toutes vos tentatives pour cet examen'], Response::HTTP_FORBIDDEN);
            }

            $tentative = (new TentativeExamen())
                ->setExamenId((string) $id)
                ->setUserId($userId)
                ->setNumero($utilisees + 1)
                ->setDureeSecondes(((int) $examen->getDuree()) * 60);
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

    #[Route('/{id}/soumettre', name: 'api_examens_soumettre', methods: ['POST'])]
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
            return $this->json(['error' => 'Vous devez être inscrit pour soumettre cet examen'], Response::HTTP_FORBIDDEN);
        }

        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['error' => 'Format JSON invalide'], Response::HTTP_BAD_REQUEST);
        }

        if (!isset($data['reponses']) || !is_array($data['reponses'])) {
            return $this->json(['error' => 'Les réponses sont obligatoires et doivent être envoyées sous forme d\'objet'], Response::HTTP_BAD_REQUEST);
        }
        $tentative = $this->trouverTentativeEnCours($id, $userId);
        if (!$tentative) {
            return $this->json(['error' => 'Aucune tentative en cours. Démarrez l\'examen avant de le soumettre.'], Response::HTTP_BAD_REQUEST);
        }

        $tempsEcoule = $tentative->getSecondesRestantes() <= 0;
        $depassement = (new \DateTimeImmutable())->getTimestamp() - $tentative->getDateLimite()->getTimestamp();

        return $this->json($this->cloturer(
            $tentative,
            $examen,
            $this->questionsNormalisees($examen),
            $depassement > 60 ? [] : $data['reponses'],
            $tempsEcoule
        ));
    }

    #[Route('/{id}/resultats', name: 'api_examens_resultats', methods: ['GET'])]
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

        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $id)
            ->field('userId')->equals((string) $user->getId())
            ->sort('numero', 'asc')
            ->getQuery()->execute()->toArray();

        $soumises = array_values(array_filter($tentatives, static fn(TentativeExamen $t) => $t->getStatut() === TentativeExamen::STATUT_SOUMIS));
        $enCours = current(array_filter($tentatives, static fn(TentativeExamen $t) => $t->getStatut() === TentativeExamen::STATUT_EN_COURS && $t->getSecondesRestantes() > 0));

        return $this->json([
            'tentativeMax' => $examen->getTentativeMax(),
            'tentativesUtilisees' => count($soumises),
            'tentativesRestantes' => max(0, $examen->getTentativeMax() - count($soumises)),
            'enCours' => $enCours !== false,
            'tentatives' => array_map(static fn(TentativeExamen $t) => [
                'id' => $t->getId(),
                'numero' => $t->getNumero(),
                'note' => $t->getNote(),
                'reussi' => $t->isReussi(),
                'enAttenteCorrection' => $t->isEnAttenteCorrection(),
                'corrigee' => $t->isCorrigee(),
                'commentaire' => $t->getCommentaire(),
                'tempsEcoule' => $t->isTempsEcoule(),
                'dateSoumission' => $t->getDateSoumission()?->format('Y-m-d H:i'),
            ], $soumises),
        ]);
    }

    #[Route('/{id}/soumissions', name: 'api_examens_soumissions', methods: ['GET'])]
    public function soumissions(string $id): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id);
        if ($erreur) {
            return $erreur;
        }

        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $id)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->sort('dateSoumission', 'desc')
            ->getQuery()->execute()->toArray();

        $cache = [];
        $items = array_map(function (TentativeExamen $t) use (&$cache) {
            $uid = (string) $t->getUserId();
            $cache[$uid] ??= $this->infosParticipant($uid);
            return $this->resumeTentative($t) + $cache[$uid];
        }, $tentatives);

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'total' => count($items),
            'aCorriger' => count(array_filter($items, static fn(array $i) => !$i['corrigee'] && $i['enAttenteCorrection'])),
            'soumissions' => $items,
        ]);
    }

    #[Route('/{id}/soumissions/{tentativeId}', name: 'api_examens_soumission_detail', methods: ['GET'])]
    public function soumissionDetail(string $id, string $tentativeId): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id);
        if ($erreur) {
            return $erreur;
        }
        $tentative = $this->trouverTentative($tentativeId, $id);
        if (!$tentative) {
            return $this->json(['error' => 'Soumission introuvable'], Response::HTTP_NOT_FOUND);
        }

        $reponses = $tentative->getReponses();
        $detailsParCle = [];
        foreach ($tentative->getDetails() as $d) {
            if (is_array($d) && isset($d['key'])) {
                $detailsParCle[(string) $d['key']] = $d;
            }
        }

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'soumission' => $this->resumeTentative($tentative) + $this->infosParticipant((string) $tentative->getUserId()),
            'questions' => array_map(static function (array $q) use ($reponses, $detailsParCle) {
                $d = $detailsParCle[$q['key']] ?? [];
                return [
                    'key' => $q['key'],
                    'enonce' => $q['enonce'],
                    'type' => $q['type'],
                    'options' => $q['options'],
                    'points' => $q['points'],
                    'reponse' => $reponses[$q['key']] ?? null,
                    'bonneReponse' => $q['correct'],
                    'explication' => $q['explication'],
                    'correct' => $d['correct'] ?? null,
                    'obtenus' => $d['obtenus'] ?? 0,
                    'enAttente' => (bool) ($d['enAttente'] ?? ($q['type'] === 'ouverte')),
                ];
            }, $this->questionsNormalisees($examen)),
        ]);
    }

    #[Route('/{id}/soumissions/{tentativeId}/noter', name: 'api_examens_soumission_noter', methods: ['POST'])]
    public function noter(string $id, string $tentativeId, Request $request): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id);
        if ($erreur) {
            return $erreur;
        }
        $tentative = $this->trouverTentative($tentativeId, $id);
        if (!$tentative) {
            return $this->json(['error' => 'Soumission introuvable'], Response::HTTP_NOT_FOUND);
        }

        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['error' => 'Format JSON invalide'], Response::HTTP_BAD_REQUEST);
        }

        $noteBrute = is_string($data['note'] ?? null) ? str_replace(',', '.', trim($data['note'])) : ($data['note'] ?? null);
        if ($noteBrute === null || $noteBrute === '' || !is_numeric($noteBrute)) {
            return $this->json(['error' => 'La note est obligatoire et doit être un nombre'], Response::HTTP_BAD_REQUEST);
        }

        $note = round((float) $noteBrute, 2);
        $max = (float) ($examen->getPointsTotaux() ?? 20);
        if ($note < 0 || $note > $max) {
            return $this->json(['error' => sprintf('La note doit être comprise entre 0 et %s', $this->formatNombre($max))], Response::HTTP_BAD_REQUEST);
        }

        $commentaire = is_string($data['commentaire'] ?? null) ? mb_substr(trim($data['commentaire']), 0, 2000) : null;
        $user = $this->getUser();
        $reussi = $note >= (float) ($examen->getPointsDePassage() ?? 0);

        $tentative->setNote($note)
            ->setReussi($reussi)
            ->setEnAttenteCorrection(false)
            ->setCorrigee(true)
            ->setCommentaire($commentaire !== '' ? $commentaire : null)
            ->setCorrecteurId($user instanceof User ? (string) $user->getId() : null)
            ->setDateCorrection(new \DateTimeImmutable());

        $candidatId = (string) $tentative->getUserId();
        $this->inscriptionRepository->findByExamenAndEtudiant((string) $examen->getId(), $candidatId)?->setStatut('corrigé');
        $this->recalculerStatsExamen($examen);

        if ($candidatId !== '' && (!$user instanceof User || (string) $user->getId() !== $candidatId)) {
            $notification = (new Notification())
                ->setType('examen_note')
                ->setTitre('Examen corrigé et noté')
                ->setMessage(sprintf(
                    '%s a corrigé votre soumission (tentative n°%d) pour l\'examen « %s ». Note obtenue : %s/%s (%s).',
                    $this->formatMedecinLabel($user, 'Le médecin'),
                    $tentative->getNumero(),
                    $examen->getTitre() ?? 'Examen',
                    $this->formatNombre($note),
                    $this->formatNombre($max),
                    $reussi ? 'Réussi' : 'Échoué'
                ))
                ->setLien('/dashboard/etudiant/examens')
                ->setDestinataireUserId($candidatId);
            $this->dm->persist($notification);
        }

        $this->dm->flush();

        return $this->json([
            'message' => 'Note enregistrée',
            'soumission' => $this->resumeTentative($tentative) + $this->infosParticipant($candidatId),
        ]);
    }

    #[Route('/{id}', name: 'api_examens_show', methods: ['GET'])]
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

        $estProprietaire = (string) $examen->getMedecinId() === (string) $user->getId();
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

    #[Route('/{id}', name: 'api_examens_update', methods: ['PUT'])]
    public function update(string $id, Request $request): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez modifier que vos propres examens');
        if ($erreur) {
            return $erreur;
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
        if (array_key_exists('specialite', $data) && !in_array($data['specialite'], Examen::SPECIALITES, true)) {
            return $this->json(['error' => 'Spécialité invalide'], Response::HTTP_BAD_REQUEST);
        }
        if (array_key_exists('niveau', $data) && !in_array($data['niveau'], Examen::NIVEAUX, true)) {
            return $this->json(['error' => 'Niveau invalide'], Response::HTTP_BAD_REQUEST);
        }
        if (array_key_exists('typeExamen', $data) && !in_array($data['typeExamen'], Examen::TYPES_EXAMEN, true)) {
            return $this->json(['error' => 'Type d\'examen invalide'], Response::HTTP_BAD_REQUEST);
        }

        $pointsTotaux = array_key_exists('pointsTotaux', $data) ? (int) $data['pointsTotaux'] : (int) $examen->getPointsTotaux();
        $pointsDePassage = array_key_exists('pointsDePassage', $data) ? (int) $data['pointsDePassage'] : (int) $examen->getPointsDePassage();
        if ($pointsTotaux <= 0 || $pointsDePassage < 0 || $pointsDePassage > $pointsTotaux) {
            return $this->json(['error' => 'Les points de passage doivent être compris entre 0 et les points totaux'], Response::HTTP_BAD_REQUEST);
        }
        if (array_key_exists('tentativeMax', $data) && (int) $data['tentativeMax'] < 1) {
            return $this->json(['error' => 'Le nombre de tentatives doit être au moins 1'], Response::HTTP_BAD_REQUEST);
        }

        if (array_key_exists('titre', $data)) $examen->setTitre(trim((string) $data['titre']));
        if (array_key_exists('specialite', $data)) $examen->setSpecialite($data['specialite']);
        if (array_key_exists('niveau', $data)) $examen->setNiveau($data['niveau']);
        if (array_key_exists('typeExamen', $data)) $examen->setTypeExamen($data['typeExamen']);
        if (array_key_exists('instructions', $data)) $examen->setInstructions($data['instructions'] !== '' ? $data['instructions'] : null);
        if (array_key_exists('duree', $data)) $examen->setDuree((int) $data['duree']);
        if (array_key_exists('pointsTotaux', $data)) $examen->setPointsTotaux($pointsTotaux);
        if (array_key_exists('pointsDePassage', $data)) $examen->setPointsDePassage($pointsDePassage);
        if (array_key_exists('tentativeMax', $data)) $examen->setTentativeMax((int) $data['tentativeMax']);
        if (isset($data['questions']) && is_array($data['questions'])) $examen->setQuestions($data['questions']);

        $examen->setDateModification(new \DateTimeImmutable());

        if ($examen->getStatut() === 'publié') {
            $this->notifierAdmin('examen_modifie', 'Examen publié modifié', sprintf(
                '%s a modifié l\'examen publié « %s » (%s - %s).',
                $this->formatMedecinLabel($this->getUser(), 'Un médecin'),
                $examen->getTitre(),
                $examen->getSpecialite() ?? 'Général',
                $examen->getNiveau() ?? ''
            ));
        }

        $this->dm->flush();
        $questions = $examen->getQuestions();

        return $this->json([
            'message' => 'Examen modifié avec succès.',
            'examen' => $this->serializeExamenBase($examen, true, is_countable($questions) ? count($questions) : 0),
        ]);
    }

    #[Route('/{id}', name: 'api_examens_delete', methods: ['DELETE'])]
    public function delete(string $id): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez supprimer que vos propres examens');
        if ($erreur) {
            return $erreur;
        }

        $titre = $examen->getTitre();
        $etaitPublie = $examen->getStatut() === 'publié';

        $this->dm->createQueryBuilder(InscriptionExamen::class)->remove()->field('examenId')->equals((string) $id)->getQuery()->execute();
        $this->dm->remove($examen);

        if ($etaitPublie) {
            $this->notifierAdmin('examen_supprime', 'Examen publié supprimé', sprintf(
                '%s a supprimé l\'examen publié « %s ».',
                $this->formatMedecinLabel($this->getUser(), 'Un médecin'),
                $titre
            ));
        }

        $this->dm->flush();

        return $this->json(['message' => 'Examen supprimé avec succès.']);
    }

    private function serializeExamenBase(Examen $e, bool $avecInstructions = true, ?int $questionsCount = null): array
    {
        return [
            'id' => $e->getId(),
            'titre' => $e->getTitre(),
            'specialite' => $e->getSpecialite(),
            'niveau' => $e->getNiveau(),
            'typeExamen' => $e->getTypeExamen(),
            'instructions' => $avecInstructions ? $e->getInstructions() : null,
            'duree' => $e->getDuree(),
            'pointsTotaux' => $e->getPointsTotaux(),
            'pointsDePassage' => $e->getPointsDePassage(),
            'tentativeMax' => $e->getTentativeMax(),
            'noteMinimaleObtenue' => $e->getNoteMinimaleObtenue(),
            'meilleureNote' => $e->getMeilleureNote(),
            'statut' => $e->getStatut(),
            'dateCreation' => $e->getDateCreation()?->format('Y-m-d H:i'),
            'questionsCount' => $questionsCount ?? count($this->questionsNormalisees($e)),
        ];
    }

    private function formatMedecinLabel(mixed $user, string $defaut): string
    {
        if (!$user instanceof User) {
            return $defaut;
        }
        $nom = method_exists($user, 'getNomComplet')
            ? $user->getNomComplet()
            : trim(($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? ''));
        return $nom !== '' ? 'Dr. ' . $nom : ($user->getEmail() ?? $defaut);
    }

    private function notifierAdmin(string $type, string $titre, string $message): void
    {
        $this->dm->persist((new Notification())
            ->setType($type)
            ->setTitre($titre)
            ->setMessage($message)
            ->setLien('/dashboard/admin/examens')
            ->setDestinataireRole('ROLE_ADMIN'));
    }

    private function formatNombre(float $val): string
    {
        return rtrim(rtrim(number_format($val, 2, '.', ''), '0'), '.');
    }

    private function dernierResultatUtilisateur(string $examenId, string $userId, int $tentativeMax = 1): array
    {
        $utilisees = $this->compterTentativesSoumises($examenId, $userId);
        $restantes = max(0, $tentativeMax - $utilisees);

        $tentative = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals($examenId)
            ->field('userId')->equals($userId)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->sort('numero', 'desc')
            ->getQuery()->getSingleResult();

        $t = $tentative instanceof TentativeExamen ? $tentative : null;

        return [
            'maNote' => $t?->getNote(),
            'monReussi' => $t?->isReussi(),
            'monCorrigee' => $t?->isCorrigee() ?? false,
            'monEnAttenteCorrection' => $t?->isEnAttenteCorrection() ?? false,
            'monCommentaire' => $t?->getCommentaire(),
            'maTentativeNumero' => $t?->getNumero(),
            'mesTentativesUtilisees' => $utilisees,
            'mesTentativesRestantes' => $restantes,
            'monMaxTentativesAtteint' => $restantes === 0,
        ];
    }

    private function questionsDansInstructions(Examen $examen): bool
    {
        $q = $examen->getQuestions();
        return (!is_countable($q) || count($q) === 0) && trim((string) $examen->getInstructions()) !== '';
    }

    private function questionsNormalisees(Examen $examen): array
    {
        $questions = $this->correcteur->normaliser((array) $examen->getQuestions());
        return ($questions === [] && $this->questionsDansInstructions($examen))
            ? $this->correcteur->depuisInstructions($examen->getInstructions())
            : $questions;
    }

    private function examenDuMedecin(string $id, string $msgInterdit = 'Vous ne pouvez consulter que les soumissions de vos propres examens'): array
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return [null, $this->json(['error' => 'Utilisateur non authentifié'], Response::HTTP_UNAUTHORIZED)];
        }
        $examen = $this->examenRepository->find($id);
        if (!$examen) {
            return [null, $this->json(['error' => 'Examen introuvable'], Response::HTTP_NOT_FOUND)];
        }
        if ((string) $examen->getMedecinId() !== (string) $user->getId()) {
            return [null, $this->json(['error' => $msgInterdit], Response::HTTP_FORBIDDEN)];
        }
        return [$examen, null];
    }

    private function trouverTentative(string $tentativeId, string $examenId): ?TentativeExamen
    {
        try {
            $t = $this->dm->find(TentativeExamen::class, $tentativeId);
        } catch (\Throwable) {
            return null;
        }
        return ($t instanceof TentativeExamen && $t->getExamenId() === (string) $examenId && $t->getStatut() === TentativeExamen::STATUT_SOUMIS) ? $t : null;
    }

    private function resumeTentative(TentativeExamen $t): array
    {
        return [
            'tentativeId' => $t->getId(),
            'userId' => $t->getUserId(),
            'numero' => $t->getNumero(),
            'note' => $t->getNote(),
            'noteAuto' => $t->getNoteAuto(),
            'reussi' => $t->isReussi(),
            'corrigee' => $t->isCorrigee(),
            'enAttenteCorrection' => $t->isEnAttenteCorrection(),
            'tempsEcoule' => $t->isTempsEcoule(),
            'commentaire' => $t->getCommentaire(),
            'dateSoumission' => $t->getDateSoumission()?->format('Y-m-d H:i'),
            'dateCorrection' => $t->getDateCorrection()?->format('Y-m-d H:i'),
        ];
    }

    private function infosParticipant(?string $userId): array
    {
        $participant = null;
        if ($userId) {
            try {
                $participant = $this->dm->getRepository(User::class)->find($userId);
            } catch (\Throwable) {}
        }

        if (!$participant instanceof User) {
            return ['nomComplet' => 'Utilisateur inconnu', 'email' => null, 'typeParticipant' => 'Étudiant'];
        }

        $nom = method_exists($participant, 'getNomComplet')
            ? $participant->getNomComplet()
            : trim(($participant->getPrenom() ?? '') . ' ' . ($participant->getNom() ?? ''));
        $email = method_exists($participant, 'getEmail') ? $participant->getEmail() : null;
        $roles = method_exists($participant, 'getRoles') ? $participant->getRoles() : [];

        return [
            'nomComplet' => $nom !== '' ? $nom : ($email ?? 'Utilisateur'),
            'email' => $email,
            'typeParticipant' => in_array('ROLE_MEDECIN', $roles, true) ? 'Médecin' : 'Étudiant',
        ];
    }

    private function recalculerStatsExamen(Examen $examen): void
    {
        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $examen->getId())
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->getQuery()->execute();

        $min = $max = null;
        foreach ($tentatives as $t) {
            if (($n = $t->getNote()) !== null) {
                $min = $min === null ? $n : min($min, $n);
                $max = $max === null ? $n : max($max, $n);
            }
        }
        $examen->setNoteMinimaleObtenue($min)->setMeilleureNote($max);
    }

    private function trouverTentativeEnCours(string $examenId, string $userId): ?TentativeExamen
    {
        $t = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $examenId)
            ->field('userId')->equals($userId)
            ->field('statut')->equals(TentativeExamen::STATUT_EN_COURS)
            ->sort('dateDebut', 'desc')
            ->getQuery()->getSingleResult();

        return $t instanceof TentativeExamen ? $t : null;
    }

    private function compterTentativesSoumises(string $examenId, string $userId): int
    {
        return (int) $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $examenId)
            ->field('userId')->equals($userId)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->count()->getQuery()->execute();
    }

    private function cloturer(TentativeExamen $tentative, Examen $examen, array $questions, array $reponses, bool $tempsEcoule): array
    {
        $pointsTotaux = (float) ($examen->getPointsTotaux() ?? 20);
        $seuil = (float) ($examen->getPointsDePassage() ?? 0);
        $correction = $this->correcteur->corriger($questions, $reponses, $pointsTotaux);
        $note = $correction['note'];
        $reussi = $note !== null && $note >= $seuil;

        $tentative->setReponses($reponses)
            ->setNote($note)
            ->setNoteAuto($note)
            ->setReussi($reussi)
            ->setEnAttenteCorrection($correction['enAttente'])
            ->setTempsEcoule($tempsEcoule)
            ->setDetails($correction['details'])
            ->setStatut(TentativeExamen::STATUT_SOUMIS)
            ->setDateSoumission(new \DateTimeImmutable());

        if ($note !== null) {
            $examen->enregistrerNote($note);
        }

        $userId = (string) $tentative->getUserId();
        $this->inscriptionRepository->findByExamenAndEtudiant((string) $examen->getId(), $userId)
            ?->setStatut('soumis')
            ->setDateSoumission(new \DateTimeImmutable());

        if (!$examen->isTermineByUser($userId)) {
            $examen->toggleTermine($userId);
        }

        $medecinCreateurId = $examen->getMedecinId();
        if ($medecinCreateurId !== null && $medecinCreateurId !== '' && $medecinCreateurId !== $userId) {
            $participant = $this->infosParticipant($userId);
            $participantLabel = ($participant['typeParticipant'] === 'Médecin' ? 'Dr. ' : '') . $participant['nomComplet'];
            $statutCorrection = $correction['enAttente']
                ? 'En attente de correction manuelle.'
                : sprintf('Note automatique : %s/%s.', (string) $note, (string) $pointsTotaux);

            $this->dm->persist((new Notification())
                ->setType('examen_soumis')
                ->setTitre('Nouvelle soumission d\'examen')
                ->setMessage(sprintf(
                    '%s (%s) a soumis ses réponses pour l\'examen « %s » (tentative n°%d). %s',
                    $participantLabel,
                    $participant['typeParticipant'],
                    $examen->getTitre() ?? 'Examen',
                    $tentative->getNumero(),
                    $statutCorrection
                ))
                ->setLien('/dashboard/medecin/examens')
                ->setDestinataireUserId((string) $medecinCreateurId));
        }

        $this->dm->flush();

        $tentativeMax = $examen->getTentativeMax();
        $utilisees = $this->compterTentativesSoumises((string) $examen->getId(), $userId);
        $restantes = max(0, $tentativeMax - $utilisees);
        $maxTentativesAtteint = $restantes === 0;
        $correctionVisible = $maxTentativesAtteint || $reussi;

        $messageTentatives = $maxTentativesAtteint
            ? sprintf('Vous avez atteint le nombre maximal de tentatives (%d/%d) pour cet examen.', $utilisees, $tentativeMax)
            : sprintf('Vous n\'avez pas atteint le nombre maximal de tentatives (%d/%d). Il vous reste %d tentative%s.', $utilisees, $tentativeMax, $restantes, $restantes > 1 ? 's' : '');

        return [
            'message' => 'Examen soumis avec succès. ' . $messageTentatives,
            'messageTentatives' => $messageTentatives,
            'tentativeId' => $tentative->getId(),
            'numero' => $tentative->getNumero(),
            'note' => $note,
            'pointsTotaux' => $pointsTotaux,
            'pointsDePassage' => $seuil,
            'reussi' => $reussi,
            'enAttenteCorrection' => $correction['enAttente'],
            'tempsEcoule' => $tempsEcoule,
            'tentativeMax' => $tentativeMax,
            'tentativesUtilisees' => $utilisees,
            'tentativesRestantes' => $restantes,
            'maxTentativesAtteint' => $maxTentativesAtteint,
            'correctionVisible' => $correctionVisible,
            'details' => array_map(static function (array $d) use ($correctionVisible) {
                if (!$correctionVisible) {
                    unset($d['bonneReponse'], $d['explication']);
                }
                return $d;
            }, $correction['details']),
        ];
    }
}