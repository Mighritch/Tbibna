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
    private const NON_AUTH = 'Utilisateur non authentifié';
    private const INTROUVABLE = 'Examen introuvable';
    private const JSON_INVALIDE = 'Format JSON invalide';
    private const REFS = [
        'specialite' => [Examen::SPECIALITES, 'Spécialité invalide'],
        'niveau' => [Examen::NIVEAUX, 'Niveau invalide'],
        'typeExamen' => [Examen::TYPES_EXAMEN, 'Type d\'examen invalide'],
    ];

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
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);

        $examens = $this->examenRepository->findPublished(
            $request->query->get('specialite'),
            $request->query->get('niveau'),
            $request->query->get('typeExamen')
        );

        return $this->json(array_map(fn(Examen $e) => $this->serializeExamenBase($e, !$this->questionsDansInstructions($e)) + [
            'inscrit' => $this->inscriptionRepository->isInscrit($e->getId(), $user->getId()),
            'isFavori' => $e->isFavoriByUser($user->getId()),
            'isTermine' => $e->isTermineByUser($user->getId()),
        ] + $this->dernierResultatUtilisateur($e, (string) $user->getId()), $examens));
    }

    #[Route('', name: 'api_examens_list', methods: ['GET'])]
    public function listForMedecin(): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);

        return $this->json(array_map(function (Examen $e) use ($user) {
            $proprio = (string) $e->getMedecinId() === (string) $user->getId();
            $auteurNom = (!$proprio && $e->getMedecinId()) ? $this->infosParticipant((string) $e->getMedecinId())['nomComplet'] : null;
            if ($auteurNom === 'Utilisateur inconnu') {
                $auteurNom = null;
            }

            $inscritsCount = ($proprio && $e->getId()) ? (int) $this->dm->createQueryBuilder(InscriptionExamen::class)
                ->field('examenId')->equals((string) $e->getId())->count()->getQuery()->execute() : 0;

            $monResultat = !$proprio
                ? $this->dernierResultatUtilisateur($e, (string) $user->getId())
                : ['maNote' => null, 'monReussi' => null, 'monCorrigee' => false, 'monEnAttenteCorrection' => false, 'monCommentaire' => null, 'maTentativeNumero' => null, 'mesTentativesUtilisees' => 0, 'mesTentativesRestantes' => $e->getTentativeMax(), 'monMaxTentativesAtteint' => false, 'maCorrectionEnvoyee' => false];

            return $this->serializeExamenBase($e, $proprio || !$this->questionsDansInstructions($e)) + [
                'inscritsCount' => $inscritsCount,
                'estProprietaire' => $proprio,
                'auteurNom' => $auteurNom ?: null,
                'correctionPrete' => $proprio ? $this->examenACorrectionPrete($e) : false,
                'isFavori' => !$proprio && $e->isFavoriByUser($user->getId()),
                'isTermine' => !$proprio && $e->isTermineByUser($user->getId()),
                'inscrit' => !$proprio && $this->inscriptionRepository->isInscrit($e->getId(), $user->getId()),
            ] + $monResultat;
        }, $this->examenRepository->findForMedecin($user->getId())));
    }

    #[Route('', name: 'api_examens_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        if (($data = $this->corps($request)) === null) return $this->err(self::JSON_INVALIDE);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);

        foreach (['titre', 'duree', 'specialite', 'niveau', 'typeExamen'] as $champ) {
            if (empty($data[$champ])) return $this->err('Titre, spécialité, niveau, type d\'examen et durée sont obligatoires');
        }
        foreach (self::REFS as $cle => [$liste, $msg]) {
            if (!in_array($data[$cle], $liste, true)) return $this->err($msg);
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
            ->setNoteMinimaleObtenue($this->floatOuNull($data['noteMinimaleObtenue'] ?? null))
            ->setMeilleureNote($this->floatOuNull($data['meilleureNote'] ?? null))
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
        if (!$user instanceof User || !$user->getId()) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        if ($examen->getStatut() !== 'publié') return $this->err('Cet examen ne peut pas être ajouté aux favoris');
        if ($examen->getMedecinId() === $user->getId()) return $this->err('Vous ne pouvez pas ajouter votre propre examen aux favoris');

        $isFavori = $examen->toggleFavori($user->getId());
        $this->dm->flush();

        return $this->json(['isFavori' => $isFavori, 'message' => $isFavori ? 'Examen ajouté aux favoris.' : 'Examen retiré des favoris.']);
    }

    #[Route('/{id}/termine', name: 'api_examens_toggle_termine', methods: ['POST'])]
    public function toggleTermine(string $id): JsonResponse
    {
        $user = $this->getUser();
        if (!$user instanceof User || !$user->getId()) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        if ($examen->getStatut() !== 'publié') return $this->err('Seul un examen publié peut être marqué comme terminé');
        if ((string) $examen->getMedecinId() === (string) $user->getId()) return $this->err('Vous ne pouvez pas marquer votre propre examen comme terminé');
        if (!$this->inscriptionRepository->isInscrit($id, $user->getId())) return $this->err('Vous devez être inscrit à cet examen', Response::HTTP_FORBIDDEN);

        $isTermine = $examen->toggleTermine((string) $user->getId());
        $this->dm->flush();

        return $this->json(['isTermine' => $isTermine, 'message' => $isTermine ? 'Examen marqué comme terminé.' : 'Examen remis en cours.']);
    }

    #[Route('/{id}/inscrire', name: 'api_examens_inscrire', methods: ['POST'])]
    public function inscrire(string $id): JsonResponse
    {
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        if ($examen->getStatut() !== 'publié') return $this->err('Cet examen n\'est pas encore publié');
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        if ((string) $examen->getMedecinId() === (string) $user->getId()) return $this->err('Vous ne pouvez pas vous inscrire à votre propre examen');
        if ($this->inscriptionRepository->isInscrit($id, $user->getId())) return $this->err('Vous êtes déjà inscrit à cet examen');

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
        if ($erreur) return $erreur;

        $inscriptions = $this->dm->createQueryBuilder(InscriptionExamen::class)
            ->field('examenId')->equals((string) $id)->sort('dateInscription', 'desc')->getQuery()->execute()->toArray();

        $inscrits = array_map(function (InscriptionExamen $i) use ($examen) {
            $pid = $i->getEtudiantId();
            $info = $this->infosParticipant($pid ? (string) $pid : null);

            return [
                'inscriptionId' => $i->getId(),
                'userId' => $pid,
                'nomComplet' => $info['nomComplet'],
                'email' => $info['email'],
                'typeParticipant' => $info['typeParticipant'],
                'statut' => $i->getStatut() ?? 'inscrit',
                'isTermine' => $pid ? $examen->isTermineByUser((string) $pid) : false,
                'dateInscription' => method_exists($i, 'getDateInscription') ? $i->getDateInscription()?->format('Y-m-d H:i') : null,
                'dateSoumission' => method_exists($i, 'getDateSoumission') ? $i->getDateSoumission()?->format('Y-m-d H:i') : null,
            ];
        }, $inscriptions);

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'total' => count($inscrits),
            'inscrits' => $inscrits,
        ]);
    }

    #[Route('/{id}/notes', name: 'api_examens_notes', methods: ['GET'])]
    public function getNotes(string $id): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez consulter les notes que de vos propres examens');
        if ($erreur) return $erreur;

        $tentatives = $this->tentativesSoumises($id, 'numero', 'asc');
        $inscriptions = $this->dm->createQueryBuilder(InscriptionExamen::class)
            ->field('examenId')->equals((string) $id)->getQuery()->execute()->toArray();

        $parUtilisateur = [];
        $cache = [];
        $ligne = function (string $uid) use (&$cache, $examen): array {
            $cache[$uid] ??= $this->infosParticipant($uid);
            return [
                'userId' => $uid,
                'nomComplet' => $cache[$uid]['nomComplet'],
                'email' => $cache[$uid]['email'],
                'typeParticipant' => $cache[$uid]['typeParticipant'],
                'tentativesCount' => 0,
                'tentatives' => [],
                'meilleureNote' => null,
                'derniereNote' => null,
                'reussi' => false,
                'enAttenteCorrection' => false,
                'dateDerniereSoumission' => null,
                'maxTentativesAtteint' => false,
                'correctionEnvoyee' => $examen->isCorrectionEnvoyeeToUser($uid),
            ];
        };

        foreach ($inscriptions as $ins) {
            if (($uid = (string) $ins->getEtudiantId()) !== '') {
                $parUtilisateur[$uid] = $ligne($uid);
            }
        }

        foreach ($tentatives as $t) {
            if (($uid = (string) $t->getUserId()) === '') {
                continue;
            }
            $u = &$parUtilisateur[$uid];
            $u ??= $ligne($uid);

            $note = $t->getNote();
            $enAttente = !$t->isCorrigee() && ($t->isEnAttenteCorrection() || $note === null);
            $date = $t->getDateSoumission()?->format('Y-m-d H:i');

            $u['tentativesCount']++;
            $u['tentatives'][] = [
                'tentativeId' => $t->getId(),
                'numero' => $t->getNumero(),
                'note' => $note,
                'reussi' => $t->isReussi(),
                'corrigee' => $t->isCorrigee(),
                'enAttenteCorrection' => $enAttente,
                'commentaire' => $t->getCommentaire(),
                'dateSoumission' => $date,
            ];

            if ($note !== null) {
                if ($u['meilleureNote'] === null || $note > $u['meilleureNote']) {
                    $u['meilleureNote'] = $note;
                }
                $u['derniereNote'] = $note;
            }
            $u['reussi'] = $u['reussi'] || $t->isReussi();
            $u['enAttenteCorrection'] = $u['enAttenteCorrection'] || $enAttente;
            $u['dateDerniereSoumission'] = $date ?? $u['dateDerniereSoumission'];
            $u['maxTentativesAtteint'] = $u['tentativesCount'] >= $examen->getTentativeMax();
            unset($u);
        }

        $liste = array_values($parUtilisateur);
        usort($liste, static fn(array $a, array $b): int => match (true) {
            $a['meilleureNote'] === null && $b['meilleureNote'] === null => strcmp($a['nomComplet'], $b['nomComplet']),
            $a['meilleureNote'] === null => 1,
            $b['meilleureNote'] === null => -1,
            default => $b['meilleureNote'] <=> $a['meilleureNote'],
        });

        $notes = array_values(array_filter(array_column($liste, 'meilleureNote'), static fn($n) => $n !== null));

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeMax' => $examen->getTentativeMax(),
            'correctionPrete' => $this->examenACorrectionPrete($examen),
            'totalParticipants' => count($liste),
            'notesCount' => count($notes),
            'reussisCount' => count(array_filter($liste, static fn(array $u) => $u['reussi'])),
            'moyenne' => $notes ? round(array_sum($notes) / count($notes), 2) : null,
            'noteMin' => $notes ? min($notes) : null,
            'noteMax' => $notes ? max($notes) : null,
            'notes' => $liste,
        ]);
    }

    #[Route('/{id}/correction-modele', name: 'api_examens_get_correction_modele', methods: ['GET'])]
    public function getCorrectionModele(string $id): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez consulter la correction que de vos propres examens');
        if ($erreur) return $erreur;

        $savedMap = $examen->getCorrectionQuestions();
        $questions = array_map(static function (array $q) use ($savedMap) {
            $saved = is_array($savedMap[$q['key']] ?? null) ? $savedMap[$q['key']] : [];
            $reponseAttendue = array_key_exists('reponseAttendue', $saved) ? $saved['reponseAttendue'] : $q['correct'];
            $explication = array_key_exists('explication', $saved) ? $saved['explication'] : ($q['explication'] ?? '');

            return [
                'key' => $q['key'],
                'enonce' => $q['enonce'],
                'type' => $q['type'],
                'options' => $q['options'],
                'multiple' => (bool) ($q['multiple'] ?? false),
                'points' => $q['points'],
                'reponseAttendue' => $reponseAttendue,
                'explication' => (string) ($explication ?? ''),
            ];
        }, $this->questionsNormalisees($examen));

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'correctionGlobale' => $examen->getCorrectionGlobale() ?? '',
            'correctionPrete' => $this->examenACorrectionPrete($examen),
            'questions' => $questions,
        ]);
    }

    #[Route('/{id}/correction-modele', name: 'api_examens_save_correction_modele', methods: ['PUT'])]
    public function saveCorrectionModele(string $id, Request $request): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez modifier la correction que de vos propres examens');
        if ($erreur) return $erreur;
        if (($data = $this->corps($request)) === null) return $this->err(self::JSON_INVALIDE);

        $correctionGlobale = is_string($data['correctionGlobale'] ?? null)
            ? mb_substr(trim($data['correctionGlobale']), 0, 5000)
            : '';

        $questionsNorm = $this->questionsNormalisees($examen);
        $indexParCle = [];
        foreach ($questionsNorm as $q) {
            $indexParCle[$q['key']] = $q;
        }

        $entrees = is_array($data['questions'] ?? null) ? $data['questions'] : [];
        $mapNettoyee = [];

        foreach ($entrees as $item) {
            if (!is_array($item) || empty($item['key'])) {
                continue;
            }
            $cle = (string) $item['key'];
            if (!isset($indexParCle[$cle])) {
                continue;
            }
            $q = $indexParCle[$cle];
            $rep = $item['reponseAttendue'] ?? null;

            if ($q['type'] === 'choix') {
                if (is_array($rep)) {
                    $rep = array_values(array_map('intval', $rep));
                } elseif ($rep !== null && $rep !== '') {
                    $rep = [(int) $rep];
                } else {
                    $rep = [];
                }
            } elseif ($q['type'] === 'vf') {
                if ($rep === true || $rep === 'vrai' || $rep === 'true') {
                    $rep = 'vrai';
                } elseif ($rep === false || $rep === 'faux' || $rep === 'false') {
                    $rep = 'faux';
                } else {
                    $rep = null;
                }
            } else {
                $rep = is_string($rep) ? trim($rep) : null;
                if ($rep === '') {
                    $rep = null;
                }
            }

            $exp = is_string($item['explication'] ?? null) ? mb_substr(trim($item['explication']), 0, 3000) : '';

            $mapNettoyee[$cle] = [
                'reponseAttendue' => $rep,
                'explication' => $exp !== '' ? $exp : null,
            ];
        }

        $questionsBrutes = $examen->getQuestions();
        if (is_array($questionsBrutes) && count($questionsBrutes) > 0) {
            foreach ($questionsBrutes as $idx => &$qBrute) {
                if (!is_array($qBrute)) {
                    continue;
                }
                $cle = (string) ($qBrute['key'] ?? $qBrute['id'] ?? $idx);
                if (isset($mapNettoyee[$cle])) {
                    if ($mapNettoyee[$cle]['reponseAttendue'] !== null && $mapNettoyee[$cle]['reponseAttendue'] !== []) {
                        $qBrute['correct'] = $mapNettoyee[$cle]['reponseAttendue'];
                        $qBrute['reponseAttendue'] = $mapNettoyee[$cle]['reponseAttendue'];
                    }
                    $qBrute['explication'] = $mapNettoyee[$cle]['explication'];
                }
            }
            unset($qBrute);
            $examen->setQuestions($questionsBrutes);
        }

        $examen->setCorrectionGlobale($correctionGlobale !== '' ? $correctionGlobale : null);
        $examen->setCorrectionQuestions($mapNettoyee);
        $examen->setDateModification(new \DateTimeImmutable());

        $this->dm->flush();

        return $this->json([
            'message' => 'Correction enregistrée avec succès. Vous pouvez maintenant l\'envoyer aux participants.',
            'correctionPrete' => $this->examenACorrectionPrete($examen),
        ]);
    }

    #[Route('/{id}/participants/{userId}/envoyer-correction', name: 'api_examens_envoyer_correction', methods: ['POST'])]
    public function envoyerCorrection(string $id, string $userId): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez envoyer la correction que pour vos propres examens');
        if ($erreur) return $erreur;

        if (!$this->examenACorrectionPrete($examen)) {
            return $this->err('Veuillez d\'abord saisir et enregistrer la correction de l\'examen avant de l\'envoyer.');
        }

        $utilisees = $this->compterTentativesSoumises($id, $userId);
        $tentativeMax = $examen->getTentativeMax();

        if ($utilisees < $tentativeMax) {
            return $this->err(sprintf(
                'Ce participant n\'a pas encore terminé toutes ses tentatives (%d/%d).',
                $utilisees,
                $tentativeMax
            ));
        }

        $dejaEnvoyee = $examen->isCorrectionEnvoyeeToUser($userId);
        $examen->marquerCorrectionEnvoyeeToUser($userId);

        $participant = $this->infosParticipant($userId);
        $lien = $participant['typeParticipant'] === 'Médecin'
            ? sprintf('/dashboard/medecin/examens/%s/passer', $examen->getId())
            : sprintf('/dashboard/etudiant/examens/%s', $examen->getId());

        $user = $this->getUser();
        $this->dm->persist((new Notification())
            ->setType('correction_envoyee')
            ->setTitre('Correction de l\'examen disponible')
            ->setMessage(sprintf(
                '%s vous a envoyé la correction détaillée de l\'examen « %s ».',
                $this->formatMedecinLabel($user, 'Le médecin'),
                $examen->getTitre() ?? 'Examen'
            ))
            ->setLien($lien)
            ->setDestinataireUserId($userId));

        $this->dm->flush();

        return $this->json([
            'message' => $dejaEnvoyee ? 'Correction renvoyée avec succès.' : 'Correction envoyée avec succès au participant.',
            'correctionEnvoyee' => true,
        ]);
    }

    #[Route('/{id}/correction', name: 'api_examens_correction_participant', methods: ['GET'])]
    public function getCorrectionParticipant(string $id): JsonResponse
    {
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        $userId = (string) $user->getId();

        if (!$this->inscriptionRepository->isInscrit($id, $userId)) {
            return $this->err('Vous devez être inscrit à cet examen', Response::HTTP_FORBIDDEN);
        }

        $utilisees = $this->compterTentativesSoumises($id, $userId);
        $maxAtteint = $utilisees >= $examen->getTentativeMax();
        $envoyee = $examen->isCorrectionEnvoyeeToUser($userId);

        if (!$maxAtteint || !$envoyee) {
            return $this->err('La correction n\'a pas encore été envoyée par le médecin ou vos tentatives ne sont pas terminées.', Response::HTTP_FORBIDDEN);
        }

        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $id)
            ->field('userId')->equals($userId)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->sort('numero', 'desc')
            ->getQuery()->execute()->toArray();

        $derniere = $tentatives[0] ?? null;
        $reponses = $derniere instanceof TentativeExamen ? $derniere->getReponses() : [];
        $detailsMap = [];
        if ($derniere instanceof TentativeExamen) {
            foreach ($derniere->getDetails() as $d) {
                if (is_array($d) && isset($d['key'])) {
                    $detailsMap[(string) $d['key']] = $d;
                }
            }
        }

        $savedMap = $examen->getCorrectionQuestions();

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeNumero' => $derniere instanceof TentativeExamen ? $derniere->getNumero() : null,
            'note' => $derniere instanceof TentativeExamen ? $derniere->getNote() : null,
            'commentaire' => $derniere instanceof TentativeExamen ? $derniere->getCommentaire() : null,
            'correctionGlobale' => $examen->getCorrectionGlobale(),
            'questions' => array_map(static function (array $q) use ($reponses, $detailsMap, $savedMap) {
                $d = $detailsMap[$q['key']] ?? [];
                $saved = is_array($savedMap[$q['key']] ?? null) ? $savedMap[$q['key']] : [];
                $bonneReponse = array_key_exists('reponseAttendue', $saved) && $saved['reponseAttendue'] !== null && $saved['reponseAttendue'] !== []
                    ? $saved['reponseAttendue']
                    : $q['correct'];
                $explication = array_key_exists('explication', $saved) && $saved['explication'] !== null
                    ? $saved['explication']
                    : $q['explication'];

                return [
                    'key' => $q['key'],
                    'enonce' => $q['enonce'],
                    'type' => $q['type'],
                    'options' => $q['options'],
                    'points' => $q['points'],
                    'reponse' => $reponses[$q['key']] ?? null,
                    'bonneReponse' => $bonneReponse,
                    'explication' => $explication,
                    'correct' => $d['correct'] ?? null,
                    'obtenus' => $d['obtenus'] ?? 0,
                    'enAttente' => (bool) ($d['enAttente'] ?? ($q['type'] === 'ouverte')),
                ];
            }, $this->questionsNormalisees($examen)),
        ]);
    }

    #[Route('/{id}/etudiant', name: 'api_examens_show_etudiant', methods: ['GET'])]
    public function showForEtudiant(string $id): JsonResponse
    {
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        if ($examen->getStatut() !== 'publié') return $this->err('Cet examen n\'est pas publié', Response::HTTP_FORBIDDEN);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        if ((string) $examen->getMedecinId() === (string) $user->getId()) return $this->err('Vous ne pouvez pas passer votre propre examen', Response::HTTP_FORBIDDEN);
        if (!$this->inscriptionRepository->isInscrit($id, $user->getId())) return $this->err('Vous devez vous inscrire à cet examen avant de le consulter', Response::HTTP_FORBIDDEN);

        return $this->json($this->serializeExamenBase($examen, !$this->questionsDansInstructions($examen)));
    }

    #[Route('/{id}/demarrer', name: 'api_examens_demarrer', methods: ['POST'])]
    public function demarrer(string $id): JsonResponse
    {
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        $userId = (string) $user->getId();

        if ($examen->getStatut() !== 'publié') return $this->err('Cet examen n\'est pas publié', Response::HTTP_FORBIDDEN);
        if ((string) $examen->getMedecinId() === $userId) return $this->err('Vous ne pouvez pas passer votre propre examen', Response::HTTP_FORBIDDEN);
        if (!$this->inscriptionRepository->isInscrit($id, $userId)) return $this->err('Vous devez être inscrit pour passer cet examen', Response::HTTP_FORBIDDEN);
        if (count($questions = $this->questionsNormalisees($examen)) === 0) return $this->err('Cet examen ne contient aucune question');

        $tentative = $this->trouverTentativeEnCours($id, $userId);
        if ($tentative && $tentative->getSecondesRestantes() <= 0) {
            $this->cloturer($tentative, $examen, $questions, [], true);
            $tentative = null;
        }

        if (!$tentative) {
            $utilisees = $this->compterTentativesSoumises($id, $userId);
            if ($utilisees >= $examen->getTentativeMax()) return $this->err('Vous avez utilisé toutes vos tentatives pour cet examen', Response::HTTP_FORBIDDEN);

            $tentative = (new TentativeExamen())
                ->setExamenId($id)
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
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        $userId = (string) $user->getId();

        if (!$this->inscriptionRepository->isInscrit($id, $userId)) return $this->err('Vous devez être inscrit pour soumettre cet examen', Response::HTTP_FORBIDDEN);
        if (($data = $this->corps($request)) === null) return $this->err(self::JSON_INVALIDE);
        if (!isset($data['reponses']) || !is_array($data['reponses'])) return $this->err('Les réponses sont obligatoires et doivent être envoyées sous forme d\'objet');
        if (!$tentative = $this->trouverTentativeEnCours($id, $userId)) return $this->err('Aucune tentative en cours. Démarrez l\'examen avant de le soumettre.');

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
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);
        $userId = (string) $user->getId();

        $tentatives = $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $id)
            ->field('userId')->equals($userId)
            ->sort('numero', 'asc')
            ->getQuery()->execute()->toArray();

        $soumises = array_values(array_filter($tentatives, static fn(TentativeExamen $t) => $t->getStatut() === TentativeExamen::STATUT_SOUMIS));
        $enCours = current(array_filter($tentatives, static fn(TentativeExamen $t) => $t->getStatut() === TentativeExamen::STATUT_EN_COURS && $t->getSecondesRestantes() > 0));
        $restantes = max(0, $examen->getTentativeMax() - count($soumises));

        return $this->json([
            'tentativeMax' => $examen->getTentativeMax(),
            'tentativesUtilisees' => count($soumises),
            'tentativesRestantes' => $restantes,
            'maxTentativesAtteint' => $restantes === 0,
            'correctionEnvoyee' => $restantes === 0 && $examen->isCorrectionEnvoyeeToUser($userId),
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
        if ($erreur) return $erreur;

        $toutesSoumissions = $this->tentativesSoumises($id, 'dateSoumission', 'desc');
        $compteurParUser = [];
        foreach ($toutesSoumissions as $t) {
            $uid = (string) $t->getUserId();
            $compteurParUser[$uid] = ($compteurParUser[$uid] ?? 0) + 1;
        }

        $tentativeMax = $examen->getTentativeMax();
        $cache = [];
        $items = array_map(function (TentativeExamen $t) use (&$cache, $compteurParUser, $tentativeMax, $examen) {
            $uid = (string) $t->getUserId();
            $cache[$uid] ??= $this->infosParticipant($uid);
            $utilisees = $compteurParUser[$uid] ?? 0;
            return $this->resumeTentative($t) + $cache[$uid] + [
                'tentativesUtilisees' => $utilisees,
                'tentativeMax' => $tentativeMax,
                'maxTentativesAtteint' => $utilisees >= $tentativeMax,
                'correctionEnvoyee' => $examen->isCorrectionEnvoyeeToUser($uid),
            ];
        }, $toutesSoumissions);

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeMax' => $tentativeMax,
            'correctionPrete' => $this->examenACorrectionPrete($examen),
            'total' => count($items),
            'aCorriger' => count(array_filter($items, static fn(array $i) => !$i['corrigee'] && $i['enAttenteCorrection'])),
            'soumissions' => $items,
        ]);
    }

    #[Route('/{id}/soumissions/{tentativeId}', name: 'api_examens_soumission_detail', methods: ['GET'])]
    public function soumissionDetail(string $id, string $tentativeId): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id);
        if ($erreur) return $erreur;
        if (!$tentative = $this->trouverTentative($tentativeId, $id)) return $this->err('Soumission introuvable', Response::HTTP_NOT_FOUND);

        $uid = (string) $tentative->getUserId();
        $utilisees = $this->compterTentativesSoumises($id, $uid);
        $tentativeMax = $examen->getTentativeMax();

        $reponses = $tentative->getReponses();
        $details = [];
        foreach ($tentative->getDetails() as $d) {
            if (is_array($d) && isset($d['key'])) {
                $details[(string) $d['key']] = $d;
            }
        }

        $savedMap = $examen->getCorrectionQuestions();

        return $this->json([
            'examenId' => $examen->getId(),
            'examenTitre' => $examen->getTitre(),
            'pointsTotaux' => $examen->getPointsTotaux(),
            'pointsDePassage' => $examen->getPointsDePassage(),
            'tentativeMax' => $tentativeMax,
            'correctionPrete' => $this->examenACorrectionPrete($examen),
            'soumission' => $this->resumeTentative($tentative) + $this->infosParticipant($uid) + [
                'tentativesUtilisees' => $utilisees,
                'tentativeMax' => $tentativeMax,
                'maxTentativesAtteint' => $utilisees >= $tentativeMax,
                'correctionEnvoyee' => $examen->isCorrectionEnvoyeeToUser($uid),
            ],
            'questions' => array_map(static function (array $q) use ($reponses, $details, $savedMap) {
                $d = $details[$q['key']] ?? [];
                $saved = is_array($savedMap[$q['key']] ?? null) ? $savedMap[$q['key']] : [];
                $bonneReponse = array_key_exists('reponseAttendue', $saved) && $saved['reponseAttendue'] !== null && $saved['reponseAttendue'] !== []
                    ? $saved['reponseAttendue']
                    : $q['correct'];
                $explication = array_key_exists('explication', $saved) && $saved['explication'] !== null
                    ? $saved['explication']
                    : $q['explication'];

                return [
                    'key' => $q['key'],
                    'enonce' => $q['enonce'],
                    'type' => $q['type'],
                    'options' => $q['options'],
                    'points' => $q['points'],
                    'reponse' => $reponses[$q['key']] ?? null,
                    'bonneReponse' => $bonneReponse,
                    'explication' => $explication,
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
        if ($erreur) return $erreur;
        if (!$tentative = $this->trouverTentative($tentativeId, $id)) return $this->err('Soumission introuvable', Response::HTTP_NOT_FOUND);
        if (($data = $this->corps($request)) === null) return $this->err(self::JSON_INVALIDE);

        $noteBrute = is_string($data['note'] ?? null) ? str_replace(',', '.', trim($data['note'])) : ($data['note'] ?? null);
        if ($noteBrute === null || $noteBrute === '' || !is_numeric($noteBrute)) return $this->err('La note est obligatoire et doit être un nombre');

        $note = round((float) $noteBrute, 2);
        $max = (float) ($examen->getPointsTotaux() ?? 20);
        if ($note < 0 || $note > $max) return $this->err(sprintf('La note doit être comprise entre 0 et %s', $this->formatNombre($max)));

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
            $this->dm->persist((new Notification())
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
                ->setDestinataireUserId($candidatId));
        }

        $this->dm->flush();

        $utilisees = $this->compterTentativesSoumises($id, $candidatId);
        $tentativeMax = $examen->getTentativeMax();

        return $this->json([
            'message' => 'Note enregistrée',
            'soumission' => $this->resumeTentative($tentative) + $this->infosParticipant($candidatId) + [
                'tentativesUtilisees' => $utilisees,
                'tentativeMax' => $tentativeMax,
                'maxTentativesAtteint' => $utilisees >= $tentativeMax,
                'correctionEnvoyee' => $examen->isCorrectionEnvoyeeToUser($candidatId),
            ],
        ]);
    }

    #[Route('/{id}', name: 'api_examens_show', methods: ['GET'])]
    public function show(string $id): JsonResponse
    {
        if (!$examen = $this->examenRepository->find($id)) return $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND);
        $user = $this->getUser();
        if (!$user instanceof User) return $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED);

        $proprio = (string) $examen->getMedecinId() === (string) $user->getId();
        if (!$proprio && $examen->getStatut() !== 'publié') return $this->err('Accès refusé', Response::HTTP_FORBIDDEN);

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
            'estProprietaire' => $proprio,
            'isFavori' => !$proprio && $examen->isFavoriByUser($user->getId()),
            'isTermine' => !$proprio && $examen->isTermineByUser($user->getId()),
            'inscrit' => !$proprio && $this->inscriptionRepository->isInscrit($examen->getId(), $user->getId()),
        ]);
    }

    #[Route('/{id}', name: 'api_examens_update', methods: ['PUT'])]
    public function update(string $id, Request $request): JsonResponse
    {
        [$examen, $erreur] = $this->examenDuMedecin($id, 'Vous ne pouvez modifier que vos propres examens');
        if ($erreur) return $erreur;
        if (($data = $this->corps($request)) === null) return $this->err(self::JSON_INVALIDE);

        if (array_key_exists('titre', $data) && trim((string) $data['titre']) === '') return $this->err('Le titre est obligatoire');
        if (array_key_exists('duree', $data) && (int) $data['duree'] <= 0) return $this->err('La durée doit être supérieure à 0');
        foreach (self::REFS as $cle => [$liste, $msg]) {
            if (array_key_exists($cle, $data) && !in_array($data[$cle], $liste, true)) return $this->err($msg);
        }

        $pointsTotaux = array_key_exists('pointsTotaux', $data) ? (int) $data['pointsTotaux'] : (int) $examen->getPointsTotaux();
        $pointsDePassage = array_key_exists('pointsDePassage', $data) ? (int) $data['pointsDePassage'] : (int) $examen->getPointsDePassage();
        if ($pointsTotaux <= 0 || $pointsDePassage < 0 || $pointsDePassage > $pointsTotaux) return $this->err('Les points de passage doivent être compris entre 0 et les points totaux');
        if (array_key_exists('tentativeMax', $data) && (int) $data['tentativeMax'] < 1) return $this->err('Le nombre de tentatives doit être au moins 1');

        if (array_key_exists('titre', $data)) $examen->setTitre(trim((string) $data['titre']));
        foreach (['specialite' => 'setSpecialite', 'niveau' => 'setNiveau', 'typeExamen' => 'setTypeExamen'] as $cle => $setter) {
            if (array_key_exists($cle, $data)) $examen->$setter($data[$cle]);
        }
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
        if ($erreur) return $erreur;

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

    private function err(string $message, int $code = Response::HTTP_BAD_REQUEST): JsonResponse
    {
        return $this->json(['error' => $message], $code);
    }

    private function corps(Request $request): ?array
    {
        try {
            return $request->toArray();
        } catch (\Throwable) {
            return null;
        }
    }

    private function floatOuNull(mixed $v): ?float
    {
        return isset($v) && $v !== '' ? (float) $v : null;
    }

    private function nomDe(User $u): string
    {
        return method_exists($u, 'getNomComplet') ? $u->getNomComplet() : trim(($u->getPrenom() ?? '') . ' ' . ($u->getNom() ?? ''));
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

    private function examenACorrectionPrete(Examen $examen): bool
    {
        if ($examen->aCorrectionPrete()) {
            return true;
        }
        foreach ($this->questionsNormalisees($examen) as $q) {
            if (($q['correct'] !== null && $q['correct'] !== '' && $q['correct'] !== []) || trim((string) ($q['explication'] ?? '')) !== '') {
                return true;
            }
        }
        return false;
    }

    private function formatMedecinLabel(mixed $user, string $defaut): string
    {
        if (!$user instanceof User) return $defaut;
        $nom = $this->nomDe($user);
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

    private function dernierResultatUtilisateur(Examen $examen, string $userId): array
    {
        $examenId = (string) $examen->getId();
        $tentativeMax = $examen->getTentativeMax();
        $utilisees = $this->compterTentativesSoumises($examenId, $userId);
        $restantes = max(0, $tentativeMax - $utilisees);
        $maxAtteint = $restantes === 0;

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
            'monMaxTentativesAtteint' => $maxAtteint,
            'maCorrectionEnvoyee' => $maxAtteint && $examen->isCorrectionEnvoyeeToUser($userId),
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
        if (!$user instanceof User) return [null, $this->err(self::NON_AUTH, Response::HTTP_UNAUTHORIZED)];
        if (!$examen = $this->examenRepository->find($id)) return [null, $this->err(self::INTROUVABLE, Response::HTTP_NOT_FOUND)];
        if ((string) $examen->getMedecinId() !== (string) $user->getId()) return [null, $this->err($msgInterdit, Response::HTTP_FORBIDDEN)];
        return [$examen, null];
    }

    private function tentativesSoumises(string $examenId, string $tri, string $ordre): array
    {
        return $this->dm->createQueryBuilder(TentativeExamen::class)
            ->field('examenId')->equals((string) $examenId)
            ->field('statut')->equals(TentativeExamen::STATUT_SOUMIS)
            ->sort($tri, $ordre)
            ->getQuery()->execute()->toArray();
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

        if (!$participant instanceof User) return ['nomComplet' => 'Utilisateur inconnu', 'email' => null, 'typeParticipant' => 'Étudiant'];

        $nom = $this->nomDe($participant);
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
        $min = $max = null;
        foreach ($this->tentativesSoumises((string) $examen->getId(), 'numero', 'asc') as $t) {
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

        $createurId = $examen->getMedecinId();
        if ($createurId !== null && $createurId !== '' && $createurId !== $userId) {
            $p = $this->infosParticipant($userId);
            $this->dm->persist((new Notification())
                ->setType('examen_soumis')
                ->setTitre('Nouvelle soumission d\'examen')
                ->setMessage(sprintf(
                    '%s (%s) a soumis ses réponses pour l\'examen « %s » (tentative n°%d). %s',
                    ($p['typeParticipant'] === 'Médecin' ? 'Dr. ' : '') . $p['nomComplet'],
                    $p['typeParticipant'],
                    $examen->getTitre() ?? 'Examen',
                    $tentative->getNumero(),
                    $correction['enAttente'] ? 'En attente de correction manuelle.' : sprintf('Note automatique : %s/%s.', (string) $note, (string) $pointsTotaux)
                ))
                ->setLien('/dashboard/medecin/examens')
                ->setDestinataireUserId((string) $createurId));
        }

        $this->dm->flush();

        $tentativeMax = $examen->getTentativeMax();
        $utilisees = $this->compterTentativesSoumises((string) $examen->getId(), $userId);
        $restantes = max(0, $tentativeMax - $utilisees);
        $maxAtteint = $restantes === 0;
        $correctionVisible = $maxAtteint && $examen->isCorrectionEnvoyeeToUser($userId);

        $messageTentatives = $maxAtteint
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
            'maxTentativesAtteint' => $maxAtteint,
            'correctionEnvoyee' => $correctionVisible,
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