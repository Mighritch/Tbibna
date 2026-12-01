<?php

namespace App\Controller;

use App\Document\Activite;
use App\Document\Notification;
use App\Repository\ActiviteRepository;
use Doctrine\ODM\MongoDB\DocumentManager;
use Doctrine\ODM\MongoDB\DocumentNotFoundException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Contracts\HttpClient\HttpClientInterface;

#[Route('/api/admin/activites')]
#[IsGranted('ROLE_ADMIN')]
class AdminActiviteController extends AbstractController
{
    public function __construct(
        private HttpClientInterface $httpClient,
        private HubInterface $hub,
    ) {}

    #[Route('', name: 'app_admin_activite_index', methods: ['GET'])]
    public function index(
        ActiviteRepository $activiteRepository
    ): Response {
        $activites = $activiteRepository->findBy(
            [],
            ['createdAt' => 'DESC']
        );

        $data = array_map(
            function (Activite $activite) {
                $medecinNom = null;

                try {
                    $medecin = $activite->getMedecin();

                    if ($medecin) {
                        if (method_exists($medecin, 'getUser')) {
                            $user = $medecin->getUser();

                            if ($user) {
                                $prenom = method_exists($user, 'getPrenom')
                                    ? ($user->getPrenom() ?? '')
                                    : '';

                                $nom = method_exists($user, 'getNom')
                                    ? ($user->getNom() ?? '')
                                    : '';

                                $medecinNom = trim($prenom . ' ' . $nom);
                            }
                        }

                        if (!$medecinNom && method_exists($medecin, 'getUtilisateur')) {
                            $user = $medecin->getUtilisateur();

                            if ($user) {
                                $prenom = method_exists($user, 'getPrenom')
                                    ? ($user->getPrenom() ?? '')
                                    : '';

                                $nom = method_exists($user, 'getNom')
                                    ? ($user->getNom() ?? '')
                                    : '';

                                $medecinNom = trim($prenom . ' ' . $nom);
                            }
                        }

                        if (!$medecinNom && method_exists($medecin, 'getId')) {
                            $medecinNom = (string) $medecin->getId();
                        }
                    }
                } catch (DocumentNotFoundException) {
                    $medecinNom = 'Compte médecin supprimé';
                }

                return [
                    'id'              => $activite->getId(),
                    'titre'           => $activite->getTitre(),
                    'description'     => $activite->getDescription(),
                    'instructions'    => $activite->getInstructions(),
                    'objectifs'       => $activite->getObjectifs(),
                    'difficulte'      => $activite->getDifficulte(),
                    'duree'           => $activite->getDuree(),
                    'note'            => $activite->getNote(),
                    'langue'          => $activite->getLangue(),
                    'categorie'       => $activite->getCategorie(),
                    'dateLimiteDepot' => $activite->getDateLimiteDepot()?->format('c'),
                    'motifRefus'      => $activite->getMotifRefus(),
                    'maxParticipants' => $activite->getMaxParticipants(),
                    'nbParticipants'  => count($activite->getParticipants()),
                    'prix'            => $activite->getPrix(),
                    'statut'          => $activite->getStatut(),
                    'createdAt'       => $activite->getCreatedAt()?->format('c'),
                    'medecinNom'      => $medecinNom,
                ];
            },
            $activites
        );

        return $this->json($data);
    }

