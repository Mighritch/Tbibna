<?php

namespace App\Controller;

use App\Document\Certificat;
use App\Document\Etudiant;
use App\Document\Evenement;
use App\Document\Notification;
use App\Repository\CertificatRepository;
use App\Repository\EvenementRepository;
use Doctrine\ODM\MongoDB\DocumentManager;
use Dompdf\Dompdf;
use Dompdf\Options;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api')]
class EvenementController extends AbstractController
{
    public function __construct(
        private CertificatRepository $certificatRepo
    ) {
    }

    #[Route('/evenements/publies', name: 'api_evenement_publies', methods: ['GET'])]
    public function publies(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();

        return $this->json(
            array_map(fn (Evenement $e) => $this->serialize($e, $userId), $repo->findPublies())
        );
    }

    #[Route('/evenements/favoris', name: 'api_evenement_favoris', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function favoris(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();

        return $this->json(
            array_map(
                fn (Evenement $e) => $this->serialize($e, $userId),
                $repo->findFavorisByUser($userId)
            )
        );
    }

    #[Route('/evenements/inscriptions', name: 'api_evenement_inscriptions', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscriptions(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();

        return $this->json(
            array_map(
                fn (Evenement $e) => $this->serialize($e, $userId),
                $repo->findInscritsByUser($userId)
            )
        );
    }

    #[Route('/evenements/{id}/favori', name: 'api_evenement_toggle_favori', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function toggleFavori(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();
        $evenement->toggleFavori($userId);

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/inscription', name: 'api_evenement_inscrire', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscrire(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $isEtudiant = $this->isGranted('ROLE_ETUDIANT');
        $isMedecin = $this->isGranted('ROLE_MEDECIN');

        if (!$isEtudiant && !$isMedecin) {
            return $this->json(['message' => 'Seuls les étudiants et les médecins peuvent s\'inscrire.'], 403);
        }

        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        [$userId, $userNom] = $this->auteur();

        if ($evenement->getAuteurId() === $userId) {
            return $this->json(['message' => 'Vous ne pouvez pas vous inscrire à votre propre évènement.'], 400);
        }

        if (!$this->isRoleAllowedForPublicCible($evenement->getPublicCible())) {
            $label = $evenement->getPublicCible() === Evenement::PUBLIC_ETUDIANTS
                ? 'aux étudiants'
                : 'aux médecins';
            return $this->json(['message' => sprintf('Cet évènement est réservé %s.', $label)], 403);
        }

        if ($evenement->isInscritBy($userId)) {
            return $this->json(['message' => 'Vous êtes déjà inscrit à cet évènement.'], 409);
        }

        if ($evenement->isEvenementTermine()) {
            return $this->json(['message' => 'Cet évènement est déjà terminé.'], 400);
        }

        if ($evenement->isEvenementCommence()) {
            return $this->json(['message' => 'Les inscriptions sont closes car l\'évènement a déjà commencé.'], 400);
        }

        if ($evenement->isDateLimiteDepassee()) {
            return $this->json(['message' => 'La date limite d\'inscription est dépassée.'], 400);
        }

        if ($evenement->isComplet()) {
            return $this->json(['message' => 'Cet évènement est complet.'], 400);
        }

        $evenement->inscrireUser($userId);

        $userEmail = $this->currentUserEmail();
        $certificat = null;

        if ($userEmail !== null) {
            $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $userEmail);

            if (!$certificat) {
                $prefixeBeneficiaire = $isMedecin ? 'Dr. ' : '';
                $certificat = (new Certificat())
                    ->setEvenement($evenement)
                    ->setParticipantEmail($userEmail)
                    ->setType('attestation_inscription')
                    ->setNomBeneficiaire($prefixeBeneficiaire . $userNom)
                    ->setTitreActivite((string) $evenement->getTitre())
                    ->setCategorie($evenement->getTypeEvenement())
                    ->setNomMedecin($evenement->getAuteurNom())
                    ->setDureeMinutes($evenement->getDuree() !== null ? $evenement->getDuree() * 60 : null);

                $user = $this->getUser();
                if ($user instanceof Etudiant) {
                    $certificat->setEtudiant($user);
                }

                $dm->persist($certificat);
            }
        }

        if ($evenement->getAuteurId() !== null) {
            $prefixe = $isMedecin ? 'Dr. ' : '';
            $notification = (new Notification())
                ->setType('nouvelle_inscription')
                ->setTitre('Nouvelle inscription')
                ->setMessage(sprintf('%s%s s\'est inscrit(e) à votre évènement « %s ».', $prefixe, $userNom, $evenement->getTitre()))
                ->setLien('/dashboard/medecin/evenements')
                ->setDestinataireUserId($evenement->getAuteurId());

            $dm->persist($notification);
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId, $certificat));
    }

    #[Route('/evenements/{id}/inscription', name: 'api_evenement_desinscrire', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function desinscrire(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();

        if (!$evenement->isInscritBy($userId)) {
            return $this->json(['message' => 'Vous n\'êtes pas inscrit à cet évènement.'], 400);
        }

        if ($evenement->isEvenementCommence()) {
            return $this->json(['message' => 'Impossible de se désinscrire car l\'évènement a déjà commencé.'], 400);
        }

        $evenement->desinscrireUser($userId);

        $userEmail = $this->currentUserEmail();
        if ($userEmail !== null) {
            $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $userEmail);
            if ($certificat) {
                $dm->remove($certificat);
            }
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/attestation', name: 'api_evenement_attestation', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function attestation(
        string $id,
        EvenementRepository $repo
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();

        if (!$evenement->isInscritBy($userId)) {
            return $this->json(['message' => 'Vous devez être inscrit à cet évènement pour accéder à votre attestation.'], 403);
        }

        $userEmail = $this->currentUserEmail();

        if ($userEmail === null) {
            return $this->json(['message' => 'Impossible de récupérer l\'email de l\'utilisateur.'], 400);
        }

        $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $userEmail);

        if (!$certificat) {
            return $this->json(['message' => 'Attestation d\'inscription introuvable.'], 404);
        }

        return $this->json([
            'id' => $certificat->getId(),
            'numero' => $certificat->getNumero(),
            'type' => $certificat->getType(),
            'nomBeneficiaire' => $certificat->getNomBeneficiaire(),
            'participantEmail' => $certificat->getParticipantEmail(),
            'titreActivite' => $certificat->getTitreActivite(),
            'categorie' => $certificat->getCategorie(),
            'specialite' => $evenement->getSpecialite(),
            'nomMedecin' => $certificat->getNomMedecin(),
            'dateDebut' => $evenement->getDateDebut()?->format(\DateTimeInterface::ATOM),
            'dateFin' => $evenement->getDateFin()?->format(\DateTimeInterface::ATOM),
            'localisation' => $evenement->getLocalisation(),
            'duree' => $evenement->getDuree(),
            'prix' => $evenement->getPrix(),
            'delivreLe' => $certificat->getDelivreLe()->format(\DateTimeInterface::ATOM),
        ]);
    }

    #[Route('/evenements/{id}/attestation/pdf', name: 'api_evenement_attestation_pdf', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function attestationPdf(
        string $id,
        EvenementRepository $repo
    ): Response {
        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();

        if (!$evenement->isInscritBy($userId)) {
            return $this->json(['message' => 'Vous devez être inscrit à cet évènement pour télécharger votre attestation.'], 403);
        }

        $userEmail = $this->currentUserEmail();

        if ($userEmail === null) {
            return $this->json(['message' => 'Impossible de récupérer l\'email de l\'utilisateur.'], 400);
        }

        $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $userEmail);

        if (!$certificat) {
            return $this->json(['message' => 'Attestation d\'inscription introuvable.'], 404);
        }

        $typesLabels = [
            'congres' => 'Congrès',
            'conference' => 'Conférence',
            'seminaire' => 'Séminaire',
        ];

        $numero = htmlspecialchars($certificat->getNumero(), ENT_QUOTES, 'UTF-8');
        $nomBeneficiaire = htmlspecialchars($certificat->getNomBeneficiaire(), ENT_QUOTES, 'UTF-8');
        $email = htmlspecialchars((string) $certificat->getParticipantEmail(), ENT_QUOTES, 'UTF-8');
        $titre = htmlspecialchars($certificat->getTitreActivite(), ENT_QUOTES, 'UTF-8');
        $categorieKey = (string) $certificat->getCategorie();
        $categorie = htmlspecialchars($typesLabels[$categorieKey] ?? ($categorieKey !== '' ? $categorieKey : '—'), ENT_QUOTES, 'UTF-8');
        $specialite = htmlspecialchars((string) ($evenement->getSpecialite() ?: '—'), ENT_QUOTES, 'UTF-8');
        $localisation = htmlspecialchars((string) ($evenement->getLocalisation() ?: '—'), ENT_QUOTES, 'UTF-8');
        $organisateur = htmlspecialchars((string) ($certificat->getNomMedecin() ?: '—'), ENT_QUOTES, 'UTF-8');
        $duree = $evenement->getDuree() !== null ? $evenement->getDuree() . ' h' : '—';
        $dateDebut = $evenement->getDateDebut()?->format('d/m/Y à H:i') ?? '—';
        $dateFin = $evenement->getDateFin()?->format('d/m/Y à H:i') ?? '—';
        $delivreLe = $certificat->getDelivreLe()->format('d/m/Y à H:i');

        $html = <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <style>
        @page { margin: 20px; }
        body {
            font-family: DejaVu Sans, sans-serif;
            color: #181919;
            margin: 0;
            padding: 0;
        }
        .border-outer {
            border: 4px solid #D4AF37;
            padding: 10px;
            background: #FFFFFF;
        }
        .border-inner {
            border: 1.5px solid #0F3D3E;
            padding: 36px 48px;
            background: #FAF8F5;
            text-align: center;
        }
        .numero {
            font-size: 11px;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: #2A6B59;
            font-weight: bold;
            margin-bottom: 12px;
        }
        .title {
            font-family: DejaVu Serif, serif;
            font-size: 34px;
            color: #0F3D3E;
            margin: 0 0 22px 0;
        }
        .divider {
            width: 120px;
            height: 2px;
            background: #D4AF37;
            margin: 0 auto 24px auto;
        }
        .label {
            font-size: 13px;
            color: #4A4D4A;
            margin: 6px 0;
        }
        .name {
            font-family: DejaVu Serif, serif;
            font-size: 28px;
            font-weight: bold;
            color: #0F3D3E;
            margin: 8px 0 4px 0;
        }
        .email {
            font-size: 12px;
            color: #737873;
            margin-bottom: 20px;
        }
        .event-title {
            font-size: 20px;
            font-weight: bold;
            color: #2A6B59;
            margin: 10px 0 26px 0;
        }
        table.details {
            width: 100%;
            border-collapse: collapse;
            margin: 0 auto 24px auto;
            border-top: 1px solid #E6E1D5;
            border-bottom: 1px solid #E6E1D5;
        }
        table.details td {
            width: 50%;
            padding: 10px 14px;
            font-size: 12px;
            color: #4A4D4A;
            text-align: left;
        }
        table.details strong {
            color: #0F3D3E;
        }
        .footer {
            font-size: 11px;
            color: #737873;
            margin-top: 16px;
        }
    </style>
