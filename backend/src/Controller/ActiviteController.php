<?php

namespace App\Controller;

use App\Document\Activite;
use App\Document\Medecin;
use App\Document\Notification;
use App\Document\SoumissionActivite;
use App\Document\User;
use App\Form\ActiviteType;
use App\Repository\ActiviteRepository;
use App\Repository\AvisActiviteRepository;
use App\Repository\EtudiantRepository;
use App\Repository\MedecinRepository;
use App\Repository\SoumissionActiviteRepository;
use App\Service\CertificatService;
use Doctrine\ODM\MongoDB\DocumentManager;
use Doctrine\ODM\MongoDB\DocumentNotFoundException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Validator\Validator\ValidatorInterface;

class ActiviteController extends AbstractController
{
    #[Route('/api/activites/accepte', name: 'activites_accepte', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function listeAcceptees(
        ActiviteRepository $activiteRepository,
        MedecinRepository $medecinRepository
    ): JsonResponse {
        $medecin = $this->getMedecinConnecte($medecinRepository);
        $medecinId = $medecin->getId();

        $activites = $activiteRepository->findBy(
            ['statut' => 'accepte'],
            ['createdAt' => 'DESC']
        );

        $data = array_map(function (Activite $a) use ($medecinId) {
            $medecinData = null;

            try {
                $medecinCreateur = $a->getMedecin();
                if ($medecinCreateur) {
                    $utilisateur = $medecinCreateur->getUtilisateur();
                    $medecinData = [
                        'id' => $medecinCreateur->getId(),
                        'nom' => $utilisateur?->getNom() ?? 'Compte',
                        'prenom' => $utilisateur?->getPrenom() ?? 'supprimé',
                    ];
                }
            } catch (DocumentNotFoundException) {
                $medecinData = null;
            }

            return $this->serializeActivite($a, $medecinData, $medecinId);
        }, $activites);

        return $this->json($data);
    }

    #[Route('/api/medecin/activites', name: 'app_activite_index', methods: ['GET', 'POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function index(
        Request $request,
        DocumentManager $dm,
        MedecinRepository $medecinRepository,
        ActiviteRepository $activiteRepository,
        ValidatorInterface $validator
    ): Response {
        $medecin = $this->getMedecinConnecte($medecinRepository);

        if ($request->isMethod('POST') && $this->isApiRequest($request)) {
            $payload = json_decode($request->getContent(), true);

            if (!$payload) {
                return $this->json([
                    'message' => 'Données JSON invalides'
                ], 400);
            }

            $activite = new Activite();
            $this->hydrateActivite($activite, $payload);
            $activite->setMedecin($medecin);
            $activite->setStatut('en_attente');

            $errors = $validator->validate($activite);

            if (count($errors) > 0) {
                $messages = [];
                foreach ($errors as $error) {
                    $messages[] = $error->getMessage();
                }
                return $this->json([
                    'message' => implode(' ', $messages)
                ], 422);
            }

            $dm->persist($activite);
            $dm->flush();

            // Notification pour les administrateurs (ne bloque jamais la création)
            $this->notifierAdmins($dm, $activite, $medecin);

            return $this->json([
                'id' => $activite->getId(),
                'lienVisio' => $activite->getLienVisio(),
                'message' => 'L\'activité a été ajoutée avec succès. Elle sera visible sur la plateforme après validation par un administrateur.'
            ], 201);
        }

        $activites = $activiteRepository->findBy(
            ['medecin' => $medecin],
            ['createdAt' => 'DESC']
        );

        if ($this->isApiRequest($request)) {
            $data = array_map(
                fn(Activite $a) => $this->serializeActivite($a),
                $activites
            );

            return $this->json($data);
        }

        return $this->render('activite/index.html.twig', [
            'activites' => $activites,
        ]);
    }

    #[Route('/api/medecin/activites/{id}', name: 'app_activite_show', methods: ['GET', 'PUT', 'DELETE'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function show(
        string $id,
        Request $request,
        DocumentManager $dm,
        MedecinRepository $medecinRepository,
        ActiviteRepository $activiteRepository,
        ValidatorInterface $validator,
        AvisActiviteRepository $avisRepository
    ): Response {
        $medecin = $this->getMedecinConnecte($medecinRepository);

        $activite = $activiteRepository->find($id);

        if (!$activite) {
            return $this->json([
                'message' => 'Activité introuvable.'
            ], 404);
        }

        if ($activite->getMedecin()?->getId() !== $medecin->getId()) {
            return $this->json([
                'message' => 'Vous n\'êtes pas autorisé à accéder à cette activité.'
            ], 403);
        }

        if ($request->isMethod('DELETE')) {
            // Supprime aussi les notes/commentaires liés à l'activité
            $avisRepository->supprimerParActivite($activite->getId());
            $dm->remove($activite);
            $dm->flush();

            return $this->json([
                'message' => 'L\'activité a été supprimée avec succès.'
            ], 200);
        }

        if ($request->isMethod('PUT') && $this->isApiRequest($request)) {
            $payload = json_decode($request->getContent(), true);

            if (!$payload) {
                return $this->json([
                    'message' => 'Données JSON invalides'
                ], 400);
            }

            $this->hydrateActivite($activite, $payload);

            // Si l'activité était refusée et est modifiée, on la repasse en attente
            if ($activite->getStatut() === 'refuse') {
                $activite->setStatut('en_attente');
                $activite->setMotifRefus(null);
            }

            $errors = $validator->validate($activite);

            if (count($errors) > 0) {
                $messages = [];
                foreach ($errors as $error) {
                    $messages[] = $error->getMessage();
                }
                return $this->json([
                    'message' => implode(' ', $messages)
                ], 422);
            }

            $dm->flush();

            return $this->json([
                'id' => $activite->getId(),
                'activite' => $this->serializeActivite($activite),
                'message' => 'L\'activité a été modifiée avec succès.'
            ], 200);
        }

        if ($this->isApiRequest($request)) {
            return $this->json($this->serializeActivite($activite));
        }

        return $this->render('activite/show.html.twig', [
            'activite' => $activite,
        ]);
    }

    #[Route('/api/medecin/activites/new', name: 'app_activite_new', methods: ['GET', 'POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function new(
        Request $request,
        DocumentManager $dm,
        MedecinRepository $medecinRepository
    ): Response {
        $medecin = $this->getMedecinConnecte($medecinRepository);

        $activite = new Activite();
        $form = $this->createForm(ActiviteType::class, $activite);
        $form->handleRequest($request);

        if ($form->isSubmitted() && $form->isValid()) {
            $activite->setMedecin($medecin);
            $activite->setStatut('en_attente');

            $dm->persist($activite);
            $dm->flush();

            $this->addFlash(
                'success',
                'L\'activité a été ajoutée avec succès. Elle sera visible après validation par un administrateur.'
            );

            return $this->redirectToRoute('app_activite_index');
        }

        return $this->render('activite/new.html.twig', [
            'form' => $form,
        ]);
    }

    // === NOUVEAU : LISTE DES ÉTUDIANTS ET MÉDECINS INSCRITS À L'ACTIVITÉ ===
    #[Route('/api/medecin/activites/{id}/participants', name: 'medecin_activite_participants', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function participants(
        string $id,
        ActiviteRepository $activiteRepository,
        MedecinRepository $medecinRepository,
        EtudiantRepository $etudiantRepository
    ): JsonResponse {
        $medecinConnecte = $this->getMedecinConnecte($medecinRepository);

        $activite = $activiteRepository->find($id);

        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        if ($activite->getMedecin()?->getId() !== $medecinConnecte->getId()) {
            return $this->json([
                'message' => 'Vous n\'êtes pas autorisé à voir les participants de cette activité.'
            ], 403);
        }

        $participantIds = $activite->getParticipants();
        $etudiants = [];
        $medecins = [];

        foreach ($participantIds as $participantId) {
            // 1. Recherche parmi les étudiants
            $etudiant = $etudiantRepository->find($participantId);
            if ($etudiant) {
                $nomComplet = 'Étudiant';
                $email = null;
                $detail = null;

                try {
                    $utilisateur = $etudiant->getUtilisateur();
                    if ($utilisateur) {
                        $prenom = method_exists($utilisateur, 'getPrenom') ? ($utilisateur->getPrenom() ?? '') : '';
                        $nom = method_exists($utilisateur, 'getNom') ? ($utilisateur->getNom() ?? '') : '';
                        $nomComplet = trim($prenom . ' ' . $nom) ?: 'Étudiant';
                        $email = method_exists($utilisateur, 'getEmail') ? $utilisateur->getEmail() : null;
                    }
                    if (method_exists($etudiant, 'getNiveau') && $etudiant->getNiveau()) {
                        $detail = $etudiant->getNiveau();
                    } elseif (method_exists($etudiant, 'getFiliere') && $etudiant->getFiliere()) {
                        $detail = $etudiant->getFiliere();
                    }
                } catch (DocumentNotFoundException) {
                    $nomComplet = 'Compte étudiant supprimé';
                }

                $etudiants[] = [
                    'id'     => $etudiant->getId(),
                    'type'   => 'etudiant',
                    'nom'    => $nomComplet,
                    'email'  => $email,
                    'detail' => $detail,
                ];
                continue;
            }

            // 2. Recherche parmi les médecins
            $medecin = $medecinRepository->find($participantId);
            if ($medecin) {
                $nomComplet = 'Médecin';
                $email = null;
                $detail = null;

                try {
                    $utilisateur = $medecin->getUtilisateur();
                    if ($utilisateur) {
                        $prenom = method_exists($utilisateur, 'getPrenom') ? ($utilisateur->getPrenom() ?? '') : '';
                        $nom = method_exists($utilisateur, 'getNom') ? ($utilisateur->getNom() ?? '') : '';
                        $nomComplet = trim($prenom . ' ' . $nom) ?: 'Médecin';
                        $email = method_exists($utilisateur, 'getEmail') ? $utilisateur->getEmail() : null;
                    }
                    if (method_exists($medecin, 'getSpecialite') && $medecin->getSpecialite()) {
                        $detail = $medecin->getSpecialite();
                    }
                } catch (DocumentNotFoundException) {
                    $nomComplet = 'Compte médecin supprimé';
                }

                $medecins[] = [
                    'id'     => $medecin->getId(),
                    'type'   => 'medecin',
                    'nom'    => 'Dr. ' . $nomComplet,
                    'email'  => $email,
                    'detail' => $detail,
                ];
            }
        }

        return $this->json([
            'activite' => [
                'id'              => $activite->getId(),
                'titre'           => $activite->getTitre(),
                'maxParticipants' => $activite->getMaxParticipants(),
            ],
            'etudiants'      => $etudiants,
            'medecins'       => $medecins,
            'totalEtudiants' => count($etudiants),
            'totalMedecins'  => count($medecins),
            'total'          => count($etudiants) + count($medecins),
        ]);
    }

    #[Route('/api/medecin/activites/{id}/soumissions', name: 'medecin_activite_soumissions', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function soumissions(
        string $id,
        ActiviteRepository $activiteRepository,
        MedecinRepository $medecinRepository,
        SoumissionActiviteRepository $soumissionRepository
    ): JsonResponse {
        $medecin = $this->getMedecinConnecte($medecinRepository);

        $activite = $activiteRepository->find($id);

        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        if ($activite->getMedecin()?->getId() !== $medecin->getId()) {
            return $this->json(['message' => 'Vous n\'êtes pas autorisé à accéder à cette activité.'], 403);
        }

        $soumissions = $soumissionRepository->findBy(
            ['activite' => $activite],
            ['createdAt' => 'DESC']
        );

        if (empty($soumissions)) {
            $soumissions = $soumissionRepository->findBy(
                ['activite' => $activite->getId()],
                ['createdAt' => 'DESC']
            );
        }

        $data = array_map(function (SoumissionActivite $s) {
            $etudiantId = null;
            $etudiantNom = 'Étudiant';

            try {
                $etudiant = $s->getEtudiant();
                $etudiantId = $etudiant?->getId();
                $utilisateur = $etudiant?->getUtilisateur();

                if ($utilisateur) {
                    $prenom = method_exists($utilisateur, 'getPrenom') ? ($utilisateur->getPrenom() ?? '') : '';
                    $nom    = method_exists($utilisateur, 'getNom')    ? ($utilisateur->getNom() ?? '')    : '';
                    $etudiantNom = trim($prenom . ' ' . $nom) ?: 'Étudiant';
                }
            } catch (DocumentNotFoundException) {
                $etudiantNom = 'Compte étudiant supprimé';
            }

            return [
                'id'                  => $s->getId(),
                'contenu'             => $s->getContenu(),
                'commentaireEtudiant' => $s->getCommentaireEtudiant(),
                'statut'              => $s->getStatut(),
                'note'                => $s->getNote(),
                'commentaireMedecin'  => $s->getCommentaireMedecin(),
                'createdAt'           => $s->getCreatedAt()?->format('c'),
                'etudiant'            => [
                    'id'  => $etudiantId,
                    'nom' => $etudiantNom,
                ],
            ];
        }, $soumissions);

        return $this->json([
            'activite' => [
                'id'    => $activite->getId(),
                'titre' => $activite->getTitre(),
            ],
            'soumissions' => $data,
            'total'       => count($data),
        ]);
    }

    #[Route('/api/medecin/soumissions/{id}/noter', name: 'medecin_soumission_noter', methods: ['PUT'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function noterSoumission(
        string $id,
        Request $request,
        DocumentManager $dm,
        MedecinRepository $medecinRepository,
        SoumissionActiviteRepository $soumissionRepository,
        CertificatService $certificatService
    ): JsonResponse {
        $medecin = $this->getMedecinConnecte($medecinRepository);

        $soumission = $soumissionRepository->find($id);

        if (!$soumission) {
            return $this->json(['message' => 'Soumission introuvable.'], 404);
        }

        $activite = $soumission->getActivite();

        if (!$activite || $activite->getMedecin()?->getId() !== $medecin->getId()) {
            return $this->json(['message' => 'Vous n\'êtes pas autorisé à noter cette soumission.'], 403);
        }

        $payload = json_decode($request->getContent(), true);

        if (!$payload) {
            return $this->json(['message' => 'Données JSON invalides'], 400);
        }

        if (array_key_exists('note', $payload)) {
            $note = $payload['note'] !== null ? (float) $payload['note'] : null;
            if ($note !== null && ($note < 0 || $note > 20)) {
                return $this->json(['message' => 'La note doit être comprise entre 0 et 20.'], 422);
            }
            $soumission->setNote($note);
        }

        if (array_key_exists('commentaireMedecin', $payload)) {
            $soumission->setCommentaireMedecin($payload['commentaireMedecin'] ?: null);
        }

        $soumission->setUpdatedAt(new \DateTimeImmutable());
        $dm->flush();

        // Certificat automatique si note >= 10/20 (généré une seule fois)
        $certificat = null;
        try {
            $certificat = $certificatService->genererSiEligible($soumission);
        } catch (\Throwable $e) {
            error_log('Génération du certificat impossible : ' . $e->getMessage());
        }

        $message = 'Note enregistrée avec succès.';
        if ($certificat) {
            $message .= ' Un certificat a été généré : l\'étudiant peut le télécharger depuis son espace.';
        }

        return $this->json([
            'message' => $message,
            'note'    => $soumission->getNote(),
            'commentaireMedecin' => $soumission->getCommentaireMedecin(),
            'certificat' => $certificat ? [
                'id'          => $certificat->getId(),
                'numero'      => $certificat->getNumero(),
            ] : null,
        ]);
    }

    #[Route('/api/medecin/activites/{id}/favori', name: 'medecin_activite_favori', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function toggleFavori(
        string $id,
        DocumentManager $dm,
        ActiviteRepository $activiteRepository,
        MedecinRepository $medecinRepository
    ): JsonResponse {
        $medecin = $this->getMedecinConnecte($medecinRepository);
        $medecinId = $medecin->getId();

        $activite = $activiteRepository->find($id);

        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        if ($activite->getStatut() !== 'accepte') {
            return $this->json([
                'message' => 'Seules les activités acceptées peuvent être mises en favoris.'
            ], 400);
        }

        if ($activite->getMedecin()?->getId() === $medecinId) {
            return $this->json([
                'message' => 'Vous ne pouvez pas mettre vos propres activités en favoris.'
            ], 400);
        }

        $isFavori = $activite->isFavoriPar($medecinId);

        if ($isFavori) {
            $activite->removeFavori($medecinId);
            $message = 'Activité retirée des favoris.';
            $newState = false;
        } else {
            $activite->addFavori($medecinId);
            $message = 'Activité ajoutée aux favoris.';
            $newState = true;
        }

        $dm->flush();

        return $this->json([
            'message' => $message,
            'isFavori' => $newState,
            'id' => $activite->getId(),
        ]);
    }

    #[Route('/api/medecin/activites/{id}/participer', name: 'medecin_activite_participer', methods: ['POST', 'DELETE'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function participer(
        string $id,
        Request $request,
        DocumentManager $dm,
        ActiviteRepository $activiteRepository,
        MedecinRepository $medecinRepository
    ): JsonResponse {
        $medecin = $this->getMedecinConnecte($medecinRepository);
        $medecinId = $medecin->getId();

        $activite = $activiteRepository->find($id);

        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        if ($activite->getStatut() !== 'accepte') {
            return $this->json([
                'message' => 'Cette activité n\'est pas disponible pour inscription.'
            ], 403);
        }

        if ($activite->getMedecin()?->getId() === $medecinId) {
            return $this->json([
                'message' => 'Vous ne pouvez pas vous inscrire à votre propre activité.'
            ], 403);
        }

        if ($request->isMethod('POST')) {
            $max = $activite->getMaxParticipants();
            if ($max !== null && !$activite->isParticipant($medecinId) && count($activite->getParticipants()) >= $max) {
                return $this->json([
                    'message' => 'Le nombre maximum de participants pour cette activité a été atteint.'
                ], 403);
            }

            $activite->addParticipant($medecinId);
            $dm->flush();

            return $this->json([
                'message' => 'Vous êtes inscrit à cette activité.',
                'isParticipant' => true,
                'lienVisio' => $activite->getLienVisio(),
                'nbParticipants' => count($activite->getParticipants()),
            ]);
        }

        $activite->removeParticipant($medecinId);
        $dm->flush();

        return $this->json([
            'message' => 'Vous avez annulé votre inscription à cette activité.',
            'isParticipant' => false,
            'nbParticipants' => count($activite->getParticipants()),
        ]);
    }

    private function notifierAdmins(DocumentManager $dm, Activite $activite, Medecin $medecin): void
    {
        try {
            $nomMedecin = 'Un médecin';
            try {
                $u = $medecin->getUtilisateur();
                if ($u) {
                    $nom = trim(($u->getPrenom() ?? '') . ' ' . ($u->getNom() ?? ''));
                    if ($nom !== '') {
                        $nomMedecin = 'Dr. ' . $nom;
                    }
                }
            } catch (DocumentNotFoundException) {
                // on garde le libellé par défaut
            }

            $notification = new Notification();
            $notification
                ->setType('nouvelle_activite')
                ->setTitre('Nouvelle activité à valider')
                ->setMessage(sprintf('%s a ajouté l\'activité « %s ».', $nomMedecin, $activite->getTitre()))
                ->setLien('/dashboard/admin/activites')
                ->setDestinataireRole('ROLE_ADMIN');

            $dm->persist($notification);
            $dm->flush();
        } catch (\Throwable $e) {
            error_log('Notification admin impossible : ' . $e->getMessage());
        }
    }

    private function hydrateActivite(Activite $activite, array $payload): void
    {
        if (array_key_exists('titre', $payload)) {
            $activite->setTitre($payload['titre']);
        }
        if (array_key_exists('description', $payload)) {
            $activite->setDescription($payload['description']);
        }
        if (array_key_exists('instructions', $payload)) {
            $activite->setInstructions($payload['instructions']);
        }
        if (array_key_exists('objectifs', $payload)) {
            $activite->setObjectifs($payload['objectifs']);
        }
        if (array_key_exists('difficulte', $payload)) {
            $activite->setDifficulte($payload['difficulte']);
        }
        if (array_key_exists('duree', $payload)) {
            $activite->setDuree(
                $payload['duree'] !== null && $payload['duree'] !== ''
                    ? (int) $payload['duree']
                    : null
            );
        }
        if (array_key_exists('note', $payload)) {
            $activite->setNote(
                $payload['note'] !== null && $payload['note'] !== ''
                    ? (float) $payload['note']
                    : null
            );
        }
        if (array_key_exists('langue', $payload)) {
            $activite->setLangue($payload['langue']);
        }
        if (array_key_exists('categorie', $payload)) {
            $activite->setCategorie($payload['categorie']);
        }
        if (array_key_exists('mode', $payload)) {
            $activite->setMode($payload['mode']);
        }
        // Après le mode : la localisation dépend de celui-ci
        if (array_key_exists('localisation', $payload)) {
            $activite->setLocalisation($payload['localisation']);
        }
        if (array_key_exists('dateLimiteDepot', $payload)) {
            if (!empty($payload['dateLimiteDepot'])) {
                try {
                    $activite->setDateLimiteDepot(new \DateTimeImmutable($payload['dateLimiteDepot']));
                } catch (\Exception) {
                    $activite->setDateLimiteDepot(null);
                }
            } else {
                $activite->setDateLimiteDepot(null);
            }
        }
        if (array_key_exists('maxParticipants', $payload)) {
            $activite->setMaxParticipants(
                $payload['maxParticipants'] !== null && $payload['maxParticipants'] !== ''
                    ? (int) $payload['maxParticipants']
                    : null
            );
        }
        if (array_key_exists('prix', $payload)) {
            $activite->setPrix(
                $payload['prix'] !== null && $payload['prix'] !== ''
                    ? (float) $payload['prix']
                    : 0.0
            );
        }
    }

    private function serializeActivite(Activite $a, ?array $medecinData = null, ?string $medecinId = null): array
    {
        $isOwnActivite = ($medecinId !== null && $a->getMedecin()?->getId() === $medecinId);

        // Sans $medecinId, l'appel vient des routes réservées au créateur.
        // Sinon, seuls le créateur et les inscrits reçoivent le lien.
        $peutVoirLien = $medecinId === null || $isOwnActivite || $a->isParticipant($medecinId);

        $data = [
            'id'              => $a->getId(),
            'titre'           => $a->getTitre(),
            'description'     => $a->getDescription(),
            'instructions'    => $a->getInstructions(),
            'objectifs'       => $a->getObjectifs(),
            'difficulte'      => $a->getDifficulte(),
            'duree'           => $a->getDuree(),
            'note'            => $a->getNote(),
            'langue'          => $a->getLangue(),
            'categorie'       => $a->getCategorie(),
            'mode'            => $a->getMode(),
            'localisation'    => $a->getLocalisation(),
            'lienVisio'       => $peutVoirLien ? $a->getLienVisio() : null,
            'dateLimiteDepot' => $a->getDateLimiteDepot()?->format('c'),
            'motifRefus'      => $a->getMotifRefus(),
            'maxParticipants' => $a->getMaxParticipants(),
            'nbParticipants'  => count($a->getParticipants()),
            'prix'            => $a->getPrix(),
            'statut'          => $a->getStatut(),
            'createdAt'       => $a->getCreatedAt()?->format('c'),
            'isOwnActivite'   => $isOwnActivite,
        ];

        if ($medecinData !== null || $medecinId !== null) {
            $data['medecin'] = $medecinData;
            $data['isFavori'] = ($medecinId && !$isOwnActivite) ? $a->isFavoriPar($medecinId) : false;
            $data['isParticipant'] = ($medecinId && !$isOwnActivite) ? $a->isParticipant($medecinId) : false;
        }

        return $data;
    }

    private function isApiRequest(Request $request): bool
    {
        $accept = $request->headers->get('Accept', '');
        $contentType = $request->headers->get('Content-Type', '');

        return str_contains($accept, 'application/json')
            || str_contains($contentType, 'application/json')
            || $request->query->get('format') === 'json';
    }

    private function getMedecinConnecte(
        MedecinRepository $medecinRepository
    ): Medecin {
        $user = $this->getUser();

        if (!$user instanceof User) {
            throw $this->createAccessDeniedException(
                'Utilisateur non authentifié.'
            );
        }

        $medecin = $medecinRepository->findOneBy([
            'utilisateur' => $user->getId()
        ]);

        if (!$medecin) {
            throw $this->createAccessDeniedException(
                'Aucun profil médecin associé à ce compte.'
            );
        }

        return $medecin;
    }
}