    #[Route(
        '/{id}/statut',
        name: 'app_admin_activite_statut',
        methods: ['PUT']
    )]
    public function changeStatut(
        string $id,
        Request $request,
        ActiviteRepository $activiteRepository,
        DocumentManager $dm
    ): Response {
        $activite = $activiteRepository->find($id);

        if (!$activite) {
            return $this->json(
                ['message' => 'Activité introuvable.'],
                Response::HTTP_NOT_FOUND
            );
        }

        $payload = json_decode(
            $request->getContent(),
            true
        );

        if (!is_array($payload) || !isset($payload['statut'])) {
            return $this->json(
                ['message' => 'Données JSON invalides.'],
                Response::HTTP_BAD_REQUEST
            );
        }

        $statut = $payload['statut'];

        if (!in_array(
            $statut,
            ['en_attente', 'accepte', 'refuse'],
            true
        )) {
            return $this->json(
                ['message' => 'Statut invalide.'],
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        if ($statut === 'refuse') {
            $motifRefus = trim((string) ($payload['motifRefus'] ?? ''));
            if ($motifRefus === '') {
                return $this->json(
                    ['message' => 'Le motif de refus est obligatoire.'],
                    Response::HTTP_UNPROCESSABLE_ENTITY
                );
            }
            $activite->setMotifRefus($motifRefus);
        } else {
            $activite->setMotifRefus(null);
        }

        $ancienStatut = $activite->getStatut();
        $activite->setStatut($statut);
        $dm->flush();

        // ========== NOTIFICATION TEMPS RÉEL AU MÉDECIN CRÉATEUR (ACCEPTÉ OU REFUSÉ) ==========
        if ($statut !== $ancienStatut && in_array($statut, ['accepte', 'refuse'], true)) {
            $this->notifierMedecinCreateur($dm, $activite, $statut);
        }

        // ========== NOUVELLE NOTIFICATION : étudiants + autres médecins ==========
        // Seulement lors du passage à "accepte"
        if ($statut === 'accepte' && $ancienStatut !== 'accepte') {
            $this->notifierEtudiantsEtMedecins($dm, $activite);
        }

        // ========== ENVOI EMAIL UNIQUEMENT SI PASSAGE À "accepte" ==========
        $emailSent = false;
        $emailError = null;

        if ($statut === 'accepte' && $ancienStatut !== 'accepte') {
            try {
                $utilisateur = $this->resolveMedecinUser($activite);

                $emailMedecin = null;
                if ($utilisateur) {
                    if (method_exists($utilisateur, 'getEmail')) {
                        $emailMedecin = $utilisateur->getEmail();
                    } elseif (method_exists($utilisateur, 'getEmailAddress')) {
                        $emailMedecin = $utilisateur->getEmailAddress();
                    } elseif (method_exists($utilisateur, 'getMail')) {
                        $emailMedecin = $utilisateur->getMail();
                    }
                }

                if ($emailMedecin && filter_var($emailMedecin, FILTER_VALIDATE_EMAIL)) {
                    $this->sendApprovalEmail($emailMedecin, $activite);
                    $emailSent = true;
                } else {
                    $emailError = 'Email du médecin introuvable ou invalide.';
                }
            } catch (\Throwable $mailEx) {
                $emailError = $mailEx->getMessage();
            }
        }

        $response = [
            'id' => $activite->getId(),
            'statut' => $activite->getStatut(),
            'motifRefus' => $activite->getMotifRefus(),
            'message' => 'Statut mis à jour avec succès.',
        ];

        if ($emailSent) {
            $response['email'] = 'Email de confirmation envoyé au médecin.';
        } elseif ($emailError) {
            $response['email_warning'] = 'Statut mis à jour, mais l\'email n\'a pas pu être envoyé : ' . $emailError;
        }

        return $this->json($response);
    }

    /**
     * Notifie le médecin créateur de l'activité (acceptée ou refusée) en base + Mercure.
     */
    private function notifierMedecinCreateur(DocumentManager $dm, Activite $activite, string $statut): void
    {
        try {
            $utilisateur = $this->resolveMedecinUser($activite);
            $userId = $utilisateur && method_exists($utilisateur, 'getId')
                ? (string) $utilisateur->getId()
                : null;

            if (!$userId) {
                return;
            }

            $titreActivite = $activite->getTitre() ?? 'Votre activité';

            if ($statut === 'accepte') {
                $type = 'activite_acceptee';
                $titre = 'Activité acceptée';
                $message = sprintf(
                    'Votre activité « %s » a été validée par un administrateur et est désormais publiée.',
                    $titreActivite
                );
            } else {
                $type = 'activite_refusee';
                $titre = 'Activité refusée';
                $motif = $activite->getMotifRefus();
                $message = $motif
                    ? sprintf('Votre activité « %s » a été refusée. Motif : %s', $titreActivite, $motif)
                    : sprintf('Votre activité « %s » a été refusée par un administrateur.', $titreActivite);
            }

            $notification = new Notification();
            $notification
                ->setType($type)
                ->setTitre($titre)
                ->setMessage($message)
                ->setLien('/dashboard/medecin/activites')
                ->setDestinataireUserId($userId);

            $dm->persist($notification);
            $dm->flush();

            // Push temps réel au médecin créateur
            $this->publishNotification($notification, $userId);
        } catch (\Throwable $e) {
            error_log('Notification médecin créateur impossible : ' . $e->getMessage());
        }
    }

    /**
     * Notifie TOUS les étudiants et TOUS les médecins (en base + Mercure)
     * qu'une nouvelle activité a été ajoutée sur la plateforme.
     */
    private function notifierEtudiantsEtMedecins(DocumentManager $dm, Activite $activite): void
    {
        try {
            $titreActivite = $activite->getTitre() ?? 'Nouvelle activité';

            // ---- Notification pour les étudiants ----
            $notifEtudiants = new Notification();
            $notifEtudiants
                ->setType('nouvelle_activite_disponible')
                ->setTitre('Nouvelle activité disponible')
                ->setMessage(sprintf(
                    'Une nouvelle activité « %s » vient d\'être ajoutée sur la plateforme. Inscrivez-vous dès maintenant !',
                    $titreActivite
                ))
                ->setLien('/dashboard/etudiant/activites')
                ->setDestinataireRole('ROLE_ETUDIANT');

            $dm->persist($notifEtudiants);

            // ---- Notification pour les médecins ----
            $notifMedecins = new Notification();
            $notifMedecins
                ->setType('nouvelle_activite_disponible')
                ->setTitre('Nouvelle activité disponible')
                ->setMessage(sprintf(
                    'Une nouvelle activité « %s » vient d\'être publiée sur la plateforme.',
                    $titreActivite
                ))
                ->setLien('/dashboard/medecin/activites')
                ->setDestinataireRole('ROLE_MEDECIN');

            $dm->persist($notifMedecins);
            $dm->flush();

            // Push temps réel via Mercure
            $this->publishNotification($notifEtudiants, null, 'ROLE_ETUDIANT');
            $this->publishNotification($notifMedecins, null, 'ROLE_MEDECIN');
        } catch (\Throwable $e) {
            error_log('Notification étudiants/médecins impossible : ' . $e->getMessage());
        }
    }

    /**
     * Publie la notification via Mercure (temps réel).
     */
    private function publishNotification(Notification $notification, ?string $userId = null, ?string $role = null): void
    {
        try {
            $data = [
                'id'        => $notification->getId(),
                'type'      => $notification->getType(),
                'titre'     => $notification->getTitre(),
                'message'   => $notification->getMessage(),
                'lien'      => $notification->getLien(),
                'createdAt' => $notification->getCreatedAt()?->format('c'),
            ];

            $topics = [];

            if ($userId) {
                $topics[] = "/notifications/user/{$userId}";
            }

            if ($role) {
                $topics[] = "/notifications/role/{$role}";
            }

            if (empty($topics)) {
                return;
            }

            $update = new Update(
                $topics,
                json_encode($data)
            );

            $this->hub->publish($update);
        } catch (\Throwable $e) {
            error_log('Publication Mercure impossible : ' . $e->getMessage());
        }
    }

    private function resolveMedecinUser(Activite $activite): ?object
    {
        try {
            $medecin = $activite->getMedecin();
            if (!$medecin) {
                return null;
            }

            if (method_exists($medecin, 'getUtilisateur')) {
                return $medecin->getUtilisateur();
            }

            if (method_exists($medecin, 'getUser')) {
                return $medecin->getUser();
            }
        } catch (DocumentNotFoundException) {
            return null;
        }

        return null;
    }

    private function sendApprovalEmail(string $toEmail, Activite $activite): void
    {
        $apiKey = $_ENV['RESEND_API_KEY'] ?? null;
        if (!$apiKey) {
            throw new \RuntimeException('Clé API Resend non configurée (RESEND_API_KEY).');
        }

        $from = $_ENV['MAIL_FROM'] ?? 'Tbibna <onboarding@resend.dev>';

        $titre      = htmlspecialchars($activite->getTitre() ?? 'Votre activité', ENT_QUOTES, 'UTF-8');
        $difficulte = htmlspecialchars($activite->getDifficulte() ?? '—', ENT_QUOTES, 'UTF-8');
        $duree      = $activite->getDuree() ? (int) $activite->getDuree() . ' min' : '—';

        $html = <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activité approuvée - Tbibna</title>
</head>
<body style="margin:0; padding:0; background-color:#FBF9F4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#FBF9F4; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px; background:#ffffff; border-radius:16px; border:1px solid #E4DFD3; overflow:hidden;">
          <tr>
            <td style="background-color:#0F3D3E; padding:28px 32px;">
              <h1 style="margin:0; color:#F4C95D; font-size:22px; font-weight:700;">Tbibna</h1>
              <p style="margin:8px 0 0; color:#E8C77E; font-size:15px;">Votre activité a été approuvée ✓</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px; color:#3C3A34; font-size:15px; line-height:1.6;">
                Bonjour,
              </p>
              <p style="margin:0 0 24px; color:#3C3A34; font-size:15px; line-height:1.6;">
                Nous avons le plaisir de vous informer que votre activité a été <strong style="color:#0F3D3E;">approuvée</strong> par un administrateur et est désormais visible sur la plateforme Tbibna.
              </p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#FBF9F4; border:1px solid #E4DFD3; border-radius:12px; margin-bottom:28px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 10px; font-size:17px; font-weight:600; color:#0F3D3E;">
                      {$titre}
                    </p>
                    <p style="margin:0; font-size:13px; color:#5C5A54; line-height:1.5;">
                      Difficulté : <strong>{$difficulte}</strong><br>
                      Durée : <strong>{$duree}</strong>
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px; color:#3C3A34; font-size:15px; line-height:1.6;">
                Merci pour votre contribution à la communauté médicale.
              </p>
              <p style="margin:0; color:#5C5A54; font-size:14px;">
                L’équipe Tbibna
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px; background:#F8F6F1; border-top:1px solid #E4DFD3;">
              <p style="margin:0; font-size:12px; color:#9A9790; text-align:center;">
                Cet email a été envoyé automatiquement. Merci de ne pas y répondre.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

        $text = "Bonjour,\n\n"
              . "Nous avons le plaisir de vous informer que votre activité a été approuvée par un administrateur et est désormais visible sur la plateforme Tbibna.\n\n"
              . "Titre : {$titre}\n"
              . "Difficulté : {$difficulte}\n"
              . "Durée : {$duree}\n\n"
              . "Merci pour votre contribution à la communauté médicale.\n\n"
              . "L’équipe Tbibna\n";

        $response = $this->httpClient->request('POST', 'https://api.resend.com/emails', [
            'headers' => [
                'Authorization' => 'Bearer ' . $apiKey,
                'Content-Type'  => 'application/json',
            ],
            'json' => [
                'from'    => $from,
                'to'      => [$toEmail],
                'subject' => 'Votre activité « ' . ($activite->getTitre() ?? '') . ' » a été approuvée – Tbibna',
                'html'    => $html,
                'text'    => $text,
            ],
            'timeout' => 15,
        ]);

        $statusCode = $response->getStatusCode();
        $body = $response->toArray(false);

        if ($statusCode < 200 || $statusCode >= 300) {
            $msg = $body['message'] ?? ($body['error'] ?? 'Erreur inconnue Resend');
            throw new \RuntimeException('Resend API error (' . $statusCode . ') : ' . $msg);
        }
    }
}