</head>
<body>
    <div class="border-outer">
        <div class="border-inner">
            <div class="numero">N° {$numero}</div>
            <h1 class="title">Attestation d'inscription</h1>
            <div class="divider"></div>
            <p class="label">Il est certifié que</p>
            <div class="name">{$nomBeneficiaire}</div>
            <div class="email">{$email}</div>
            <p class="label">est dûment inscrit(e) à l'évènement</p>
            <div class="event-title">« {$titre} »</div>
            <table class="details">
                <tr>
                    <td><strong>Type :</strong> {$categorie}</td>
                    <td><strong>Spécialité :</strong> {$specialite}</td>
                </tr>
                <tr>
                    <td><strong>Date de début :</strong> {$dateDebut}</td>
                    <td><strong>Date de fin :</strong> {$dateFin}</td>
                </tr>
                <tr>
                    <td><strong>Lieu :</strong> {$localisation}</td>
                    <td><strong>Durée :</strong> {$duree}</td>
                </tr>
                <tr>
                    <td colspan="2"><strong>Organisé par :</strong> {$organisateur}</td>
                </tr>
            </table>
            <p class="footer">Délivrée le {$delivreLe}</p>
        </div>
    </div>
</body>
</html>
HTML;

        $options = new Options();
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('isRemoteEnabled', false);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html);
        $dompdf->setPaper('A4', 'landscape');
        $dompdf->render();

        $filename = sprintf('attestation-%s.pdf', $certificat->getNumero());

        return new Response($dompdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('attachment; filename="%s"', $filename),
        ]);
    }

    #[Route('/evenements/{id}/note', name: 'api_evenement_noter', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function noter(
        string $id,
        Request $request,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $isEtudiant = $this->isGranted('ROLE_ETUDIANT');
        $isMedecin = $this->isGranted('ROLE_MEDECIN');

        if (!$isEtudiant && !$isMedecin) {
            return $this->json(['message' => 'Seuls les étudiants et les médecins peuvent noter un évènement.'], 403);
        }

        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();

        if ($evenement->getAuteurId() === $userId) {
            return $this->json(['message' => 'Vous ne pouvez pas noter votre propre évènement.'], 403);
        }

        if (!$evenement->isInscritBy($userId)) {
            return $this->json(['message' => 'Vous devez être inscrit à cet évènement pour le noter.'], 403);
        }

        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['message' => 'JSON invalide.'], 400);
        }

        $note = filter_var($data['note'] ?? null, FILTER_VALIDATE_INT);

        if ($note === false || $note < 1 || $note > 5) {
            return $this->json(['message' => 'La note doit être un entier compris entre 1 et 5.'], 422);
        }

        $evenement->setNoteUser($userId, $note);
        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/note', name: 'api_evenement_supprimer_note', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function supprimerNote(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement || $evenement->getStatut() !== Evenement::STATUT_ACCEPTE) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();

        if (!$evenement->supprimerNoteUser($userId)) {
            return $this->json(['message' => 'Aucune note à supprimer pour cet évènement.'], 404);
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/inscrits', name: 'api_evenement_inscrits', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function inscrits(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()) {
            return $this->json(['message' => 'Seul le créateur de l\'évènement peut voir la liste des inscrits.'], 403);
        }

        $ids = $evenement->getInscritsUserIds();
        $users = [];

        if ($ids) {
            $userClass = $dm->getClassMetadata(get_class($this->getUser()))->rootDocumentName;

            foreach ($dm->getRepository($userClass)->findBy(['id' => ['$in' => $ids]]) as $user) {
                $users[(string) $user->getId()] = $user;
            }
        }

        return $this->json(array_map(
            fn (string $userId) => $this->serializeInscrit($userId, $users[$userId] ?? null),
            $ids
        ));
    }

    #[Route('/evenements/{id}', name: 'api_evenement_show', methods: ['GET'])]
    public function show(string $id, EvenementRepository $repo): JsonResponse
    {
        if (
            !$this->isGranted('ROLE_ETUDIANT') &&
            !$this->isGranted('ROLE_MEDECIN') &&
            !$this->isGranted('ROLE_ADMIN')
        ) {
            return $this->json(['message' => 'Accès refusé.'], 403);
        }

        $evenement = $repo->find($id);

        if (!$evenement) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $userId = $this->currentUserId();

        if (!$this->isGranted('ROLE_ADMIN')) {
            $isOwner = $evenement->getAuteurId() === $userId;
            $isAccepted = $evenement->getStatut() === Evenement::STATUT_ACCEPTE;

            if (!$isOwner && !$isAccepted) {
                return $this->json(['message' => 'Accès refusé à cet évènement.'], 403);
            }
        }

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements', name: 'api_evenement_index', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function index(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();
        $evenements = $repo->findForMedecin($userId);

        return $this->json(
            array_map(fn (Evenement $e) => $this->serialize($e, $userId), $evenements)
        );
    }

    #[Route('/evenements', name: 'api_evenement_new', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function create(Request $request, DocumentManager $dm): JsonResponse
    {
        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['message' => 'JSON invalide.'], 400);
        }

        $validated = $this->validatePayload($data);

        if (isset($validated['errors'])) {
            return $this->json([
                'message' => 'Formulaire invalide.',
                'errors' => $validated['errors']
            ], 422);
        }

        [$auteurId, $auteurNom] = $this->auteur();

        $evenement = (new Evenement())
            ->setTitre($validated['titre'])
            ->setTypeEvenement($validated['typeEvenement'])
            ->setSpecialite($validated['specialite'])
            ->setPublicCible($validated['publicCible'])
            ->setDescription($validated['description'])
            ->setProgramme($validated['programme'])
            ->setObjectifs($validated['objectifs'])
            ->setDateDebut($validated['debut'])
            ->setDateFin($validated['fin'])
            ->setDateLimiteInscription($validated['dateLimiteInscription'])
            ->setLocalisation($validated['localisation'])
            ->setNombreDeParticipant($validated['nombre'])
            ->setPrix($validated['prix'])
            ->setAuteurId($auteurId)
            ->setAuteurNom($auteurNom)
            ->setStatut(Evenement::STATUT_EN_ATTENTE);

        $secondes = $validated['fin']->getTimestamp() - $validated['debut']->getTimestamp();
        $evenement->setDuree((int) ceil($secondes / 3600));

        $dm->persist($evenement);

        $notification = (new Notification())
            ->setType('nouvel_evenement')
            ->setTitre('Nouvel évènement proposé')
            ->setMessage(sprintf('Dr. %s a proposé un nouvel évènement : « %s ».', $auteurNom, $evenement->getTitre()))
            ->setLien('/dashboard/admin/evenements')
            ->setDestinataireRole('ROLE_ADMIN');

        $dm->persist($notification);
        $dm->flush();

        return $this->json($this->serialize($evenement, $auteurId), 201);
    }

    #[Route('/evenements/{id}', name: 'api_evenement_edit', methods: ['PUT'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function update(
        string $id,
        Request $request,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        [$auteurId] = $this->auteur();

        if ($evenement->getAuteurId() !== $auteurId) {
            return $this->json([
                'message' => 'Vous ne pouvez modifier que vos propres évènements.'
            ], 403);
        }

        try {
            $data = $request->toArray();
        } catch (\Throwable) {
            return $this->json(['message' => 'JSON invalide.'], 400);
        }

        $validated = $this->validatePayload($data);

        if (isset($validated['errors'])) {
            return $this->json([
                'message' => 'Formulaire invalide.',
                'errors' => $validated['errors']
            ], 422);
        }

        $secondes = $validated['fin']->getTimestamp() - $validated['debut']->getTimestamp();

        $evenement
            ->setTitre($validated['titre'])
            ->setTypeEvenement($validated['typeEvenement'])
            ->setSpecialite($validated['specialite'])
            ->setPublicCible($validated['publicCible'])
            ->setDescription($validated['description'])
            ->setProgramme($validated['programme'])
            ->setObjectifs($validated['objectifs'])
            ->setDateDebut($validated['debut'])
            ->setDateFin($validated['fin'])
            ->setDateLimiteInscription($validated['dateLimiteInscription'])
            ->setDuree((int) ceil($secondes / 3600))
            ->setLocalisation($validated['localisation'])
            ->setNombreDeParticipant($validated['nombre'])
            ->setPrix($validated['prix'])
            ->setStatut(Evenement::STATUT_EN_ATTENTE)
            ->setMotifRefus(null)
            ->setDateDecision(null);

        $dm->flush();

        return $this->json($this->serialize($evenement, $auteurId));
    }

    #[Route('/evenements/{id}', name: 'api_evenement_delete', methods: ['DELETE'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function delete(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        [$auteurId] = $this->auteur();

        if ($evenement->getAuteurId() !== $auteurId) {
            return $this->json([
                'message' => 'Vous ne pouvez supprimer que vos propres évènements.'
            ], 403);
        }

        $dm->remove($evenement);
        $dm->flush();

        return $this->json([
            'message' => 'Évènement supprimé avec succès.'
        ]);
    }

    #[Route('/admin/evenements', name: 'api_admin_evenement_index', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN')]
    public function adminIndex(Request $request, EvenementRepository $repo): JsonResponse
    {
        $statut = $request->query->get('statut');

        $valides = [
            Evenement::STATUT_EN_ATTENTE,
            Evenement::STATUT_ACCEPTE,
            Evenement::STATUT_REFUSE
        ];

        if ($statut !== null && !in_array($statut, $valides, true)) {
            return $this->json(['message' => 'Statut invalide.'], 400);
        }

        $evenements = $repo->findForAdmin($statut);
        $userId = $this->currentUserId();

        return $this->json(
            array_map(fn (Evenement $e) => $this->serialize($e, $userId), $evenements)
        );
    }

    #[Route('/admin/evenements/{id}/accepter', name: 'api_admin_evenement_accepter', methods: ['PATCH'])]
    #[IsGranted('ROLE_ADMIN')]
    public function accepter(
        string $id,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        $evenement
            ->setStatut(Evenement::STATUT_ACCEPTE)
            ->setMotifRefus(null)
            ->setDateDecision(new \DateTime());

        if ($evenement->getAuteurId() !== null) {
            $notificationAuteur = (new Notification())
                ->setType('evenement_accepte')
                ->setTitre('Évènement accepté')
                ->setMessage(sprintf('Votre évènement « %s » a été accepté et publié sur la plateforme.', $evenement->getTitre()))
                ->setLien('/dashboard/medecin/evenements')
                ->setDestinataireUserId($evenement->getAuteurId());

            $dm->persist($notificationAuteur);
        }

        $notificationEtudiants = (new Notification())
            ->setType('nouvel_evenement_publie')
            ->setTitre('Nouvel évènement publié')
            ->setMessage(sprintf('Un nouvel évènement « %s » est désormais disponible.', $evenement->getTitre()))
            ->setLien('/dashboard/etudiant/evenements')
            ->setDestinataireRole('ROLE_ETUDIANT');

        $dm->persist($notificationEtudiants);

        $notificationMedecins = (new Notification())
            ->setType('nouvel_evenement_publie')
            ->setTitre('Nouvel évènement publié')
            ->setMessage(sprintf('Un nouvel évènement « %s » a été publié par Dr. %s.', $evenement->getTitre(), $evenement->getAuteurNom() ?: 'un confrère'))
            ->setLien('/dashboard/medecin/evenements')
            ->setDestinataireRole('ROLE_MEDECIN')
            ->setExcludeUserId($evenement->getAuteurId());

        $dm->persist($notificationMedecins);

        $dm->flush();

        return $this->json($this->serialize($evenement, $this->currentUserId()));
    }

    #[Route('/admin/evenements/{id}/refuser', name: 'api_admin_evenement_refuser', methods: ['PATCH'])]
    #[IsGranted('ROLE_ADMIN')]
    public function refuser(
        string $id,
        Request $request,
        EvenementRepository $repo,
        DocumentManager $dm
    ): JsonResponse {
        $evenement = $repo->find($id);

        if (!$evenement) {
            return $this->json(['message' => 'Évènement introuvable.'], 404);
        }

        try {
            $data = $request->getContent() !== '' ? $request->toArray() : [];
        } catch (\Throwable) {
            $data = [];
        }

        $motif = trim((string) ($data['motifRefus'] ?? $data['motif'] ?? ''));

        $evenement
            ->setStatut(Evenement::STATUT_REFUSE)
            ->setMotifRefus($motif !== '' ? $motif : null)
            ->setDateDecision(new \DateTime());

        if ($evenement->getAuteurId() !== null) {
            $message = $motif !== ''
                ? sprintf('Votre évènement « %s » a été refusé. Motif : %s', $evenement->getTitre(), $motif)
                : sprintf('Votre évènement « %s » a été refusé par l\'administrateur.', $evenement->getTitre());

            $notification = (new Notification())
                ->setType('evenement_refuse')
                ->setTitre('Évènement refusé')
                ->setMessage($message)
                ->setLien('/dashboard/medecin/evenements')
                ->setDestinataireUserId($evenement->getAuteurId());

            $dm->persist($notification);
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $this->currentUserId()));
    }

    private function isRoleAllowedForPublicCible(?string $publicCible): bool
    {
        if ($publicCible === Evenement::PUBLIC_LES_DEUX) {
            return $this->isGranted('ROLE_ETUDIANT') || $this->isGranted('ROLE_MEDECIN');
        }

        if ($publicCible === Evenement::PUBLIC_ETUDIANTS) {
            return $this->isGranted('ROLE_ETUDIANT');
        }

        if ($publicCible === Evenement::PUBLIC_MEDECINS) {
            return $this->isGranted('ROLE_MEDECIN');
        }

        return false;
    }

    private function validatePayload(array $data): array
    {
        $errors = [];

        foreach (['titre', 'description', 'localisation', 'programme', 'specialite', 'objectifs'] as $champ) {
            if (trim((string) ($data[$champ] ?? '')) === '') {
                $errors[$champ] = 'Ce champ est obligatoire.';
            }
        }

        $typeEvenement = trim((string) ($data['typeEvenement'] ?? ''));
        if (!in_array($typeEvenement, Evenement::TYPES, true)) {
            $errors['typeEvenement'] = "Le type d'évènement doit être Congrès, Conférence ou Séminaire.";
        }

        $publicCible = trim((string) ($data['publicCible'] ?? ''));
        if (!in_array($publicCible, Evenement::PUBLICS_CIBLES, true)) {
            $errors['publicCible'] = 'Le public cible doit être Étudiants, Médecins ou Les deux.';
        }

        $debut = $this->parseDate(
            $data['dateDebut'] ?? null,
            'dateDebut',
            'La date de début',
            $errors
        );

        $fin = $this->parseDate(
            $data['dateFin'] ?? null,
            'dateFin',
            'La date de fin',
            $errors
        );

        if ($debut && $fin && $fin <= $debut) {
            $errors['dateFin'] = 'La date de fin doit être postérieure à la date de début.';
        }

        $dateLimiteInscription = null;
        if (!empty($data['dateLimiteInscription'])) {
            $dateLimiteInscription = $this->parseDate(
                $data['dateLimiteInscription'],
                'dateLimiteInscription',
                "La date limite d'inscription",
                $errors
            );

            if ($dateLimiteInscription && $debut && $dateLimiteInscription > $debut) {
                $errors['dateLimiteInscription'] = "La date limite d'inscription ne peut pas être postérieure à la date de début.";
            }
        }

        $nombre = filter_var(
            $data['nombreDeParticipant'] ?? null,
            FILTER_VALIDATE_INT
        );

        if ($nombre === false || $nombre < 1) {
            $errors['nombreDeParticipant'] = 'Le nombre de participants doit être supérieur à 0.';
        }

        $prix = filter_var(
            $data['prix'] ?? null,
            FILTER_VALIDATE_FLOAT
        );

        if ($prix === false || $prix < 0) {
            $errors['prix'] = 'Le prix ne peut pas être négatif.';
        }

        if ($errors) {
            return ['errors' => $errors];
        }

        return [
            'titre' => trim((string) $data['titre']),
            'typeEvenement' => $typeEvenement,
            'specialite' => trim((string) $data['specialite']),
            'publicCible' => $publicCible,
            'description' => trim((string) $data['description']),
            'programme' => trim((string) $data['programme']),
            'objectifs' => trim((string) $data['objectifs']),
            'localisation' => trim((string) $data['localisation']),
            'debut' => $debut,
            'fin' => $fin,
            'dateLimiteInscription' => $dateLimiteInscription,
            'nombre' => (int) $nombre,
            'prix' => (float) $prix,
        ];
    }

    private function currentUserId(): ?string
    {
        $u = $this->getUser();

        if (!$u) {
            return null;
        }

        return method_exists($u, 'getId')
            ? (string) $u->getId()
            : $u->getUserIdentifier();
    }

    private function currentUserEmail(): ?string
    {
        $u = $this->getUser();

        if (!$u) {
            return null;
        }

        return method_exists($u, 'getEmail')
            ? (string) $u->getEmail()
            : $u->getUserIdentifier();
    }

    private function auteur(): array
    {
        $u = $this->getUser();
        $id = $this->currentUserId();

        $nom = trim(
            (method_exists($u, 'getPrenom') ? (string) $u->getPrenom() : '') . ' ' .
            (method_exists($u, 'getNom') ? (string) $u->getNom() : '')
        );

        return [
            $id,
            $nom !== '' ? $nom : $u->getUserIdentifier()
        ];
    }

    private function parseDate(
        mixed $value,
        string $key,
        string $label,
        array &$errors
    ): ?\DateTime {
        if (empty($value)) {
            $errors[$key] = "$label est obligatoire.";
            return null;
        }

        try {
            return new \DateTime((string) $value);
        } catch (\Exception) {
            $errors[$key] = "$label est invalide.";
            return null;
        }
    }

    private function serializeInscrit(string $userId, ?object $user): array
    {
        if ($user === null) {
            return [
                'id' => $userId,
                'nom' => 'Utilisateur introuvable',
                'email' => null,
                'role' => null,
            ];
        }

        $nom = trim(
            (method_exists($user, 'getPrenom') ? (string) $user->getPrenom() : '') . ' ' .
            (method_exists($user, 'getNom') ? (string) $user->getNom() : '')
        );

        $roles = $user->getRoles();
        $role = null;

        if (in_array('ROLE_MEDECIN', $roles, true)) {
            $role = 'medecin';
        } elseif (in_array('ROLE_ETUDIANT', $roles, true)) {
            $role = 'etudiant';
        }

        return [
            'id' => $userId,
            'nom' => $nom !== '' ? $nom : $user->getUserIdentifier(),
            'email' => method_exists($user, 'getEmail') ? $user->getEmail() : $user->getUserIdentifier(),
            'role' => $role,
        ];
    }

    private function serialize(Evenement $e, ?string $userId = null, ?Certificat $certificat = null): array
    {
        $userId ??= $this->currentUserId();
        $isMine = $userId !== null && $e->getAuteurId() === $userId;
        $isInscrit = $e->isInscritBy($userId);

        if ($certificat === null && $isInscrit) {
            $userEmail = $this->currentUserEmail();
            if ($userEmail !== null) {
                $certificat = $this->certificatRepo->findOneByEvenementAndEmail($e, $userEmail);
            }
        }

        return [
            'id' => $e->getId(),
            'titre' => $e->getTitre(),
            'typeEvenement' => $e->getTypeEvenement(),
            'specialite' => $e->getSpecialite(),
            'publicCible' => $e->getPublicCible(),
            'description' => $e->getDescription(),
            'programme' => $e->getProgramme(),
            'objectifs' => $e->getObjectifs(),
            'dateDebut' => $e->getDateDebut()?->format(\DateTimeInterface::ATOM),
            'dateFin' => $e->getDateFin()?->format(\DateTimeInterface::ATOM),
            'dateLimiteInscription' => $e->getDateLimiteInscription()?->format(\DateTimeInterface::ATOM),
            'duree' => $e->getDuree(),
            'localisation' => $e->getLocalisation(),
            'nombreDeParticipant' => $e->getNombreDeParticipant(),
            'nombreInscrits' => $e->getNombreInscrits(),
            'placesRestantes' => $e->getPlacesRestantes(),
            'isComplet' => $e->isComplet(),
            'isDateLimiteDepassee' => $e->isDateLimiteDepassee(),
            'isEvenementCommence' => $e->isEvenementCommence(),
            'isEvenementTermine' => $e->isEvenementTermine(),
            'isInscriptionOuverte' => $e->isInscriptionOuverte(),
            'prix' => $e->getPrix(),
            'statut' => $e->getStatut(),
            'auteurNom' => $e->getAuteurNom(),
            'motifRefus' => $e->getMotifRefus(),
            'dateDecision' => $e->getDateDecision()?->format(\DateTimeInterface::ATOM),
            'isMine' => $isMine,
            'isFavori' => $e->isFavoriBy($userId),
            'isInscrit' => $isInscrit,
            'attestationId' => $certificat?->getId(),
            'attestationNumero' => $certificat?->getNumero(),
            'attestationDelivreLe' => $certificat?->getDelivreLe()->format(\DateTimeInterface::ATOM),
            'peutSinscrire' => $userId !== null
                && !$isMine
                && $e->isInscriptionOuverte()
                && $this->isRoleAllowedForPublicCible($e->getPublicCible()),
            'noteMoyenne' => $e->getNoteMoyenne(),
            'nombreNotes' => $e->getNombreNotes(),
            'maNote' => $e->getNoteBy($userId),
            'peutNoter' => $userId !== null
                && ($this->isGranted('ROLE_ETUDIANT') || $this->isGranted('ROLE_MEDECIN'))
                && !$isMine
                && $e->getStatut() === Evenement::STATUT_ACCEPTE
                && $isInscrit,
        ];
    }
}