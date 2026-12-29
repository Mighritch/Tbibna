<?php

namespace App\Controller;

use App\Document\Formation;
use App\Document\MessageFormation;
use App\Document\Notification;
use App\Document\User;
use App\Repository\CertificatRepository;
use App\Repository\FormationRepository;
use App\Service\CertificatService;
use App\Service\FiltreGrosMots;
use Doctrine\ODM\MongoDB\DocumentManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/formations')]
class FormationController extends AbstractController
{
    private const STATUTS = [
        Formation::STATUT_EN_ATTENTE,
        Formation::STATUT_ACCEPTEE,
        Formation::STATUT_REFUSEE,
    ];

    public function __construct(
        private DocumentManager $dm,
        private FormationRepository $repository,
        private CertificatRepository $certificatRepository,
        private CertificatService $certificatService,
        private FiltreGrosMots $filtreGrosMots,
        #[Autowire('%kernel.secret%')]
        private string $secret
    ) {}

    #[Route('', name: 'api_formations_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $formations = $this->repository->findAcceptees();

        return $this->json(array_map(fn(Formation $f) => $this->serialize($f), $formations));
    }

    #[Route('/mes-favoris', name: 'api_formations_favoris', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function favoris(): JsonResponse
    {
        $formations = $this->repository->findFavorisByUser($this->getUser()->getUserIdentifier());

        return $this->json(array_map(fn(Formation $f) => $this->serialize($f), $formations));
    }

    #[Route('/mes-inscriptions', name: 'api_formations_inscriptions', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscriptions(): JsonResponse
    {
        $formations = $this->repository->findInscriptionsByUser($this->getUser()->getUserIdentifier());

        return $this->json(array_map(fn(Formation $f) => $this->serialize($f), $formations));
    }

    #[Route('/mes-formations', name: 'api_formations_mine', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function mine(): JsonResponse
    {
        $formations = $this->repository->findByCreator($this->getUser()->getUserIdentifier());

        return $this->json(array_map(fn(Formation $f) => $this->serialize($f), $formations));
    }

    #[Route('/catalogue-medecin', name: 'api_formations_medecin_catalogue', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function catalogueMedecin(): JsonResponse
    {
        $formations = $this->repository->findForMedecin($this->getUser()->getUserIdentifier());

        return $this->json(array_map(fn(Formation $f) => $this->serialize($f), $formations));
    }

    #[Route('/admin', name: 'api_formations_admin_list', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN')]
    public function adminList(Request $request): JsonResponse
    {
        $statut = $request->query->get('statut');
        if ($statut && !in_array($statut, self::STATUTS, true)) {
            return $this->json(['error' => 'Statut invalide'], 400);
        }

        $formations = $this->repository->findForAdmin($statut ?: null);

        return $this->json(array_map(fn(Formation $f) => $this->serialize($f), $formations));
    }

    #[Route('', name: 'api_formations_create', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function create(Request $request): JsonResponse
    {
        if (!$this->isGranted('ROLE_MEDECIN') && !$this->isGranted('ROLE_ADMIN')) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $data = json_decode($request->getContent(), true);

        if (!is_array($data)) {
            return $this->json(['error' => 'Données invalides'], 400);
        }

        if (trim($data['titre'] ?? '') === '' || trim($data['description'] ?? '') === '') {
            return $this->json(['error' => 'Le titre et la description sont obligatoires'], 400);
        }

        $publicsCibles = $this->normalizePublicsCibles($data['publicCible'] ?? []);
        if (empty($publicsCibles)) {
            return $this->json(['error' => 'Veuillez sélectionner au moins un public cible valide'], 400);
        }

        $gratuit = (bool) ($data['gratuit'] ?? false);
        $capaciteMax = isset($data['capaciteMax']) && $data['capaciteMax'] !== '' && $data['capaciteMax'] !== null
            ? (int) $data['capaciteMax']
            : null;

        if ($capaciteMax !== null && $capaciteMax < 1) {
            return $this->json(['error' => 'La capacité maximale doit être supérieure ou égale à 1'], 400);
        }

        $rib = preg_replace('/\s+/', '', (string) ($data['rib'] ?? ''));
        if ($rib !== '' && !preg_match('/^\d{20}$/', $rib)) {
            return $this->json(['error' => 'Le RIB doit contenir exactement 20 chiffres'], 400);
        }

        $heureDebut = trim((string) ($data['heureDebut'] ?? '')) ?: null;
        $heureFin = trim((string) ($data['heureFin'] ?? '')) ?: null;
        $isAdmin = $this->isGranted('ROLE_ADMIN');

        $formation = new Formation();
        $formation
            ->setTitre(trim($data['titre']))
            ->setDescription(trim($data['description']))
            ->setSpecialite(trim((string) ($data['specialite'] ?? '')) ?: null)
            ->setNiveau(trim((string) ($data['niveau'] ?? '')) ?: null)
            ->setLangue(trim((string) ($data['langue'] ?? '')) ?: null)
            ->setPublicCible($publicsCibles)
            ->setProgramme(trim((string) ($data['programme'] ?? '')) ?: null)
            ->setCapaciteMax($capaciteMax)
            ->setNombreInscrits(0)
            ->setHeureDebut($heureDebut)
            ->setHeureFin($heureFin)
            ->setGratuit($gratuit)
            ->setRib($gratuit ? null : $rib)
            ->setPrix($gratuit ? 0 : (float) ($data['prix'] ?? 0))
            ->setObjectifs((string) ($data['objectifs'] ?? ''))
            ->setStatut($isAdmin ? Formation::STATUT_ACCEPTEE : Formation::STATUT_EN_ATTENTE)
            ->setMotifRefus(null)
            ->setCreatedBy($this->getUser()->getUserIdentifier());

        try {
            if (!empty($data['dateDebut'])) {
                $formation->setDateDebut(new \DateTime($data['dateDebut']));
            }
            if (!empty($data['dateFin'])) {
                $formation->setDateFin(new \DateTime($data['dateFin']));
            }
        } catch (\Exception) {
            return $this->json(['error' => 'Date invalide'], 400);
        }

        if ($formation->getDateDebut() && $formation->getDateFin()
            && $formation->getDateFin() < $formation->getDateDebut()) {
            return $this->json(['error' => 'La date de fin doit être après la date de début'], 400);
        }

        $duree = $this->calculerDuree($formation);
        if ($duree === null) {
            return $this->json(['error' => 'Renseignez les dates et les heures : la fin doit être après le début'], 400);
        }
        $formation->setDuree($duree);

        $this->dm->persist($formation);
        $this->dm->flush();

        $notification = new Notification();
        if ($isAdmin) {
            $notification
                ->setType('nouvelle_formation_admin')
                ->setTitre('Nouvelle formation ajoutée')
                ->setMessage(sprintf('La formation « %s » a été ajoutée par l\'administration.', $formation->getTitre()))
                ->setLien('/dashboard/admin/formations')
                ->setDestinataireRole('ROLE_ADMIN');

            $this->notifierPublicationFormation($formation, null);
        } else {
            $notification
                ->setType('nouvelle_formation')
                ->setTitre('Nouvelle formation soumise')
                ->setMessage(sprintf('Une nouvelle formation « %s » est en attente de validation.', $formation->getTitre()))
                ->setLien('/dashboard/admin/formations')
                ->setDestinataireRole('ROLE_ADMIN');
        }

        $this->dm->persist($notification);
        $this->dm->flush();

        return $this->json($this->serialize($formation), 201);
    }

    #[Route('/{id}', name: 'api_formations_show', methods: ['GET'])]
    public function show(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        if ($formation->getStatut() !== Formation::STATUT_ACCEPTEE && !$this->canManage($formation)) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/inscrits', name: 'api_formations_inscrits_list', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function listeInscrits(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        if (!$this->canManage($formation)) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        return $this->json([
            'formationId'    => $formation->getId(),
            'titre'          => $formation->getTitre(),
            'capaciteMax'    => $formation->getCapaciteMax(),
            'nombreInscrits' => $formation->getNombreInscrits(),
            'inscrits'       => $this->resolveInscritsDetails($formation),
        ]);
    }

    #[Route('/{id}/paiement', name: 'api_formations_confirmer_paiement', methods: ['PATCH'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function confirmerPaiement(string $id, Request $request): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        if (!$this->canManage($formation)) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $email = is_array($data) ? (string) ($data['email'] ?? '') : '';

        $paiement = $formation->getPaiementBy($email);

        if (!$formation->isInscritBy($email) || !$paiement) {
            return $this->json(['error' => 'Paiement introuvable'], 404);
        }

        if ($paiement['statut'] === Formation::PAIEMENT_PAYE) {
            return $this->json(['error' => 'Ce paiement est déjà confirmé'], 409);
        }

        $formation->changerStatutPaiement($email, Formation::PAIEMENT_PAYE);

        $participant = $this->dm->getRepository(User::class)->findOneBy(['email' => $email]);
        if ($participant) {
            $estMedecin = in_array('ROLE_MEDECIN', $participant->getRoles(), true);
            $notification = new Notification();
            $notification
                ->setType('paiement_formation_confirme')
                ->setTitre('Paiement confirmé')
                ->setMessage(sprintf('Votre paiement pour la formation « %s » a été confirmé. Vous pouvez maintenant donner votre avis et discuter dans le chat du groupe.', $formation->getTitre()))
                ->setLien($estMedecin ? '/dashboard/medecin/formations' : '/dashboard/etudiant/formations')
                ->setDestinataireUserId((string) $participant->getId());
            $this->dm->persist($notification);
        }

        $this->dm->flush();
        $this->certificatService->genererPourFormation($formation, $email);

        return $this->json(['inscrits' => $this->resolveInscritsDetails($formation)]);
    }

    #[Route('/{id}/attestation', name: 'api_formations_attestation', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function attestation(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);
        $userIdentifier = $this->getUser()->getUserIdentifier();

        if (!$formation || !$formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Inscription non trouvée'], 404);
        }

        return $this->json(['nomBeneficiaire' => $this->resolveNomComplet($userIdentifier)]);
    }

    #[Route('/{id}/billet/{reference}/{signature}', name: 'api_formations_billet', methods: ['GET'])]
    public function billet(string $id, string $reference, string $signature): Response
    {
        $formation = $this->repository->find($id);
        $paiement = null;

        if ($formation && hash_equals($this->signerBillet($id, $reference), $signature)) {
            foreach ($formation->getPaiements() as $item) {
                if (($item['reference'] ?? null) === $reference && $formation->isInscritBy($item['userEmail'] ?? null)) {
                    $paiement = $item;
                    break;
                }
            }
        }

        if (!$paiement) {
            return new Response('Billet invalide ou annulé', 404, ['Content-Type' => 'text/plain; charset=UTF-8']);
        }

        $virement = $paiement['methode'] === Formation::METHODE_VIREMENT;
        $infos = [
            'Nom' => $this->resolveNomComplet($paiement['userEmail']),
            'Formation' => $formation->getTitre(),
            'Date' => $formation->getDateDebut()?->format('d/m/Y') ?? 'non renseignée',
            'Heure' => $formation->getHeureDebut() ?? 'non renseignée',
            'Montant' => sprintf('%s DT (%s)', $paiement['montant'], $virement ? 'Virement bancaire' : 'Espèces'),
            'Référence' => $reference,
            'Paiement' => $paiement['statut'] === Formation::PAIEMENT_PAYE ? 'Confirmé' : 'À confirmer par l\'organisateur',
        ];

        $lignes = '';
        foreach ($infos as $label => $valeur) {
            $lignes .= sprintf('<dt>%s</dt><dd>%s</dd>', htmlspecialchars($label), htmlspecialchars((string) $valeur));
        }

        $html = '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Billet d\'entrée</title>'
            . '<style>body{font-family:sans-serif;max-width:420px;margin:24px auto;padding:0 16px;color:#181919}'
            . 'h1{background:#0F3D3E;color:#fff;padding:16px;border-radius:12px}dt{color:#737873;font-size:13px}'
            . 'dd{margin:0 0 12px;font-weight:600;word-break:break-word}</style></head>'
            . '<body><h1>Billet d\'entrée</h1><dl>' . $lignes . '</dl></body></html>';

        return new Response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8', 'Cache-Control' => 'no-store']);
    }

    #[Route('/{id}/favori', name: 'api_formations_toggle_favori', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function toggleFavori(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation || $formation->getStatut() !== Formation::STATUT_ACCEPTEE) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();
        $formation->toggleFavori($userIdentifier);
        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/inscription', name: 'api_formations_inscrire', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscrire(string $id, Request $request): JsonResponse
    {
        if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
            return $this->json(['error' => 'Seuls les étudiants et les médecins peuvent s\'inscrire à une formation'], 403);
        }

        $formation = $this->repository->find($id);

        if (!$formation || $formation->getStatut() !== Formation::STATUT_ACCEPTEE) {
            return $this->json(['error' => 'Formation non trouvée ou non validée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();

        if ($formation->getCreatedBy() === $userIdentifier) {
            return $this->json(['error' => 'Vous ne pouvez pas vous inscrire à votre propre formation'], 400);
        }

        if ($formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Vous êtes déjà inscrit à cette formation'], 409);
        }

        if ($formation->isComplet()) {
            return $this->json(['error' => 'Cette formation est complète'], 400);
        }

        $paiementExistant = $formation->getPaiementBy($userIdentifier);
        $dejaPaye = ($paiementExistant['statut'] ?? null) === Formation::PAIEMENT_PAYE;

        if ($formation->isPaiementRequis() && !$dejaPaye) {
            $data = json_decode($request->getContent(), true);
            $methode = is_array($data) ? ($data['methode'] ?? null) : null;

            if (!in_array($methode, Formation::METHODES_PAIEMENT, true)) {
                return $this->json(['error' => 'Veuillez choisir une méthode de paiement'], 400);
            }

            if ($methode === Formation::METHODE_VIREMENT && !$formation->getRib()) {
                return $this->json(['error' => 'Le virement n\'est pas disponible pour cette formation'], 400);
            }

            $carteDerniers4 = null;
            $carteMarque = null;
            $statutPaiement = Formation::PAIEMENT_EN_ATTENTE;

            if ($methode === Formation::METHODE_CARTE) {
                $carteDerniers4 = (string) ($data['carteDerniers4'] ?? '');
                if (!preg_match('/^\d{4}$/', $carteDerniers4)) {
                    return $this->json(['error' => 'Informations de carte invalides'], 400);
                }
                $carteMarque = mb_substr((string) ($data['carteMarque'] ?? 'Autre'), 0, 20);
                $statutPaiement = Formation::PAIEMENT_PAYE;
            }

            $formation->enregistrerPaiement(
                $userIdentifier,
                $methode,
                $statutPaiement,
                'PAY-' . strtoupper(bin2hex(random_bytes(5))),
                $carteDerniers4,
                $carteMarque
            );
        }

        $formation->inscrire($userIdentifier);

        if ($formation->getCreatedBy()) {
            $createur = $this->dm->getRepository(User::class)->findOneBy(['email' => $formation->getCreatedBy()]);
            if ($createur) {
                $notification = new Notification();
                $notification
                    ->setType('nouvelle_inscription_formation')
                    ->setTitre('Nouvelle inscription à votre formation')
                    ->setMessage(sprintf('%s s\'est inscrit(e) à votre formation « %s ».', $userIdentifier, $formation->getTitre()))
                    ->setLien('/dashboard/medecin/formations')
                    ->setDestinataireUserId((string) $createur->getId());
                $this->dm->persist($notification);
            }
        }

        $this->dm->flush();

        if ($formation->hasPaiementValide($userIdentifier)) {
            $this->certificatService->genererPourFormation($formation, $userIdentifier);
        }

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/liste-attente', name: 'api_formations_attente_rejoindre', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function rejoindreListeAttente(string $id): JsonResponse
    {
        if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
            return $this->json(['error' => 'Seuls les étudiants et les médecins peuvent rejoindre la liste d\'attente'], 403);
        }

        $formation = $this->repository->find($id);

        if (!$formation || $formation->getStatut() !== Formation::STATUT_ACCEPTEE) {
            return $this->json(['error' => 'Formation non trouvée ou non validée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();

        if ($formation->getCreatedBy() === $userIdentifier) {
            return $this->json(['error' => 'Vous ne pouvez pas vous inscrire à votre propre formation'], 400);
        }
        if ($formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Vous êtes déjà inscrit à cette formation'], 409);
        }
        if (!$formation->isComplet()) {
            return $this->json(['error' => 'Des places sont disponibles : inscrivez-vous directement'], 400);
        }
        if (!$formation->rejoindreListeAttente($userIdentifier)) {
            return $this->json(['error' => 'Vous êtes déjà sur la liste d\'attente'], 409);
        }

        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/liste-attente', name: 'api_formations_attente_quitter', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function quitterListeAttente(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        if (!$formation->quitterListeAttente($this->getUser()->getUserIdentifier())) {
            return $this->json(['error' => 'Vous n\'êtes pas sur la liste d\'attente'], 400);
        }

        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/certificat', name: 'api_formations_certificat_pdf', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function downloadCertificat(string $id): Response
    {
        if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
            return $this->json(['error' => 'Accès réservé aux étudiants et aux médecins'], 403);
        }

        $formation = $this->repository->find($id);

        if (!$formation || $formation->getStatut() !== Formation::STATUT_ACCEPTEE) {
            return $this->json(['error' => 'Formation non trouvée ou non validée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();

        if (!$formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Vous devez être inscrit(e) à cette formation pour obtenir votre certificat'], 403);
        }

        if (!$formation->hasPaiementValide($userIdentifier)) {
            return $this->json(['error' => 'Votre paiement n\'est pas encore confirmé'], 403);
        }

        $certificat = $this->certificatService->genererPourFormation($formation, $userIdentifier);
        if (!$certificat) {
            return $this->json(['error' => 'Impossible de générer le certificat'], 400);
        }

        $pdfContent = $this->certificatService->genererPdf($certificat);
        $filename = sprintf('certificat-%s.pdf', $certificat->getNumero());

        return new Response($pdfContent, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('attachment; filename="%s"', $filename),
        ]);
    }

    #[Route('/{id}/inscription', name: 'api_formations_desinscrire', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function desinscrire(string $id): JsonResponse
    {
        if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();

        if (!$formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Vous n\'êtes pas inscrit à cette formation'], 400);
        }

        $etaitComplet = $formation->isComplet();
        $formation->desinscrire($userIdentifier);
        if (($formation->getPaiementBy($userIdentifier)['statut'] ?? null) !== Formation::PAIEMENT_PAYE) {
            $formation->supprimerPaiement($userIdentifier);
        }
        if ($etaitComplet) {
            $this->notifierPlaceDisponible($formation);
        }
        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/avis', name: 'api_formations_save_avis', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function saveAvis(string $id, Request $request): JsonResponse
    {
        if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
            return $this->json(['error' => 'Seuls les étudiants et les médecins peuvent noter une formation'], 403);
        }

        $formation = $this->repository->find($id);

        if (!$formation || $formation->getStatut() !== Formation::STATUT_ACCEPTEE) {
            return $this->json(['error' => 'Formation non trouvée ou non validée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();

        if ($formation->getCreatedBy() === $userIdentifier) {
            return $this->json(['error' => 'Vous ne pouvez pas évaluer votre propre formation'], 403);
        }

        if (!$formation->hasPaiementValide($userIdentifier)) {
            return $this->json(['error' => 'Votre paiement n\'est pas encore confirmé'], 403);
        }

        if (!$formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Vous devez être inscrit(e) à cette formation pour laisser une note ou un avis'], 403);
        }

        $data = json_decode($request->getContent(), true);
        if (!is_array($data)) {
            return $this->json(['error' => 'Données invalides'], 400);
        }

        $note = isset($data['note']) ? (int) $data['note'] : 0;
        if ($note < 1 || $note > 5) {
            return $this->json(['error' => 'La note doit être comprise entre 1 et 5'], 400);
        }

        $commentaire = isset($data['commentaire']) ? trim((string) $data['commentaire']) : null;
        if ($commentaire !== null && mb_strlen($commentaire) > 1000) {
            return $this->json(['error' => 'Le commentaire ne doit pas dépasser 1000 caractères'], 400);
        }

        if ($commentaire !== null && $this->filtreGrosMots->contientGrosMot($commentaire)) {
            return $this->json(['error' => 'Votre avis contient des propos inappropriés. Veuillez le reformuler.'], 422);
        }

        $isNew = $formation->ajouterOuModifierAvis($userIdentifier, $note, $commentaire);

        if ($isNew && $formation->getCreatedBy()) {
            $createur = $this->dm->getRepository(User::class)->findOneBy(['email' => $formation->getCreatedBy()]);
            if ($createur) {
                $notification = new Notification();
                $notification
                    ->setType('nouvel_avis_formation')
                    ->setTitre('Nouvel avis sur votre formation')
                    ->setMessage(sprintf('%s a attribué %d/5 à votre formation « %s ».', $userIdentifier, $note, $formation->getTitre()))
                    ->setLien('/dashboard/medecin/formations')
                    ->setDestinataireUserId((string) $createur->getId());
                $this->dm->persist($notification);
            }
        }

        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/avis', name: 'api_formations_delete_avis', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function deleteAvis(string $id): JsonResponse
    {
        if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        $userIdentifier = $this->getUser()->getUserIdentifier();

        if (!$formation->isInscritBy($userIdentifier)) {
            return $this->json(['error' => 'Vous devez être inscrit(e) à cette formation'], 403);
        }

        if (!$formation->supprimerAvis($userIdentifier)) {
            return $this->json(['error' => 'Aucun avis trouvé à supprimer'], 404);
        }

        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/avis/signaler', name: 'api_formations_signaler_avis', methods: ['PATCH'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function signalerAvis(string $id, Request $request): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }
        if (!$this->canManage($formation)) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $email = is_array($data) ? (string) ($data['email'] ?? '') : '';
        $motif = is_array($data) ? mb_substr(trim((string) ($data['motif'] ?? '')), 0, 300) : '';

        if ($motif === '') {
            return $this->json(['error' => 'Le motif du signalement est obligatoire'], 400);
        }
        if (!$formation->signalerAvis($email, $motif)) {
            return $this->json(['error' => 'Avis introuvable ou déjà signalé'], 409);
        }

        $notification = new Notification();
        $notification
            ->setType('avis_signale')
            ->setTitre('Avis signalé')
            ->setMessage(sprintf('Un avis de %s sur la formation « %s » a été signalé. Motif : %s', $email, $formation->getTitre(), $motif))
            ->setLien('/dashboard/admin/formations')
            ->setDestinataireRole('ROLE_ADMIN');
        $this->dm->persist($notification);
        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/avis/masquer', name: 'api_formations_masquer_avis', methods: ['PATCH'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function masquerAvis(string $id, Request $request): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }
        if (!$this->canManage($formation)) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $email = is_array($data) ? (string) ($data['email'] ?? '') : '';

        if (!$formation->getAvisBy($email)) {
            return $this->json(['error' => 'Avis introuvable'], 404);
        }

        $formation->masquerAvis($email, (bool) ($data['masque'] ?? true));
        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}', name: 'api_formations_update', methods: ['PUT', 'PATCH'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function update(string $id, Request $request): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }
        if (!$this->canManage($formation)) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        $data = json_decode($request->getContent(), true);
        if (!is_array($data)) {
            return $this->json(['error' => 'Données invalides'], 400);
        }

        $etaitComplet = $formation->isComplet();

        if (array_key_exists('titre', $data)) {
            $titre = trim((string) $data['titre']);
            if ($titre === '') {
                return $this->json(['error' => 'Le titre est obligatoire'], 400);
            }
            $formation->setTitre($titre);
        }

        if (array_key_exists('description', $data)) {
            $description = trim((string) $data['description']);
            if ($description === '') {
                return $this->json(['error' => 'La description est obligatoire'], 400);
            }
            $formation->setDescription($description);
        }

        if (array_key_exists('specialite', $data)) {
            $formation->setSpecialite(trim((string) $data['specialite']) ?: null);
        }
        if (array_key_exists('niveau', $data)) {
            $formation->setNiveau(trim((string) $data['niveau']) ?: null);
        }
        if (array_key_exists('langue', $data)) {
            $formation->setLangue(trim((string) $data['langue']) ?: null);
        }
        if (array_key_exists('publicCible', $data)) {
            $publicsCibles = $this->normalizePublicsCibles($data['publicCible']);
            if (empty($publicsCibles)) {
                return $this->json(['error' => 'Veuillez sélectionner au moins un public cible valide'], 400);
            }
            $formation->setPublicCible($publicsCibles);
        }
        if (array_key_exists('programme', $data)) {
            $formation->setProgramme(trim((string) $data['programme']) ?: null);
        }
        if (array_key_exists('capaciteMax', $data)) {
            $capaciteMax = $data['capaciteMax'] !== '' && $data['capaciteMax'] !== null
                ? (int) $data['capaciteMax']
                : null;
            if ($capaciteMax !== null && $capaciteMax < 1) {
                return $this->json(['error' => 'La capacité maximale doit être supérieure ou égale à 1'], 400);
            }
            if ($capaciteMax !== null && $capaciteMax < $formation->getNombreInscrits()) {
                return $this->json(['error' => 'La capacité maximale ne peut pas être inférieure au nombre d\'inscrits'], 400);
            }
            $formation->setCapaciteMax($capaciteMax);
        }
        if (array_key_exists('nombreInscrits', $data) && $this->isGranted('ROLE_ADMIN')) {
            $formation->setNombreInscrits((int) $data['nombreInscrits']);
        }
        if (array_key_exists('heureDebut', $data)) {
            $formation->setHeureDebut(trim((string) $data['heureDebut']) ?: null);
        }
        if (array_key_exists('heureFin', $data)) {
            $formation->setHeureFin(trim((string) $data['heureFin']) ?: null);
        }
        if (array_key_exists('gratuit', $data)) {
            $formation->setGratuit((bool) $data['gratuit']);
        }
        if (array_key_exists('prix', $data)) {
            $formation->setPrix((float) $data['prix']);
        }
        if (array_key_exists('objectifs', $data)) {
            $formation->setObjectifs((string) $data['objectifs']);
        }

        if (array_key_exists('rib', $data)) {
            $rib = preg_replace('/\s+/', '', (string) $data['rib']);
            if ($rib !== '' && !preg_match('/^\d{20}$/', $rib)) {
                return $this->json(['error' => 'Le RIB doit contenir exactement 20 chiffres'], 400);
            }
            $formation->setRib($rib);
        }

        if ($formation->isGratuit()) {
            $formation->setPrix(0);
            $formation->setRib(null);
        }

        try {
            if (array_key_exists('dateDebut', $data)) {
                $formation->setDateDebut(!empty($data['dateDebut']) ? new \DateTime($data['dateDebut']) : null);
            }
            if (array_key_exists('dateFin', $data)) {
                $formation->setDateFin(!empty($data['dateFin']) ? new \DateTime($data['dateFin']) : null);
            }
        } catch (\Exception) {
            return $this->json(['error' => 'Date invalide'], 400);
        }

        if ($formation->getDateDebut() && $formation->getDateFin()
            && $formation->getDateFin() < $formation->getDateDebut()) {
            return $this->json(['error' => 'La date de fin doit être après la date de début'], 400);
        }

        // Recalcul seulement si les dates ou les heures sont envoyées
        if (array_intersect(['dateDebut', 'dateFin', 'heureDebut', 'heureFin'], array_keys($data))) {
            $duree = $this->calculerDuree($formation);
            if ($duree === null) {
                return $this->json(['error' => 'Renseignez les dates et les heures : la fin doit être après le début'], 400);
            }
            $formation->setDuree($duree);
        }

        if (!$this->isGranted('ROLE_ADMIN')) {
            $formation->setStatut(Formation::STATUT_EN_ATTENTE);
            $formation->setMotifRefus(null);

            $notification = new Notification();
            $notification
                ->setType('formation_soumise')
                ->setTitre('Formation modifiée à valider')
                ->setMessage(sprintf('La formation « %s » a été modifiée et attend validation.', $formation->getTitre()))
                ->setLien('/dashboard/admin/formations')
                ->setDestinataireRole('ROLE_ADMIN');
            $this->dm->persist($notification);
        }

        if ($etaitComplet) {
            $this->notifierPlaceDisponible($formation);
        }

        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}/statut', name: 'api_formations_statut', methods: ['PATCH'])]
    #[IsGranted('ROLE_ADMIN')]
    public function updateStatut(string $id, Request $request): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }

        $data = json_decode($request->getContent(), true);
        $statut = is_array($data) ? ($data['statut'] ?? null) : null;
        $motifRefus = is_array($data) ? trim((string) ($data['motifRefus'] ?? '')) : '';

        if (!in_array($statut, self::STATUTS, true)) {
            return $this->json(['error' => 'Statut invalide'], 400);
        }

        $ancienStatut = $formation->getStatut();

        if ($statut === Formation::STATUT_REFUSEE) {
            if ($motifRefus === '') {
                return $this->json(['error' => 'Le motif de refus est obligatoire'], 400);
            }
            $formation->setMotifRefus($motifRefus);
        } else {
            $formation->setMotifRefus(null);
        }

        $formation->setStatut($statut);

        $createurUserId = null;

        if ($formation->getCreatedBy()) {
            $medecin = $this->dm->getRepository(User::class)->findOneBy(['email' => $formation->getCreatedBy()]);
            if ($medecin && in_array('ROLE_MEDECIN', $medecin->getRoles(), true)) {
                $createurUserId = (string) $medecin->getId();

                if ($statut === Formation::STATUT_ACCEPTEE) {
                    $notification = new Notification();
                    $notification
                        ->setType('formation_acceptee')
                        ->setTitre('Formation acceptée')
                        ->setMessage(sprintf('Votre formation « %s » a été acceptée et publiée.', $formation->getTitre()))
                        ->setLien('/dashboard/medecin/formations')
                        ->setDestinataireUserId($createurUserId);
                    $this->dm->persist($notification);
                } elseif ($statut === Formation::STATUT_REFUSEE) {
                    $notification = new Notification();
                    $notification
                        ->setType('formation_refusee')
                        ->setTitre('Formation refusée')
                        ->setMessage(sprintf('Votre formation « %s » a été refusée. Motif : %s', $formation->getTitre(), $motifRefus))
                        ->setLien('/dashboard/medecin/formations')
                        ->setDestinataireUserId($createurUserId);
                    $this->dm->persist($notification);
                }
            }
        }

        if ($statut === Formation::STATUT_ACCEPTEE && $ancienStatut !== Formation::STATUT_ACCEPTEE) {
            $this->notifierPublicationFormation($formation, $createurUserId);
            $this->notifierPlaceDisponible($formation);
        }

        $this->dm->flush();

        return $this->json($this->serialize($formation));
    }

    #[Route('/{id}', name: 'api_formations_delete', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function delete(string $id): JsonResponse
    {
        $formation = $this->repository->find($id);

        if (!$formation) {
            return $this->json(['error' => 'Formation non trouvée'], 404);
        }
        if (!$this->canManage($formation)) {
            return $this->json(['error' => 'Accès refusé'], 403);
        }

        foreach ($this->dm->getRepository(MessageFormation::class)->findBy(['formationId' => $id]) as $message) {
            $this->dm->remove($message);
        }
        $this->dm->remove($formation);
        $this->dm->flush();

        return $this->json(null, 204);
    }

    /** Nombre de jours (début et fin inclus) × heures par jour, arrondi à l'heure */
    private function calculerDuree(Formation $f): ?int
    {
        $dateDebut = $f->getDateDebut();
        $dateFin = $f->getDateFin();
        $format = '/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/';

        if (!$dateDebut || !$dateFin || $dateFin < $dateDebut
            || !preg_match($format, (string) $f->getHeureDebut())
            || !preg_match($format, (string) $f->getHeureFin())) {
            return null;
        }

        $enMinutes = static fn(string $h): int => (int) substr($h, 0, 2) * 60 + (int) substr($h, 3, 2);
        $minutes = $enMinutes($f->getHeureFin()) - $enMinutes($f->getHeureDebut());

        if ($minutes <= 0) {
            return null;
        }

        $jours = $dateDebut->diff($dateFin)->days + 1;

        return max(1, (int) round($jours * $minutes / 60));
    }

    private function normalizePublicsCibles(mixed $raw): array
    {
        $items = is_array($raw)
            ? $raw
            : (is_string($raw) ? explode(',', $raw) : []);

        $cleaned = [];
        foreach ($items as $item) {
            $val = trim((string) $item);
            if (in_array($val, Formation::PUBLICS_CIBLES_AUTORISES, true) && !in_array($val, $cleaned, true)) {
                $cleaned[] = $val;
            }
        }

        return $cleaned;
    }

    private function notifierPublicationFormation(Formation $formation, ?string $excludeMedecinUserId): void
    {
        $notifEtudiants = new Notification();
        $notifEtudiants
            ->setType('nouvelle_formation_publiee')
            ->setTitre('Nouvelle formation disponible')
            ->setMessage(sprintf('Une nouvelle formation « %s » vient d\'être publiée.', $formation->getTitre()))
            ->setLien('/dashboard/etudiant/formations')
            ->setDestinataireRole('ROLE_ETUDIANT');
        $this->dm->persist($notifEtudiants);

        $notifMedecins = new Notification();
        $notifMedecins
            ->setType('nouvelle_formation_publiee')
            ->setTitre('Nouvelle formation publiée')
            ->setMessage(sprintf('Une nouvelle formation « %s » est disponible dans le catalogue.', $formation->getTitre()))
            ->setLien('/dashboard/medecin/formations')
            ->setDestinataireRole('ROLE_MEDECIN');

        if ($excludeMedecinUserId !== null) {
            $notifMedecins->setExcludeUserId($excludeMedecinUserId);
        }

        $this->dm->persist($notifMedecins);
    }

    /** Prévient toute la liste d'attente ; le premier qui s'inscrit obtient la place. */
    private function notifierPlaceDisponible(Formation $formation): void
    {
        $emails = $formation->getListeAttente();

        if (empty($emails)
            || $formation->isComplet()
            || $formation->getStatut() !== Formation::STATUT_ACCEPTEE) {
            return;
        }

        $users = $this->dm->getRepository(User::class)->findBy(['email' => ['$in' => $emails]]);

        foreach ($users as $user) {
            $espace = in_array('ROLE_MEDECIN', $user->getRoles(), true) ? 'medecin' : 'etudiant';

            $notification = new Notification();
            $notification
                ->setType('place_disponible_formation')
                ->setTitre('Une place s\'est libérée')
                ->setMessage(sprintf('Une place est disponible pour la formation « %s ». Inscrivez-vous vite : premier arrivé, premier servi.', $formation->getTitre()))
                ->setLien('/dashboard/' . $espace . '/formations')
                ->setDestinataireUserId((string) $user->getId());
            $this->dm->persist($notification);
        }
    }

    private function canViewDetails(Formation $f): bool
    {
        $user = $this->getUser();

        if (!$user) {
            return false;
        }

        if ($this->isGranted('ROLE_ADMIN')) {
            return true;
        }

        $identifier = $user->getUserIdentifier();

        return $f->getCreatedBy() === $identifier
            || ($f->isInscritBy($identifier) && $f->hasPaiementValide($identifier));
    }

    private function canManage(Formation $f): bool
    {
        if ($this->isGranted('ROLE_ADMIN')) {
            return true;
        }

        $user = $this->getUser();

        return $user
            && $this->isGranted('ROLE_MEDECIN')
            && $f->getCreatedBy() === $user->getUserIdentifier();
    }

    private function resolveInscritsDetails(Formation $formation): array
    {
        $emails = $formation->getInscritsBy();
        if (empty($emails)) {
            return [];
        }

        $users = $this->dm->getRepository(User::class)->findBy(['email' => ['$in' => $emails]]);
        $usersByEmail = [];
        foreach ($users as $user) {
            $usersByEmail[$user->getEmail()] = $user;
        }

        $details = [];
        foreach ($emails as $email) {
            $user = $usersByEmail[$email] ?? null;
            $roles = $user ? $user->getRoles() : [];
            $profil = 'Participant';
            if (in_array('ROLE_MEDECIN', $roles, true)) {
                $profil = 'Médecin';
            } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
                $profil = 'Étudiant';
            }

            $nom = $user && method_exists($user, 'getNom') ? ($user->getNom() ?? '') : '';
            $prenom = $user && method_exists($user, 'getPrenom') ? ($user->getPrenom() ?? '') : '';

            $details[] = [
                'id'     => $user ? (string) $user->getId() : null,
                'email'  => $email,
                'nom'    => $nom,
                'prenom' => $prenom,
                'profil' => $profil,
                'paiement' => $formation->getPaiementBy($email),
            ];
        }

        return $details;
    }

    private function resolveAvisDetails(Formation $formation, ?string $currentUserIdentifier): array
    {
        $rawAvis = $formation->getAvis();
        if (empty($rawAvis)) {
            return [];
        }

        $emails = array_values(array_unique(array_filter(array_map(
            fn(array $a) => $a['userEmail'] ?? null,
            $rawAvis
        ))));

        $users = !empty($emails)
            ? $this->dm->getRepository(User::class)->findBy(['email' => ['$in' => $emails]])
            : [];

        $usersByEmail = [];
        foreach ($users as $user) {
            $usersByEmail[$user->getEmail()] = $user;
        }

        $resolved = [];
        foreach ($rawAvis as $item) {
            $email = $item['userEmail'] ?? '';
            $masque = $formation->isAvisMasque($email);
            $peutModerer = $this->canManage($formation);

            // Un avis masqué n'est visible que par son auteur, le créateur et l'admin
            if ($masque && !$peutModerer && $email !== $currentUserIdentifier) {
                continue;
            }

            $user = $usersByEmail[$email] ?? null;
            $roles = $user ? $user->getRoles() : [];

            $profil = 'Participant';
            if (in_array('ROLE_MEDECIN', $roles, true)) {
                $profil = 'Médecin';
            } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
                $profil = 'Étudiant';
            }

            $nom = $user && method_exists($user, 'getNom') ? ($user->getNom() ?? '') : '';
            $prenom = $user && method_exists($user, 'getPrenom') ? ($user->getPrenom() ?? '') : '';
            $fullName = trim($prenom . ' ' . $nom);

            $resolved[] = [
                'userEmail'   => $email,
                'auteur'      => $fullName !== '' ? $fullName : $email,
                'profil'      => $profil,
                'note'        => (int) ($item['note'] ?? 0),
                'commentaire' => $item['commentaire'] ?? null,
                'createdAt'   => $item['createdAt'] ?? null,
                'updatedAt'   => $item['updatedAt'] ?? null,
                'isMine'      => $currentUserIdentifier !== null && $email === $currentUserIdentifier,
                'masque'      => $masque,
                'signale'     => $peutModerer && !empty($item['signale']),
            ];
        }

        usort($resolved, fn(array $a, array $b) => strcmp((string) ($b['updatedAt'] ?? ''), (string) ($a['updatedAt'] ?? '')));

        return $resolved;
    }

    private function signerBillet(string $formationId, string $reference): string
    {
        return hash_hmac('sha256', $formationId . '|' . $reference, $this->secret);
    }

    private function construireBilletUrl(Formation $formation, string $email): ?string
    {
        $paiement = $formation->getPaiementBy($email);

        if (!$paiement || !in_array($paiement['methode'], [Formation::METHODE_ESPECE, Formation::METHODE_VIREMENT], true)) {
            return null;
        }

        return $this->generateUrl('api_formations_billet', [
            'id' => $formation->getId(),
            'reference' => $paiement['reference'],
            'signature' => $this->signerBillet($formation->getId(), $paiement['reference']),
        ]);
    }

    private function resolveNomComplet(string $email): string
    {
        $user = $this->dm->getRepository(User::class)->findOneBy(['email' => $email]);
        $nom = $user && method_exists($user, 'getNom') ? ($user->getNom() ?? '') : '';
        $prenom = $user && method_exists($user, 'getPrenom') ? ($user->getPrenom() ?? '') : '';

        return trim($prenom . ' ' . $nom) ?: $email;
    }

    private function serialize(Formation $f): array
    {
        $userIdentifier = $this->getUser()?->getUserIdentifier();
        $canViewMotif = $this->isGranted('ROLE_ADMIN')
            || ($userIdentifier !== null && $f->getCreatedBy() === $userIdentifier);

        $isEligibleRole = $this->isGranted('ROLE_ETUDIANT') || $this->isGranted('ROLE_MEDECIN');
        $isMine = $userIdentifier !== null && $f->getCreatedBy() === $userIdentifier;
        $isInscrit = $f->isInscritBy($userIdentifier);
        $canViewDetails = $this->canViewDetails($f);
        $canRate = $isEligibleRole
            && !$isMine
            && $f->getStatut() === Formation::STATUT_ACCEPTEE
            && $isInscrit
            && $f->hasPaiementValide($userIdentifier);

        $certificat = ($isInscrit && $userIdentifier)
            ? $this->certificatRepository->findOneByFormationAndEmail($f, $userIdentifier)
            : null;

        return [
            'id'               => $f->getId(),
            'titre'            => $f->getTitre(),
            'description'      => $f->getDescription(),
            'specialite'       => $f->getSpecialite(),
            'niveau'           => $f->getNiveau(),
            'langue'           => $f->getLangue(),
            'publicCible'      => $f->getPublicCible(),
            'programme'        => $canViewDetails ? $f->getProgramme() : null,
            'duree'            => $f->getDuree(),
            'capaciteMax'      => $f->getCapaciteMax(),
            'nombreInscrits'   => $f->getNombreInscrits(),
            'dateDebut'        => $f->getDateDebut()?->format('Y-m-d'),
            'dateFin'          => $f->getDateFin()?->format('Y-m-d'),
            'heureDebut'       => $f->getHeureDebut(),
            'heureFin'         => $f->getHeureFin(),
            'prix'             => $f->getPrix(),
            'gratuit'          => $f->isGratuit(),
            'rib'              => $userIdentifier !== null ? $f->getRib() : null,
            'objectifs'        => $canViewDetails ? $f->getObjectifs() : null,
            'statut'           => $f->getStatut(),
            'motifRefus'       => $canViewMotif ? $f->getMotifRefus() : null,
            'createdBy'        => $f->getCreatedBy(),
            'isMine'           => $isMine,
            'isFavori'         => $f->isFavoriBy($userIdentifier),
            'isInscrit'        => $isInscrit,
            'positionListeAttente' => $f->getPositionListeAttente($userIdentifier),
            'nombreListeAttente'   => count($f->getListeAttente()),
            'paiement'         => $f->getPaiementBy($userIdentifier),
            'billetUrl'        => $isInscrit ? $this->construireBilletUrl($f, $userIdentifier) : null,
            'paiementValide'   => $isInscrit && $f->hasPaiementValide($userIdentifier),
            'certificatNumero' => $certificat?->getNumero(),
            'inscritsBy'       => $canViewMotif ? $f->getInscritsBy() : [],
            'inscritsDetails'  => $canViewMotif ? $this->resolveInscritsDetails($f) : [],
            'moyenneNote'      => $f->getMoyenneNote(),
            'nombreAvis'       => $f->getNombreAvis(),
            'avisList'         => $canViewDetails ? $this->resolveAvisDetails($f, $userIdentifier) : [],
            'monAvis'          => $canViewDetails ? array_diff_key($f->getAvisBy($userIdentifier) ?? [], ['signale' => 0, 'motifSignalement' => 0]) ?: null : null,
            'canRate'          => $canRate,
            'canViewDetails'   => $canViewDetails,
        ];
    }
}