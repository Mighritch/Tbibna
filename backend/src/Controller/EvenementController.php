<?php

namespace App\Controller;

use App\Document\Certificat;
use App\Document\Etudiant;
use App\Document\Evenement;
use App\Document\MessageEvenement;
use App\Document\Notification;
use App\Repository\CertificatRepository;
use App\Repository\EvenementRepository;
use App\Repository\MessageEvenementRepository;
use App\Service\FiltreGrosMots;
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
    public function __construct(private CertificatRepository $certificatRepo)
    {
    }

    #[Route('/billets/{id}/{certificatId}/{userId}/{signature}', name: 'api_billet_public', methods: ['GET'])]
    public function billet(string $id, string $certificatId, string $userId, string $signature, EvenementRepository $repo): Response
    {
        $valide = hash_equals($this->signerBillet($id, $certificatId, $userId), $signature);
        $evenement = $valide ? $this->findAccepte($repo, $id) : null;
        $certificat = $valide ? $this->certificatRepo->find($certificatId) : null;

        if (!$evenement || !$certificat || !$evenement->isInscritBy($userId)) {
            return new Response($this->htmlPage('Billet non valide', '<p>Ce billet est introuvable ou l\'inscription a été annulée.</p>'), 404);
        }

        $modesLabels = [
            Evenement::MODE_PRESENTIEL => 'Présentiel',
            Evenement::MODE_ONLINE => 'Online',
            Evenement::MODE_HYBRIDE => 'Hybride',
        ];
        $mode = $evenement->getModePaiement($userId);
        $lignes = [
            'Nom' => $certificat->getNomBeneficiaire(),
            'Évènement' => $evenement->getTitre(),
            'Mode' => $modesLabels[$evenement->getModeEvenement()] ?? '—',
            'Date' => $evenement->getDateDebut()?->setTimezone(new \DateTimeZone('Africa/Tunis'))->format('d/m/Y à H:i'),
            'Lieu' => $evenement->getLocalisation() ?: 'En ligne',
            'Montant' => $evenement->getPrix() . ' DT',
            'Mode de paiement' => Evenement::MODES_PAIEMENT[$mode] ?? '—',
            'Référence' => $certificat->getNumero(),
        ];

        $paye = $evenement->isPaiementConfirme($userId);

        if ($evenement->isPaiementRequis()) {
            $lignes['Statut du paiement'] = $paye ? 'Confirmé' : 'En attente de confirmation';
        }

        $corps = '';

        foreach ($lignes as $label => $valeur) {
            $corps .= sprintf('<dl><dt>%s</dt><dd>%s</dd></dl>', $label, htmlspecialchars((string) $valeur, ENT_QUOTES, 'UTF-8'));
        }

        if ($paye && $lien = $evenement->getLienVisio()) {
            $corps .= sprintf('<dl><dt>Visioconférence</dt><dd><a href="%1$s">%1$s</a></dd></dl>', htmlspecialchars($lien, ENT_QUOTES, 'UTF-8'));
        }

        if (!$paye) {
            $corps .= '<p>Paiement à confirmer par le médecin organisateur</p>';
        }

        return new Response($this->htmlPage('Billet d\'entrée', $corps), 200, ['Cache-Control' => 'no-store']);
    }

    #[Route('/evenements/publies', name: 'api_evenement_publies', methods: ['GET'])]
    public function publies(EvenementRepository $repo): JsonResponse
    {
        return $this->serializeAll($repo->findPublies($this->publicsVisibles()), $this->currentUserId());
    }

    #[Route('/evenements/favoris', name: 'api_evenement_favoris', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function favoris(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();

        return $this->serializeAll($repo->findFavorisByUser($userId, $this->publicsVisibles()), $userId);
    }

    #[Route('/evenements/inscriptions', name: 'api_evenement_inscriptions', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscriptions(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();

        return $this->serializeAll($repo->findInscritsByUser($userId), $userId);
    }

    #[Route('/evenements/{id}/favori', name: 'api_evenement_toggle_favori', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function toggleFavori(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()
            && !$this->isRoleAllowedForPublicCible($evenement->getPublicCible())
        ) {
            return $this->error('Accès refusé à cet évènement.', 403);
        }

        $userId = $this->currentUserId();
        $evenement->toggleFavori($userId);
        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/inscription', name: 'api_evenement_inscrire', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscrire(string $id, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$this->isParticipant()) {
            return $this->error('Seuls les étudiants et les médecins peuvent s\'inscrire.', 403);
        }

        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        [$userId, $userNom] = $this->auteur();
        $public = $evenement->getPublicCible();

        $erreur = match (true) {
            $evenement->getAuteurId() === $userId => ['Vous ne pouvez pas vous inscrire à votre propre évènement.', 400],
            !$this->isRoleAllowedForPublicCible($public) => [
                sprintf('Cet évènement est réservé %s.', $public === Evenement::PUBLIC_ETUDIANTS ? 'aux étudiants' : 'aux médecins'),
                403,
            ],
            $evenement->isInscritBy($userId) => ['Vous êtes déjà inscrit à cet évènement.', 409],
            $evenement->isEvenementTermine() => ['Cet évènement est déjà terminé.', 400],
            $evenement->isEvenementCommence() => ['Les inscriptions sont closes car l\'évènement a déjà commencé.', 400],
            $evenement->isDateLimiteDepassee() => ['La date limite d\'inscription est dépassée.', 400],
            $evenement->isComplet() => ['Cet évènement est complet.', 400],
            default => null,
        };

        if ($erreur) {
            return $this->error(...$erreur);
        }

        $modePaiement = null;
        $detailsCarte = null;

        if ($evenement->getPrix() > 0) {
            $payload = $this->readJson($request) ?? [];
            $modePaiement = $payload['modePaiement'] ?? null;

            $modesAutorises = $evenement->getModesPaiementAutorises();

            if (!is_string($modePaiement) || !in_array($modePaiement, $modesAutorises, true)) {
                $libelles = array_map(fn (string $m) => Evenement::MODES_PAIEMENT[$m], $modesAutorises);

                return $this->error(sprintf('Modes de paiement acceptés pour cet évènement : %s.', implode(', ', $libelles)), 422);
            }

            if ($modePaiement === Evenement::PAIEMENT_CARTE) {
                $validationCarte = $this->validerCarte($payload['carte'] ?? null);

                if (isset($validationCarte['errors'])) {
                    return $this->json([
                        'message' => 'Informations de carte bancaire invalides.',
                        'errors' => $validationCarte['errors'],
                    ], 422);
                }

                $detailsCarte = $validationCarte;
            }
        }

        $evenement->inscrireUser($userId);
        $evenement->quitterListeAttente($userId);

        if ($modePaiement !== null) {
            $evenement->setModePaiement($userId, $modePaiement);
        }

        if ($detailsCarte !== null) {
            $evenement->setDetailsPaiementCarte($userId, $detailsCarte);
        }

        $prefixe = $this->isGranted('ROLE_MEDECIN') ? 'Dr. ' : '';
        $userEmail = $this->currentUserEmail();
        $certificat = null;

        if ($userEmail !== null) {
            $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $userEmail);

            if (!$certificat) {
                $certificat = (new Certificat())
                    ->setEvenement($evenement)
                    ->setParticipantEmail($userEmail)
                    ->setType('attestation_inscription')
                    ->setNomBeneficiaire($prefixe . $userNom)
                    ->setTitreActivite((string) $evenement->getTitre())
                    ->setCategorie($evenement->getTypeEvenement())
                    ->setNomMedecin($evenement->getAuteurNom())
                    ->setDureeMinutes($evenement->getDuree() !== null ? $evenement->getDuree() * 60 : null);

                if (($user = $this->getUser()) instanceof Etudiant) {
                    $certificat->setEtudiant($user);
                }

                $dm->persist($certificat);
            }
        }

        if ($evenement->getAuteurId() !== null) {
            $message = sprintf('%s%s s\'est inscrit(e) à votre évènement « %s ».', $prefixe, $userNom, $evenement->getTitre());

            if ($modePaiement !== null) {
                $message .= sprintf(' Mode de paiement : %s.', Evenement::MODES_PAIEMENT[$modePaiement]);
                if ($detailsCarte !== null) {
                    $message .= sprintf(' (Carte •••• %s)', $detailsCarte['derniers4']);
                }
            }

            if ($evenement->isPaiementRequis()) {
                $message .= ' Paiement à confirmer.';
            }

            $dm->persist(
                $this->notification('nouvelle_inscription', 'Nouvelle inscription', $message, '/dashboard/medecin/evenements')
                    ->setDestinataireUserId($evenement->getAuteurId())
            );
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId, $certificat));
    }

    #[Route('/evenements/{id}/inscription', name: 'api_evenement_desinscrire', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function desinscrire(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if (!$evenement->isInscritBy($userId)) {
            return $this->error('Vous n\'êtes pas inscrit à cet évènement.', 400);
        }

        if ($evenement->isEvenementCommence()) {
            return $this->error('Impossible de se désinscrire car l\'évènement a déjà commencé.', 400);
        }

        $etaitComplet = $evenement->isComplet();
        $evenement->desinscrireUser($userId);
        $userEmail = $this->currentUserEmail();

        if ($userEmail !== null && $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $userEmail)) {
            $dm->remove($certificat);
        }

        if ($etaitComplet) {
            $this->notifierListeAttente($evenement, $dm);
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/liste-attente', name: 'api_evenement_rejoindre_attente', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function rejoindreAttente(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$this->isParticipant()) {
            return $this->error('Seuls les étudiants et les médecins peuvent rejoindre la liste d\'attente.', 403);
        }

        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        $erreur = match (true) {
            $evenement->getAuteurId() === $userId => ['Vous organisez cet évènement.', 400],
            !$this->isRoleAllowedForPublicCible($evenement->getPublicCible()) => ['Accès refusé à cet évènement.', 403],
            $evenement->isInscritBy($userId) => ['Vous êtes déjà inscrit à cet évènement.', 409],
            $evenement->getPositionListeAttente($userId) !== null => ['Vous êtes déjà sur la liste d\'attente.', 409],
            $evenement->isEvenementCommence(), $evenement->isEvenementTermine(), $evenement->isDateLimiteDepassee() => ['Les inscriptions sont closes.', 400],
            !$evenement->isComplet() => ['Des places sont disponibles : inscrivez-vous directement.', 400],
            default => null,
        };

        if ($erreur) {
            return $this->error(...$erreur);
        }

        $evenement->rejoindreListeAttente($userId);
        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/liste-attente', name: 'api_evenement_quitter_attente', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function quitterAttente(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();
        $evenement->quitterListeAttente($userId);
        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/attestation', name: 'api_evenement_attestation', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function attestation(string $id, EvenementRepository $repo): JsonResponse
    {
        $resultat = $this->chargerAttestation($repo, $id, 'accéder à');

        if ($resultat instanceof JsonResponse) {
            return $resultat;
        }

        [$evenement, $certificat] = $resultat;

        return $this->json([
            'id' => $certificat->getId(),
            'numero' => $certificat->getNumero(),
            'type' => $certificat->getType(),
            'nomBeneficiaire' => $certificat->getNomBeneficiaire(),
            'participantEmail' => $certificat->getParticipantEmail(),
            'titreActivite' => $certificat->getTitreActivite(),
            'categorie' => $certificat->getCategorie(),
            'modeEvenement' => $evenement->getModeEvenement(),
            'specialite' => $evenement->getSpecialite(),
            'nomMedecin' => $certificat->getNomMedecin(),
            'dateDebut' => $this->atom($evenement->getDateDebut()),
            'dateFin' => $this->atom($evenement->getDateFin()),
            'localisation' => $evenement->getLocalisation(),
            'duree' => $evenement->getDuree(),
            'prix' => $evenement->getPrix(),
            'delivreLe' => $this->atom($certificat->getDelivreLe()),
        ]);
    }

    #[Route('/evenements/{id}/attestation/pdf', name: 'api_evenement_attestation_pdf', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function attestationPdf(string $id, EvenementRepository $repo): Response
    {
        $resultat = $this->chargerAttestation($repo, $id, 'télécharger');

        if ($resultat instanceof JsonResponse) {
            return $resultat;
        }

        [$evenement, $certificat] = $resultat;

        $options = new Options();
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('isRemoteEnabled', false);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($this->htmlAttestation($evenement, $certificat));
        $dompdf->setPaper('A4', 'landscape');
        $dompdf->render();

        return new Response($dompdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('attachment; filename="attestation-%s.pdf"', $certificat->getNumero()),
        ]);
    }

    #[Route('/evenements/{id}/note', name: 'api_evenement_noter', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function noter(string $id, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$this->isParticipant()) {
            return $this->error('Seuls les étudiants et les médecins peuvent noter un évènement.', 403);
        }

        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if ($evenement->getAuteurId() === $userId) {
            return $this->error('Vous ne pouvez pas noter votre propre évènement.', 403);
        }

        if (!$evenement->isInscritBy($userId)) {
            return $this->error('Vous devez être inscrit à cet évènement pour le noter.', 403);
        }

        if (!$evenement->isPaiementConfirme($userId)) {
            return $this->error('Votre paiement doit être confirmé par le médecin organisateur pour donner votre avis.', 403);
        }

        if (($data = $this->readJson($request)) === null) {
            return $this->error('JSON invalide.', 400);
        }

        $note = filter_var($data['note'] ?? null, FILTER_VALIDATE_INT);

        if ($note === false || $note < 1 || $note > 5) {
            return $this->error('La note doit être un entier compris entre 1 et 5.', 422);
        }

        $evenement->setNoteUser($userId, $note);
        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/note', name: 'api_evenement_supprimer_note', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function supprimerNote(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if (!$evenement->supprimerNoteUser($userId)) {
            return $this->error('Aucune note à supprimer pour cet évènement.', 404);
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements/{id}/avis', name: 'api_evenement_avis', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function listerAvis(string $id, EvenementRepository $repo): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if ($evenement->getAuteurId() !== $userId
            && !$this->isGranted('ROLE_ADMIN')
            && !$this->isRoleAllowedForPublicCible($evenement->getPublicCible())
        ) {
            return $this->error('Accès refusé à cet évènement.', 403);
        }

        return $this->reponseAvis($evenement, $userId);
    }

    #[Route('/evenements/{id}/avis', name: 'api_evenement_publier_avis', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function publierAvis(string $id, Request $request, EvenementRepository $repo, DocumentManager $dm, FiltreGrosMots $filtre): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        [$userId, $userNom] = $this->auteur();

        if (!$this->peutPublierAvis($evenement, $userId)) {
            return $this->error('Seuls les inscrits, avec un paiement confirmé, peuvent donner un avis.', 403);
        }

        $commentaire = $this->readJson($request)['commentaire'] ?? null;
        $commentaire = is_string($commentaire) ? trim($commentaire) : '';

        if ($commentaire === '' || mb_strlen($commentaire) > 500) {
            return $this->error('L\'avis doit contenir entre 1 et 500 caractères.', 422);
        }

        if ($filtre->contientGrosMot($commentaire)) {
            return $this->error('Votre avis contient des propos grossiers. Reformulez-le pour le publier.', 422);
        }

        $prefixe = $this->isGranted('ROLE_MEDECIN') ? 'Dr. ' : '';
        $evenement->publierAvis($userId, $prefixe . $userNom, $commentaire);
        $dm->flush();

        return $this->reponseAvis($evenement, $userId);
    }

    #[Route('/evenements/{id}/avis', name: 'api_evenement_retirer_avis', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function retirerAvis(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if (!($evenement->getAvisDe($userId)['commentaire'] ?? null)) {
            return $this->error('Aucun avis à supprimer.', 404);
        }

        $evenement->retirerAvis($userId);
        $dm->flush();

        return $this->reponseAvis($evenement, $userId);
    }

    #[Route('/evenements/{id}/avis/{avisId}/masquer', name: 'api_evenement_masquer_avis', methods: ['PATCH'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function masquerUnAvis(string $id, string $avisId, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()) {
            return $this->error('Seul le créateur de l\'évènement peut masquer un avis.', 403);
        }

        if (!($evenement->getAvisDe($avisId)['commentaire'] ?? null)) {
            return $this->error('Avis introuvable.', 404);
        }

        $evenement->masquerAvis($avisId, (bool) ($this->readJson($request)['masque'] ?? true));
        $dm->flush();

        return $this->reponseAvis($evenement, $this->currentUserId());
    }

    #[Route('/evenements/{id}/avis/{avisId}/signaler', name: 'api_evenement_signaler_avis', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function signalerUnAvis(string $id, string $avisId, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()) {
            return $this->error('Seul le créateur de l\'évènement peut signaler un avis.', 403);
        }

        $avis = $evenement->getAvisDe($avisId);

        if (!($avis['commentaire'] ?? null)) {
            return $this->error('Avis introuvable.', 404);
        }

        if ($avis['signale'] ?? false) {
            return $this->error('Cet avis est déjà signalé.', 409);
        }

        $motif = trim((string) ($this->readJson($request)['motif'] ?? ''));

        if ($motif === '' || mb_strlen($motif) > 300) {
            return $this->error('Indiquez un motif de 300 caractères maximum.', 422);
        }

        $evenement->signalerAvis($avisId, $motif);

        $message = sprintf(
            'Avis de %s signalé sur l\'évènement « %s ». Motif : %s. Avis : « %s »',
            $avis['auteurNom'], $evenement->getTitre(), $motif, $avis['commentaire']
        );
        $dm->persist(
            $this->notification('avis_signale', 'Avis signalé', $message, '/dashboard/admin/evenements')
                ->setDestinataireRole('ROLE_ADMIN')
        );
        $dm->flush();

        return $this->reponseAvis($evenement, $this->currentUserId());
    }

    #[Route('/evenements/{id}/inscrits', name: 'api_evenement_inscrits', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function inscrits(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()) {
            return $this->error('Seul le créateur de l\'évènement peut voir la liste des inscrits.', 403);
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
            fn (string $userId) => $this->serializeInscrit($userId, $users[$userId] ?? null) + [
                'modePaiement' => $evenement->getModePaiement($userId),
                'carteDerniers4' => $evenement->getDetailsPaiementCarte($userId)['derniers4'] ?? null,
                'paiementRequis' => $evenement->isPaiementRequis(),
                'paiementConfirme' => $evenement->isPaiementConfirme($userId),
                'datePaiementConfirme' => $evenement->getDatePaiementConfirme($userId),
            ],
            $ids
        ));
    }

    #[Route('/evenements/{id}/inscrits/{userId}/paiement', name: 'api_evenement_confirmer_paiement', methods: ['PATCH'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function confirmerPaiement(string $id, string $userId, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()) {
            return $this->error('Seul le créateur de l\'évènement peut confirmer un paiement.', 403);
        }

        if (!$evenement->isInscritBy($userId)) {
            return $this->error('Cet utilisateur n\'est pas inscrit à cet évènement.', 404);
        }

        if (!$evenement->isPaiementRequis()) {
            return $this->error('Cet évènement est gratuit.', 400);
        }

        if ($evenement->isPaiementConfirme($userId)) {
            return $this->error('Ce paiement est déjà confirmé.', 409);
        }

        $evenement->confirmerPaiement($userId);

        $userClass = $dm->getClassMetadata(get_class($this->getUser()))->rootDocumentName;
        $participant = $dm->getRepository($userClass)->find($userId);
        $espace = $participant && in_array('ROLE_MEDECIN', $participant->getRoles(), true) ? 'medecin' : 'etudiant';

        $dm->persist(
            $this->notification(
                'paiement_confirme',
                'Paiement confirmé',
                sprintf('Votre paiement pour l\'évènement « %s » a été confirmé.', $evenement->getTitre()),
                sprintf('/dashboard/%s/evenements', $espace)
            )->setDestinataireUserId($userId)
        );
        $dm->flush();

        return $this->json([
            'id' => $userId,
            'paiementConfirme' => true,
            'datePaiementConfirme' => $evenement->getDatePaiementConfirme($userId),
        ]);
    }

    #[Route('/evenements/{id}/messages', name: 'api_evenement_messages', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function messages(string $id, EvenementRepository $repo, MessageEvenementRepository $messages): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if (!$evenement->peutAccederDiscussion($userId)) {
            return $this->error('Vous n\'avez pas accès à cette discussion.', 403);
        }

        return $this->json(array_map(
            fn (MessageEvenement $m) => $this->serializeMessage($m, $evenement, $userId),
            $messages->findDerniers($id)
        ));
    }

    #[Route('/evenements/{id}/messages', name: 'api_evenement_envoyer_message', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function envoyerMessage(string $id, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        [$userId, $userNom] = $this->auteur();

        if (!$evenement->peutAccederDiscussion($userId)) {
            return $this->error('Vous n\'avez pas accès à cette discussion.', 403);
        }

        $contenu = $this->readJson($request)['contenu'] ?? null;
        $contenu = is_string($contenu) ? trim($contenu) : '';

        if ($contenu === '' || mb_strlen($contenu) > 1000) {
            return $this->error('Le message doit contenir entre 1 et 1000 caractères.', 422);
        }

        $prefixe = $this->isGranted('ROLE_MEDECIN') ? 'Dr. ' : '';
        $message = new MessageEvenement($id, $userId, $prefixe . $userNom, $contenu);
        $dm->persist($message);
        $dm->flush();

        return $this->json($this->serializeMessage($message, $evenement, $userId), 201);
    }

    #[Route('/evenements/{id}', name: 'api_evenement_show', methods: ['GET'])]
    public function show(string $id, EvenementRepository $repo): JsonResponse
    {
        if (!$this->isParticipant() && !$this->isGranted('ROLE_ADMIN')) {
            return $this->error('Accès refusé.', 403);
        }

        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        $userId = $this->currentUserId();

        if (!$this->isGranted('ROLE_ADMIN')
            && $evenement->getAuteurId() !== $userId
            && ($evenement->getStatut() !== Evenement::STATUT_ACCEPTE
                || !$this->isRoleAllowedForPublicCible($evenement->getPublicCible()))
        ) {
            return $this->error('Accès refusé à cet évènement.', 403);
        }

        return $this->json($this->serialize($evenement, $userId));
    }

    #[Route('/evenements', name: 'api_evenement_index', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function index(EvenementRepository $repo): JsonResponse
    {
        $userId = $this->currentUserId();

        return $this->serializeAll($repo->findForMedecin($userId), $userId);
    }

    #[Route('/evenements', name: 'api_evenement_new', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function create(Request $request, DocumentManager $dm): JsonResponse
    {
        $validated = $this->lireFormulaire($request);

        if ($validated instanceof JsonResponse) {
            return $validated;
        }

        [$auteurId, $auteurNom] = $this->auteur();

        $evenement = $this->remplir(new Evenement(), $validated)
            ->setAuteurId($auteurId)
            ->setAuteurNom($auteurNom);
        $dm->persist($evenement);

        $message = sprintf('Dr. %s a proposé un nouvel évènement : « %s ».', $auteurNom, $evenement->getTitre());
        $dm->persist(
            $this->notification('nouvel_evenement', 'Nouvel évènement proposé', $message, '/dashboard/admin/evenements')
                ->setDestinataireRole('ROLE_ADMIN')
        );
        $dm->flush();

        return $this->json($this->serialize($evenement, $auteurId), 201);
    }

    #[Route('/evenements/{id}', name: 'api_evenement_edit', methods: ['PUT'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function update(string $id, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        $auteurId = $this->currentUserId();

        if ($evenement->getAuteurId() !== $auteurId) {
            return $this->error('Vous ne pouvez modifier que vos propres évènements.', 403);
        }

        $validated = $this->lireFormulaire($request);

        if ($validated instanceof JsonResponse) {
            return $validated;
        }

        $this->remplir($evenement, $validated)
            ->setMotifRefus(null)
            ->setDateDecision(null);
        $dm->flush();

        return $this->json($this->serialize($evenement, $auteurId));
    }

    #[Route('/evenements/{id}', name: 'api_evenement_delete', methods: ['DELETE'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function delete(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        if ($evenement->getAuteurId() !== $this->currentUserId()) {
            return $this->error('Vous ne pouvez supprimer que vos propres évènements.', 403);
        }

        foreach ($dm->getRepository(MessageEvenement::class)->findBy(['evenementId' => $id]) as $message) {
            $dm->remove($message);
        }

        $dm->remove($evenement);
        $dm->flush();

        return $this->json(['message' => 'Évènement supprimé avec succès.']);
    }

    #[Route('/admin/evenements', name: 'api_admin_evenement_index', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN')]
    public function adminIndex(Request $request, EvenementRepository $repo): JsonResponse
    {
        $statut = $request->query->get('statut');
        $valides = [Evenement::STATUT_EN_ATTENTE, Evenement::STATUT_ACCEPTE, Evenement::STATUT_REFUSE];

        if ($statut !== null && !in_array($statut, $valides, true)) {
            return $this->error('Statut invalide.', 400);
        }

        return $this->serializeAll($repo->findForAdmin($statut), $this->currentUserId());
    }

    #[Route('/admin/evenements/{id}/accepter', name: 'api_admin_evenement_accepter', methods: ['PATCH'])]
    #[IsGranted('ROLE_ADMIN')]
    public function accepter(string $id, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        $evenement
            ->setStatut(Evenement::STATUT_ACCEPTE)
            ->setMotifRefus(null)
            ->setDateDecision(new \DateTime());

        $titre = $evenement->getTitre();
        $auteurId = $evenement->getAuteurId();
        $lienMedecin = '/dashboard/medecin/evenements';

        if ($auteurId !== null) {
            $message = sprintf('Votre évènement « %s » a été accepté et publié sur la plateforme.', $titre);
            $dm->persist(
                $this->notification('evenement_accepte', 'Évènement accepté', $message, $lienMedecin)
                    ->setDestinataireUserId($auteurId)
            );
        }

        $public = $evenement->getPublicCible();

        if (in_array($public, [Evenement::PUBLIC_ETUDIANTS, Evenement::PUBLIC_LES_DEUX], true)) {
            $message = sprintf('Un nouvel évènement « %s » est désormais disponible.', $titre);
            $dm->persist(
                $this->notification('nouvel_evenement_publie', 'Nouvel évènement publié', $message, '/dashboard/etudiant/evenements')
                    ->setDestinataireRole('ROLE_ETUDIANT')
            );
        }

        if (in_array($public, [Evenement::PUBLIC_MEDECINS, Evenement::PUBLIC_LES_DEUX], true)) {
            $message = sprintf('Un nouvel évènement « %s » a été publié par Dr. %s.', $titre, $evenement->getAuteurNom() ?: 'un confrère');
            $dm->persist(
                $this->notification('nouvel_evenement_publie', 'Nouvel évènement publié', $message, $lienMedecin)
                    ->setDestinataireRole('ROLE_MEDECIN')
                    ->setExcludeUserId($auteurId)
            );
        }

        // Couvre le cas d'une capacité augmentée par l'organisateur
        $this->notifierListeAttente($evenement, $dm);

        $dm->flush();

        return $this->json($this->serialize($evenement, $this->currentUserId()));
    }

    #[Route('/admin/evenements/{id}/refuser', name: 'api_admin_evenement_refuser', methods: ['PATCH'])]
    #[IsGranted('ROLE_ADMIN')]
    public function refuser(string $id, Request $request, EvenementRepository $repo, DocumentManager $dm): JsonResponse
    {
        if (!$evenement = $repo->find($id)) {
            return $this->notFound();
        }

        $data = $request->getContent() !== '' ? ($this->readJson($request) ?? []) : [];
        $motif = trim((string) ($data['motifRefus'] ?? $data['motif'] ?? ''));

        $evenement
            ->setStatut(Evenement::STATUT_REFUSE)
            ->setMotifRefus($motif !== '' ? $motif : null)
            ->setDateDecision(new \DateTime());

        if ($evenement->getAuteurId() !== null) {
            $message = $motif !== ''
                ? sprintf('Votre évènement « %s » a été refusé. Motif : %s', $evenement->getTitre(), $motif)
                : sprintf('Votre évènement « %s » a été refusé par l\'administrateur.', $evenement->getTitre());
            $dm->persist(
                $this->notification('evenement_refuse', 'Évènement refusé', $message, '/dashboard/medecin/evenements')
                    ->setDestinataireUserId($evenement->getAuteurId())
            );
        }

        $dm->flush();

        return $this->json($this->serialize($evenement, $this->currentUserId()));
    }

    private function notifierListeAttente(Evenement $evenement, DocumentManager $dm): void
    {
        $ids = $evenement->getListeAttenteUserIds();

        if (!$ids || $evenement->isComplet() || !$evenement->isInscriptionOuverte()) {
            return;
        }

        $userClass = $dm->getClassMetadata(get_class($this->getUser()))->rootDocumentName;
        $message = sprintf(
            'Une place s\'est libérée pour l\'évènement « %s ». Inscrivez-vous vite : la première inscription l\'emporte.',
            $evenement->getTitre()
        );

        foreach ($dm->getRepository($userClass)->findBy(['id' => ['$in' => $ids]]) as $user) {
            $espace = in_array('ROLE_MEDECIN', $user->getRoles(), true) ? 'medecin' : 'etudiant';

            $dm->persist(
                $this->notification('place_disponible', 'Une place est disponible', $message, sprintf('/dashboard/%s/evenements', $espace))
                    ->setDestinataireUserId((string) $user->getId())
            );
        }
    }

    private function peutPublierAvis(Evenement $evenement, string $userId): bool
    {
        return $this->isParticipant()
            && $evenement->getAuteurId() !== $userId
            && $evenement->isInscritBy($userId)
            && $evenement->isPaiementConfirme($userId);
    }

    private function reponseAvis(Evenement $evenement, string $userId): JsonResponse
    {
        $estOrganisateur = $evenement->getAuteurId() === $userId;
        $moderateur = $estOrganisateur || $this->isGranted('ROLE_ADMIN');
        $liste = [];

        foreach ($evenement->getAvisEvenement() as $avisId => $avis) {
            $avisId = (string) $avisId;
            $estMoi = $avisId === $userId;
            $masque = $avis['masque'] ?? false;

            if (empty($avis['commentaire']) || ($masque && !$moderateur && !$estMoi)) {
                continue;
            }

            $liste[] = [
                'id' => $avisId,
                'auteurNom' => $avis['auteurNom'],
                'commentaire' => $avis['commentaire'],
                'date' => $avis['date'],
                'note' => $evenement->getNoteBy($avisId),
                'masque' => $masque,
                'signale' => $moderateur && ($avis['signale'] ?? false),
                'estMoi' => $estMoi,
            ];
        }

        usort($liste, fn (array $a, array $b) => $b['date'] <=> $a['date']);

        return $this->json([
            'avis' => $liste,
            'estOrganisateur' => $estOrganisateur,
            'peutPublier' => $this->peutPublierAvis($evenement, $userId),
        ]);
    }

    private function serializeMessage(MessageEvenement $m, Evenement $evenement, string $userId): array
    {
        return [
            'id' => $m->getId(),
            'auteurNom' => $m->getAuteurNom(),
            'contenu' => $m->getContenu(),
            'creeLe' => $this->atom($m->getCreeLe()),
            'estMoi' => $m->getAuteurId() === $userId,
            'estOrganisateur' => $m->getAuteurId() === $evenement->getAuteurId(),
        ];
    }

    private function validerCarte(mixed $carte): array
    {
        if (!is_array($carte)) {
            return ['errors' => ['carte' => 'Les informations de la carte bancaire sont obligatoires.']];
        }

        $errors = [];
        $titulaire = trim((string) ($carte['titulaire'] ?? ''));
        $numero = preg_replace('/\D+/', '', (string) ($carte['numero'] ?? ''));
        $expiration = trim((string) ($carte['expiration'] ?? ''));
        $cvv = preg_replace('/\D+/', '', (string) ($carte['cvv'] ?? ''));

        if ($titulaire === '' || mb_strlen($titulaire) < 3) {
            $errors['titulaire'] = 'Le nom du titulaire est obligatoire.';
        }

        if (!preg_match('/^\d{16}$/', $numero)) {
            $errors['numero'] = 'Le numéro de carte doit contenir exactement 16 chiffres.';
        }

        if (!preg_match('/^(0[1-9]|1[0-2])\/(\d{2})$/', $expiration, $m)) {
            $errors['expiration'] = 'La date d\'expiration doit être au format MM/AA.';
        } else {
            $mois = (int) $m[1];
            $annee = 2000 + (int) $m[2];
            $maintenant = new \DateTimeImmutable('first day of this month 00:00:00');
            $dateExp = (new \DateTimeImmutable())->setDate($annee, $mois, 1)->setTime(0, 0, 0);

            if ($dateExp < $maintenant) {
                $errors['expiration'] = 'La carte bancaire est expirée.';
            }
        }

        if (!preg_match('/^\d{3,4}$/', $cvv)) {
            $errors['cvv'] = 'Le code CVV doit contenir 3 ou 4 chiffres.';
        }

        if ($errors) {
            return ['errors' => $errors];
        }

        return [
            'titulaire' => $titulaire,
            'derniers4' => substr($numero, -4),
            'expiration' => $expiration,
        ];
    }

    private function signerBillet(string $evenementId, string $certificatId, string $userId): string
    {
        return hash_hmac('sha256', "$evenementId|$certificatId|$userId", (string) $this->getParameter('kernel.secret'));
    }

    private function htmlPage(string $titre, string $corps): string
    {
        $titre = htmlspecialchars($titre, ENT_QUOTES, 'UTF-8');

        return <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{$titre}</title>
    <style>
        body { margin: 0; padding: 16px; background: #FAF8F5; font-family: system-ui, sans-serif; color: #181919; }
        main { max-width: 420px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E6E1D5; border-radius: 18px; overflow: hidden; }
        h1 { margin: 0; padding: 22px; background: #0F3D3E; color: #FFFFFF; font-family: Georgia, serif; font-size: 26px; border-bottom: 4px solid #D4AF37; }
        section { padding: 8px 22px 16px; }
        dl { margin: 0; padding: 12px 0; border-bottom: 1px dashed #E6E1D5; }
        dt { font-size: 13px; color: #737873; }
        dd { margin: 4px 0 0; font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
        p { font-weight: 600; color: #0F3D3E; text-align: center; }
    </style>
</head>
<body>
    <main>
        <h1>{$titre}</h1>
        <section>{$corps}</section>
    </main>
</body>
</html>
HTML;
    }

    private function error(string $message, int $status): JsonResponse
    {
        return $this->json(['message' => $message], $status);
    }

    private function notFound(): JsonResponse
    {
        return $this->error('Évènement introuvable.', 404);
    }

    private function findAccepte(EvenementRepository $repo, string $id): ?Evenement
    {
        $evenement = $repo->find($id);

        return $evenement && $evenement->getStatut() === Evenement::STATUT_ACCEPTE ? $evenement : null;
    }

    private function readJson(Request $request): ?array
    {
        try {
            return $request->toArray();
        } catch (\Throwable) {
            return null;
        }
    }

    private function lireFormulaire(Request $request): array|JsonResponse
    {
        if (($data = $this->readJson($request)) === null) {
            return $this->error('JSON invalide.', 400);
        }

        $validated = $this->validatePayload($data);

        return isset($validated['errors'])
            ? $this->json(['message' => 'Formulaire invalide.', 'errors' => $validated['errors']], 422)
            : $validated;
    }

    private function remplir(Evenement $evenement, array $v): Evenement
    {
        if (array_key_exists('rib', $v)) {
            $evenement->setRib($v['rib']);
        }

        return $evenement
            ->setTitre($v['titre'])
            ->setTypeEvenement($v['typeEvenement'])
            ->setModeEvenement($v['modeEvenement'])
            ->setSpecialites($v['specialites'])
            ->setPublicCible($v['publicCible'])
            ->setDescription($v['description'])
            ->setProgramme($v['programme'])
            ->setObjectifs($v['objectifs'])
            ->setDateDebut($v['debut'])
            ->setDateFin($v['fin'])
            ->setDateLimiteInscription($v['dateLimiteInscription'])
            ->setLocalisation($v['localisation'])
            ->setLienVisio($v['lienVisio'])
            ->setNombreDeParticipant($v['nombre'])
            ->setPrix($v['prix'])
            ->setStatut(Evenement::STATUT_EN_ATTENTE);
    }

    private function notification(string $type, string $titre, string $message, string $lien): Notification
    {
        return (new Notification())->setType($type)->setTitre($titre)->setMessage($message)->setLien($lien);
    }

    private function chargerAttestation(EvenementRepository $repo, string $id, string $action): array|JsonResponse
    {
        if (!$evenement = $this->findAccepte($repo, $id)) {
            return $this->notFound();
        }

        if (!$evenement->isInscritBy($this->currentUserId())) {
            return $this->error("Vous devez être inscrit à cet évènement pour $action votre attestation.", 403);
        }

        if (!$evenement->isPaiementConfirme($this->currentUserId())) {
            return $this->error("Votre paiement doit être confirmé par le médecin organisateur pour $action votre attestation.", 403);
        }

        if (($email = $this->currentUserEmail()) === null) {
            return $this->error('Impossible de récupérer l\'email de l\'utilisateur.', 400);
        }

        $certificat = $this->certificatRepo->findOneByEvenementAndEmail($evenement, $email);

        return $certificat ? [$evenement, $certificat] : $this->error('Attestation d\'inscription introuvable.', 404);
    }

    private function htmlAttestation(Evenement $evenement, Certificat $certificat): string
    {
        $h = fn (mixed $valeur): string => htmlspecialchars((string) $valeur, ENT_QUOTES, 'UTF-8');
        $types = ['congres' => 'Congrès', 'conference' => 'Conférence', 'seminaire' => 'Séminaire'];
        $modes = [
            Evenement::MODE_PRESENTIEL => 'Présentiel',
            Evenement::MODE_ONLINE => 'Online',
            Evenement::MODE_HYBRIDE => 'Hybride',
        ];
        $cle = (string) $certificat->getCategorie();
        $cleMode = (string) $evenement->getModeEvenement();

        $numero = $h($certificat->getNumero());
        $nom = $h($certificat->getNomBeneficiaire());
        $email = $h($certificat->getParticipantEmail());
        $titre = $h($certificat->getTitreActivite());
        $categorie = $h($types[$cle] ?? ($cle !== '' ? $cle : '—'));
        $mode = $h($modes[$cleMode] ?? ($cleMode !== '' ? $cleMode : '—'));
        $specialite = $h($evenement->getSpecialite() ?: '—');
        $localisation = $h($evenement->getLocalisation() ?: ($cleMode === Evenement::MODE_ONLINE ? 'En ligne' : '—'));
        $organisateur = $h($certificat->getNomMedecin() ?: '—');
        $duree = $evenement->getDuree() !== null ? $evenement->getDuree() . ' h' : '—';
        $dateDebut = $evenement->getDateDebut()?->format('d/m/Y à H:i') ?? '—';
        $dateFin = $evenement->getDateFin()?->format('d/m/Y à H:i') ?? '—';
        $delivreLe = $certificat->getDelivreLe()->format('d/m/Y à H:i');

        return <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <style>
        @page { margin: 20px; }
        body { font-family: DejaVu Sans, sans-serif; color: #181919; margin: 0; padding: 0; }
        .border-outer { border: 4px solid #D4AF37; padding: 10px; background: #FFFFFF; }
        .border-inner { border: 1.5px solid #0F3D3E; padding: 36px 48px; background: #FAF8F5; text-align: center; }
        .numero { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #2A6B59; font-weight: bold; margin-bottom: 12px; }
        .title { font-family: DejaVu Serif, serif; font-size: 34px; color: #0F3D3E; margin: 0 0 22px 0; }
        .divider { width: 120px; height: 2px; background: #D4AF37; margin: 0 auto 24px auto; }
        .label { font-size: 13px; color: #4A4D4A; margin: 6px 0; }
        .name { font-family: DejaVu Serif, serif; font-size: 28px; font-weight: bold; color: #0F3D3E; margin: 8px 0 4px 0; }
        .email { font-size: 12px; color: #737873; margin-bottom: 20px; }
        .event-title { font-size: 20px; font-weight: bold; color: #2A6B59; margin: 10px 0 26px 0; }
        table.details { width: 100%; border-collapse: collapse; margin: 0 auto 24px auto; border-top: 1px solid #E6E1D5; border-bottom: 1px solid #E6E1D5; }
        table.details td { width: 50%; padding: 10px 14px; font-size: 12px; color: #4A4D4A; text-align: left; }
        table.details strong { color: #0F3D3E; }
        .footer { font-size: 11px; color: #737873; margin-top: 16px; }
    </style>
</head>
<body>
    <div class="border-outer">
        <div class="border-inner">
            <div class="numero">N° {$numero}</div>
            <h1 class="title">Attestation d'inscription</h1>
            <div class="divider"></div>
            <p class="label">Il est certifié que</p>
            <div class="name">{$nom}</div>
            <div class="email">{$email}</div>
            <p class="label">est dûment inscrit(e) à l'évènement</p>
            <div class="event-title">« {$titre} »</div>
            <table class="details">
                <tr><td><strong>Type :</strong> {$categorie}</td><td><strong>Mode :</strong> {$mode}</td></tr>
                <tr><td><strong>Spécialité :</strong> {$specialite}</td><td><strong>Durée :</strong> {$duree}</td></tr>
                <tr><td><strong>Date de début :</strong> {$dateDebut}</td><td><strong>Date de fin :</strong> {$dateFin}</td></tr>
                <tr><td><strong>Lieu :</strong> {$localisation}</td><td><strong>Organisé par :</strong> {$organisateur}</td></tr>
            </table>
            <p class="footer">Délivrée le {$delivreLe}</p>
        </div>
    </div>
</body>
</html>
HTML;
    }

    private function isParticipant(): bool
    {
        return $this->isGranted('ROLE_ETUDIANT') || $this->isGranted('ROLE_MEDECIN');
    }

    private function publicsVisibles(): ?array
    {
        return match (true) {
            $this->isGranted('ROLE_ADMIN') => null,
            $this->isGranted('ROLE_MEDECIN') => [Evenement::PUBLIC_MEDECINS, Evenement::PUBLIC_LES_DEUX],
            $this->isGranted('ROLE_ETUDIANT') => [Evenement::PUBLIC_ETUDIANTS, Evenement::PUBLIC_LES_DEUX],
            default => null,
        };
    }

    private function isRoleAllowedForPublicCible(?string $publicCible): bool
    {
        return match ($publicCible) {
            Evenement::PUBLIC_LES_DEUX => $this->isParticipant(),
            Evenement::PUBLIC_ETUDIANTS => $this->isGranted('ROLE_ETUDIANT'),
            Evenement::PUBLIC_MEDECINS => $this->isGranted('ROLE_MEDECIN'),
            default => false,
        };
    }

    private function validatePayload(array $data): array
    {
        $errors = [];
        $texte = fn (string $champ): string => trim((string) ($data[$champ] ?? ''));
        $valeurs = [];

        foreach (['titre', 'description', 'programme', 'objectifs'] as $champ) {
            if (($valeurs[$champ] = $texte($champ)) === '') {
                $errors[$champ] = 'Ce champ est obligatoire.';
            }
        }

        $specialites = $data['specialites'] ?? null;

        if (!is_array($specialites) || !$specialites) {
            $errors['specialites'] = 'Veuillez choisir au moins une spécialité.';
        } elseif (array_filter($specialites, fn (mixed $s) => !in_array($s, Evenement::SPECIALITES, true))) {
            $errors['specialites'] = 'Une spécialité sélectionnée est invalide.';
        } else {
            $valeurs['specialites'] = $specialites;
        }

        if (!in_array($valeurs['typeEvenement'] = $texte('typeEvenement'), Evenement::TYPES, true)) {
            $errors['typeEvenement'] = "Le type d'évènement doit être Congrès, Conférence ou Séminaire.";
        }

        if (!in_array($valeurs['modeEvenement'] = $texte('modeEvenement'), Evenement::MODES, true)) {
            $errors['modeEvenement'] = "Le mode d'évènement doit être Présentiel, Online ou Hybride.";
        }

        if (!in_array($valeurs['publicCible'] = $texte('publicCible'), Evenement::PUBLICS_CIBLES, true)) {
            $errors['publicCible'] = 'Le public cible doit être Étudiants, Médecins ou Les deux.';
        }

        $mode = $valeurs['modeEvenement'];
        $valeurs['localisation'] = $mode === Evenement::MODE_ONLINE ? '' : $texte('localisation');
        $valeurs['lienVisio'] = $mode === Evenement::MODE_PRESENTIEL ? null : $texte('lienVisio');

        if ($mode !== Evenement::MODE_ONLINE && $valeurs['localisation'] === '') {
            $errors['localisation'] = 'La localisation est obligatoire.';
        }

        if ($mode !== Evenement::MODE_PRESENTIEL
            && (!filter_var($valeurs['lienVisio'], FILTER_VALIDATE_URL)
                || !preg_match('#^https?://#i', $valeurs['lienVisio']))
        ) {
            $errors['lienVisio'] = 'Veuillez saisir un lien valide (https://...).';
        }

        $debut = $this->parseDate($data['dateDebut'] ?? null, 'dateDebut', 'La date de début', $errors);
        $fin = $this->parseDate($data['dateFin'] ?? null, 'dateFin', 'La date de fin', $errors);

        if ($debut && $fin && $fin <= $debut) {
            $errors['dateFin'] = 'La date de fin doit être postérieure à la date de début.';
        }

        $limite = null;

        if (!empty($data['dateLimiteInscription'])) {
            $limite = $this->parseDate($data['dateLimiteInscription'], 'dateLimiteInscription', "La date limite d'inscription", $errors);

            if ($limite && $debut && $limite > $debut) {
                $errors['dateLimiteInscription'] = "La date limite d'inscription ne peut pas être postérieure à la date de début.";
            }
        }

        $nombre = filter_var($data['nombreDeParticipant'] ?? null, FILTER_VALIDATE_INT);

        if ($nombre === false || $nombre < 1) {
            $errors['nombreDeParticipant'] = 'Le nombre de participants doit être supérieur à 0.';
        }

        $prix = filter_var($data['prix'] ?? null, FILTER_VALIDATE_FLOAT);

        if ($prix === false || $prix < 0) {
            $errors['prix'] = 'Le prix ne peut pas être négatif.';
        }

        if (array_key_exists('rib', $data)) {
            $rib = preg_replace('/[\s-]+/', '', $texte('rib'));

            if ($rib !== '' && $prix > 0 && !preg_match('/^\d{20}$/', $rib)) {
                $errors['rib'] = 'Le RIB doit contenir exactement 20 chiffres.';
            }

            $valeurs['rib'] = $rib !== '' && $prix > 0 ? $rib : null;
        }

        return $errors ? ['errors' => $errors] : $valeurs + [
            'debut' => $debut,
            'fin' => $fin,
            'dateLimiteInscription' => $limite,
            'nombre' => (int) $nombre,
            'prix' => (float) $prix,
        ];
    }

    private function parseDate(mixed $value, string $key, string $label, array &$errors): ?\DateTime
    {
        if (empty($value)) {
            $errors[$key] = "$label est obligatoire.";
            return null;
        }

        try {
            return new \DateTime((string) $value, new \DateTimeZone('Africa/Tunis'));
        } catch (\Exception) {
            $errors[$key] = "$label est invalide.";
            return null;
        }
    }

    private function currentUserId(): ?string
    {
        if (!$u = $this->getUser()) {
            return null;
        }

        return method_exists($u, 'getId') ? (string) $u->getId() : $u->getUserIdentifier();
    }

    private function currentUserEmail(): ?string
    {
        if (!$u = $this->getUser()) {
            return null;
        }

        return method_exists($u, 'getEmail') ? (string) $u->getEmail() : $u->getUserIdentifier();
    }

    private function nomComplet(object $u): string
    {
        $nom = trim(
            (method_exists($u, 'getPrenom') ? (string) $u->getPrenom() : '') . ' ' .
            (method_exists($u, 'getNom') ? (string) $u->getNom() : '')
        );

        return $nom !== '' ? $nom : $u->getUserIdentifier();
    }

    private function auteur(): array
    {
        return [$this->currentUserId(), $this->nomComplet($this->getUser())];
    }

    private function serializeInscrit(string $userId, ?object $user): array
    {
        if ($user === null) {
            return ['id' => $userId, 'nom' => 'Utilisateur introuvable', 'email' => null, 'role' => null];
        }

        $roles = $user->getRoles();

        return [
            'id' => $userId,
            'nom' => $this->nomComplet($user),
            'email' => method_exists($user, 'getEmail') ? $user->getEmail() : $user->getUserIdentifier(),
            'role' => match (true) {
                in_array('ROLE_MEDECIN', $roles, true) => 'medecin',
                in_array('ROLE_ETUDIANT', $roles, true) => 'etudiant',
                default => null,
            },
        ];
    }

    private function atom(?\DateTimeInterface $date): ?string
    {
        return $date?->format(\DateTimeInterface::ATOM);
    }

    private function serializeAll(array $evenements, ?string $userId): JsonResponse
    {
        return $this->json(array_map(fn (Evenement $e) => $this->serialize($e, $userId), $evenements));
    }

    private function serialize(Evenement $e, ?string $userId = null, ?Certificat $certificat = null): array
    {
        $userId ??= $this->currentUserId();
        $isMine = $userId !== null && $e->getAuteurId() === $userId;
        $isInscrit = $e->isInscritBy($userId);

        if ($certificat === null && $isInscrit && ($email = $this->currentUserEmail()) !== null) {
            $certificat = $this->certificatRepo->findOneByEvenementAndEmail($e, $email);
        }

        $peutVoirDetails = $userId !== null
            && ($isMine
                || $this->isGranted('ROLE_ADMIN')
                || ($e->getStatut() === Evenement::STATUT_ACCEPTE
                    && $this->isRoleAllowedForPublicCible($e->getPublicCible())));

        return [
            'rib' => $peutVoirDetails && $e->getPrix() > 0 ? $e->getRib() : null,
            'id' => $e->getId(),
            'titre' => $e->getTitre(),
            'typeEvenement' => $e->getTypeEvenement(),
            'modeEvenement' => $e->getModeEvenement(),
            'specialite' => $e->getSpecialite(),
            'specialites' => $e->getSpecialites(),
            'publicCible' => $e->getPublicCible(),
            'description' => $e->getDescription(),
            'programme' => $e->getProgramme(),
            'objectifs' => $e->getObjectifs(),
            'dateDebut' => $this->atom($e->getDateDebut()),
            'dateFin' => $this->atom($e->getDateFin()),
            'dateLimiteInscription' => $this->atom($e->getDateLimiteInscription()),
            'duree' => $e->getDuree(),
            'localisation' => $e->getLocalisation(),
            'lienVisio' => $e->getModeEvenement() !== Evenement::MODE_PRESENTIEL
                && ($isMine
                    || $this->isGranted('ROLE_ADMIN')
                    || ($e->isPaiementRequis()
                        ? $isInscrit && $e->isPaiementConfirme($userId)
                        : $peutVoirDetails || $isInscrit))
                ? $e->getLienVisio()
                : null,
            'paiementRequis' => $e->isPaiementRequis(),
            'paiementConfirme' => $isInscrit && $e->isPaiementConfirme($userId),
            'nombreDeParticipant' => $e->getNombreDeParticipant(),
            'nombreInscrits' => $e->getNombreInscrits(),
            'placesRestantes' => $e->getPlacesRestantes(),
            'isComplet' => $e->isComplet(),
            'enListeAttente' => $e->getPositionListeAttente($userId) !== null,
            'positionListeAttente' => $e->getPositionListeAttente($userId),
            'nombreEnAttente' => count($e->getListeAttenteUserIds()),
            'peutRejoindreListeAttente' => $userId !== null
                && $this->isParticipant()
                && !$isMine
                && !$isInscrit
                && $e->getStatut() === Evenement::STATUT_ACCEPTE
                && $this->isRoleAllowedForPublicCible($e->getPublicCible())
                && $e->isComplet()
                && !$e->isDateLimiteDepassee()
                && !$e->isEvenementCommence()
                && !$e->isEvenementTermine()
                && $e->getPositionListeAttente($userId) === null,
            'isDateLimiteDepassee' => $e->isDateLimiteDepassee(),
            'isEvenementCommence' => $e->isEvenementCommence(),
            'isEvenementTermine' => $e->isEvenementTermine(),
            'isInscriptionOuverte' => $e->isInscriptionOuverte(),
            'prix' => $e->getPrix(),
            'statut' => $e->getStatut(),
            'auteurNom' => $e->getAuteurNom(),
            'motifRefus' => $e->getMotifRefus(),
            'dateDecision' => $this->atom($e->getDateDecision()),
            'isMine' => $isMine,
            'isFavori' => $e->isFavoriBy($userId),
            'isInscrit' => $isInscrit,
            'peutDiscuter' => $e->peutAccederDiscussion($userId),
            'modePaiement' => $e->getModePaiement($userId),
            'carteDerniers4' => $e->getDetailsPaiementCarte($userId)['derniers4'] ?? null,
            'attestationId' => $certificat?->getId(),
            'billetUrl' => $isInscrit && $certificat
                ? $this->generateUrl('api_billet_public', [
                    'id' => $e->getId(),
                    'certificatId' => $certificat->getId(),
                    'userId' => $userId,
                    'signature' => $this->signerBillet((string) $e->getId(), (string) $certificat->getId(), $userId),
                ])
                : null,
            'attestationNumero' => $certificat?->getNumero(),
            'attestationDelivreLe' => $this->atom($certificat?->getDelivreLe()),
            'peutSinscrire' => $userId !== null
                && !$isMine
                && $e->isInscriptionOuverte()
                && $this->isRoleAllowedForPublicCible($e->getPublicCible()),
            'noteMoyenne' => $e->getNoteMoyenne(),
            'nombreNotes' => $e->getNombreNotes(),
            'maNote' => $e->getNoteBy($userId),
            'peutNoter' => $userId !== null
                && $this->isParticipant()
                && !$isMine
                && $e->getStatut() === Evenement::STATUT_ACCEPTE
                && $isInscrit
                && $e->isPaiementConfirme($userId),
        ];
    }
}