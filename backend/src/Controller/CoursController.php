<?php

namespace App\Controller;

use App\Document\Cours;
use App\Document\Notification;
use App\Document\User;
use App\Repository\CoursRepository;
use App\Repository\MedecinRepository;
use App\Service\MercureNotificationPublisher;
use Doctrine\ODM\MongoDB\DocumentManager;
use Smalot\PdfParser\Parser as PdfParser;
use PhpOffice\PhpWord\IOFactory as WordIOFactory;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\File\Exception\FileException;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\String\Slugger\SluggerInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

#[Route('/api/cours')]
class CoursController extends AbstractController
{
    private const DEBUG_MODE = true;

    public const SPECIALITES_DISPONIBLES = [
        'Premiers secours',
        'Simulation médicale',
        'Anatomie',
        'Cardiologie',
        'Chirurgie',
        'Pédiatrie',
        'Dermatologie',
        'Neurologie',
        'Médecine générale',
        'Santé publique',
        'Hygiène hospitalière',
        'Nutrition',
        'Secourisme',
        'Radiologie',
        'Pharmacie',
        'Santé mentale',
        'Gynécologie',
        'Ophtalmologie',
        "Médecine d'urgence",
        'Biologie médicale',
    ];

    public const PUBLICS_CIBLES_DISPONIBLES = [
        'Étudiants en médecine',
        'Médecins généralistes',
        'Médecins spécialistes',
        'Infirmiers & Personnel paramédical',
        'Patients & Grand public',
    ];

    private const ALLOWED_MIME_TYPES = [
        'application/pdf' => 'pdf',
        'application/msword' => 'word',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'word',
        'video/mp4' => 'video',
        'video/quicktime' => 'video',
        'video/x-msvideo' => 'video',
        'video/x-matroska' => 'video',
        'video/webm' => 'video',
    ];

    private const MAX_FILE_SIZE = 200 * 1024 * 1024; // 200 Mo

    public function __construct(
        private DocumentManager $dm,
        private CoursRepository $coursRepository,
        private MedecinRepository $medecinRepository,
        private SluggerInterface $slugger,
        private HttpClientInterface $httpClient,
        private MercureNotificationPublisher $mercurePublisher,
    ) {}

    #[Route('/generer-description', name: 'cours_generer_description', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function genererDescription(Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent(), true);

            if (!is_array($data)) {
                return $this->json(['error' => 'Données invalides.'], 400);
            }

            $titre = trim($data['titre'] ?? '');
            $langue = trim($data['langueCours'] ?? '');

            if ($titre === '') {
                return $this->json(['error' => 'Le titre du cours est requis pour générer une description.'], 400);
            }

            if ($langue === '') {
                return $this->json(['error' => 'La langue du cours est requise pour générer une description.'], 400);
            }

            $niveau = $data['niveauCours'] ?? null;
            $duree  = $data['duree'] ?? null;
            $publicsCiblesRaw = $data['publicsCibles'] ?? ($data['publicCible'] ?? []);
            $publicCible = implode(', ', $this->parseArrayField($publicsCiblesRaw));
            $specialites = $data['specialites'] ?? [];

            $apiKey = $_ENV['OPENROUTER_API_KEY'] ?? null;
            if (!$apiKey) {
                return $this->json(['error' => 'Clé API OpenRouter non configurée sur le serveur.'], 500);
            }

            $prompt = "Tu es un expert médical et pédagogue expérimenté.\n\n";
            $prompt .= "Génère une description concise, professionnelle et engageante (2 à 4 phrases maximum) pour un cours médical.\n\n";
            $prompt .= "Titre du cours : « {$titre} »\n";
            $prompt .= "Langue OBLIGATOIRE de la description : {$langue}\n";

            if ($niveau) {
                $prompt .= "Niveau : {$niveau}\n";
            }
            if ($duree) {
                $prompt .= "Durée approximative : {$duree} minutes\n";
            }
            if ($publicCible !== '') {
                $prompt .= "Publics cibles : {$publicCible}\n";
            }
            if (!empty($specialites) && is_array($specialites)) {
                $prompt .= "Spécialités : " . implode(', ', $specialites) . "\n";
            }

            $prompt .= "\nRègles strictes :\n";
            $prompt .= "- La description DOIT être entièrement rédigée en {$langue}.\n";
            $prompt .= "- Elle doit être claire, informative et adaptée au public cible.\n";
            $prompt .= "- Aucun markdown, aucun titre, aucune introduction, aucune conclusion.\n";
            $prompt .= "- Réponds uniquement avec le texte de la description.";

            $response = $this->httpClient->request('POST', 'https://openrouter.ai/api/v1/chat/completions', [
                'headers' => [
                    'Authorization' => 'Bearer ' . $apiKey,
                    'Content-Type'  => 'application/json',
                    'HTTP-Referer'  => 'http://localhost:5173',
                    'X-Title'       => 'Tbibna - Génération description cours',
                ],
                'json' => [
                    'model' => 'openrouter/free',
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => "Tu es un assistant spécialisé dans la rédaction de contenus pédagogiques médicaux. Tu réponds UNIQUEMENT avec le texte de la description dans la langue demandée, sans aucun autre texte.",
                        ],
                        [
                            'role' => 'user',
                            'content' => $prompt,
                        ],
                    ],
                    'temperature' => 0.7,
                    'max_tokens'  => 400,
                ],
                'timeout' => 45,
            ]);

            $statusCode = $response->getStatusCode();
            $body = $response->toArray(false);

            if ($statusCode !== 200) {
                $rawMessage = $body['error']['message'] ?? ($body['message'] ?? 'Erreur inconnue de l\'API OpenRouter');

                if ($statusCode === 402 || stripos($rawMessage, 'insufficient') !== false || stripos($rawMessage, 'credits') !== false) {
                    return $this->json([
                        'error' => 'Crédits OpenRouter insuffisants ou limite gratuite atteinte. Réessayez plus tard.'
                    ], 402);
                }

                if ($statusCode === 401) {
                    return $this->json(['error' => 'Clé API OpenRouter invalide ou expirée.'], 401);
                }

                if ($statusCode === 429) {
                    return $this->json(['error' => 'Trop de requêtes. Attendez quelques secondes et réessayez.'], 429);
                }

                return $this->json(['error' => 'Erreur IA : ' . $rawMessage], 502);
            }

            $description = trim($body['choices'][0]['message']['content'] ?? '');

            if ($description === '') {
                return $this->json(['error' => 'Aucune description générée par l\'IA.'], 502);
            }

            return $this->json([
                'description' => $description,
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/resumer', name: 'cours_resumer', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function resumer(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();

            $cours = $this->coursRepository->find($id);

            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if ($cours->getStatut() !== 'approuve') {
                return $this->json(['error' => 'Ce cours n\'est pas encore disponible.'], 403);
            }

            if (!$this->peutAccederAuContenu($cours, $user?->getId())) {
                return $this->json(['error' => 'Inscrivez-vous à ce cours pour utiliser le résumé IA.'], 403);
            }

            $apiKey = $_ENV['OPENROUTER_API_KEY'] ?? null;
            if (!$apiKey) {
                return $this->json(['error' => 'Clé API OpenRouter non configurée sur le serveur.'], 500);
            }

            $typeContenu = $cours->getTypeContenu() ?? '';
            $filePath = $this->getParameter('kernel.project_dir') . '/public' . $cours->getContenuCours();

            if (!file_exists($filePath)) {
                return $this->json(['error' => 'Le fichier du cours est introuvable sur le serveur.'], 404);
            }

            $texteExtrait = '';
            $erreurExtraction = null;

            if ($typeContenu === 'pdf') {
                try {
                    $parser = new PdfParser();
                    $pdf = $parser->parseFile($filePath);
                    $texteExtrait = $pdf->getText();
                } catch (\Throwable $e) {
                    $erreurExtraction = 'Impossible d\'extraire le texte du PDF : ' . $e->getMessage();
                }
            } elseif ($typeContenu === 'word') {
                $extension = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));

                if ($extension === 'docx') {
                    try {
                        $phpWord = WordIOFactory::load($filePath);
                        $texteExtrait = '';

                        foreach ($phpWord->getSections() as $section) {
                            foreach ($section->getElements() as $element) {
                                if (method_exists($element, 'getText')) {
                                    $texteExtrait .= $element->getText() . "\n";
                                } elseif (method_exists($element, 'getElements')) {
                                    foreach ($element->getElements() as $child) {
                                        if (method_exists($child, 'getText')) {
                                            $texteExtrait .= $child->getText() . "\n";
                                        }
                                    }
                                }
                            }
                        }
                    } catch (\Throwable $e) {
                        $erreurExtraction = 'Impossible d\'extraire le texte du document Word : ' . $e->getMessage();
                    }
                } else {
                    $erreurExtraction = 'Les anciens fichiers .doc ne sont pas supportés. Utilisez un fichier .docx.';
                }
            } elseif ($typeContenu === 'video') {
                return $this->json([
                    'error' => 'Le résumé automatique n\'est pas encore disponible pour les vidéos. Seuls les PDF et documents Word (.docx) sont supportés.'
                ], 400);
            } else {
                return $this->json(['error' => 'Type de contenu non supporté pour le résumé automatique.'], 400);
            }

            if ($erreurExtraction) {
                return $this->json(['error' => $erreurExtraction], 500);
            }

            $texteExtrait = trim($texteExtrait);

            if ($texteExtrait === '') {
                return $this->json([
                    'error' => 'Aucun texte n\'a pu être extrait de ce fichier. Le document est peut-être scanné (image) ou protégé.'
                ], 400);
            }

            $texteExtrait = mb_substr($texteExtrait, 0, 12000);

            $titre       = $cours->getTitre() ?? '';
            $description = $cours->getDescription() ?? '';
            $langue      = $cours->getLangueCours() ?? 'Français';
            $niveau      = $cours->getNiveauCours() ?? '';
            $duree       = $cours->getDuree() ?? null;

            $prompt  = "Tu es un expert médical et pédagogue expérimenté.\n\n";
            $prompt .= "Analyse le contenu du cours médical ci-dessous et extrais UNIQUEMENT les points les plus importants.\n\n";
            $prompt .= "=== INFORMATIONS DU COURS ===\n";
            $prompt .= "Titre : {$titre}\n";
            if ($description) {
                $prompt .= "Description : {$description}\n";
            }
            if ($niveau) {
                $prompt .= "Niveau : {$niveau}\n";
            }
            if ($duree) {
                $prompt .= "Durée : {$duree} minutes\n";
            }
            $prompt .= "Langue OBLIGATOIRE de la réponse : {$langue}\n\n";
            $prompt .= "=== CONTENU DU COURS ===\n";
            $prompt .= $texteExtrait . "\n\n";
            $prompt .= "=== INSTRUCTIONS STRICTES ===\n";
            $prompt .= "- Réponds UNIQUEMENT en {$langue}.\n";
            $prompt .= "- Présente les informations sous forme de points numérotés (1., 2., 3., etc.).\n";
            $prompt .= "- Extrais entre 5 et 8 points maximum, les plus essentiels et importants du contenu.\n";
            $prompt .= "- Chaque point doit être clair, concis et utile pour un étudiant.\n";
            $prompt .= "- Ne mets aucun titre, aucune introduction, aucune conclusion.\n";
            $prompt .= "- Ne dis pas « Voici les points importants » ou quelque chose de similaire.\n";
            $prompt .= "- Réponds uniquement avec la liste des points numérotés.";

            $response = $this->httpClient->request('POST', 'https://openrouter.ai/api/v1/chat/completions', [
                'headers' => [
                    'Authorization' => 'Bearer ' . $apiKey,
                    'Content-Type'  => 'application/json',
                    'HTTP-Referer'  => 'http://localhost:5173',
                    'X-Title'       => 'Tbibna - Points importants cours',
                ],
                'json' => [
                    'model' => 'openrouter/free',
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => "Tu es un assistant pédagogique médical spécialisé dans l'extraction des points clés. Tu réponds UNIQUEMENT avec une liste de points numérotés dans la langue demandée, sans aucun autre texte.",
                        ],
                        [
                            'role' => 'user',
                            'content' => $prompt,
                        ],
                    ],
                    'temperature' => 0.4,
                    'max_tokens'  => 700,
                ],
                'timeout' => 60,
            ]);

            $statusCode = $response->getStatusCode();
            $body = $response->toArray(false);

            if ($statusCode !== 200) {
                $rawMessage = $body['error']['message'] ?? ($body['message'] ?? 'Erreur inconnue de l\'API OpenRouter');

                if ($statusCode === 402 || stripos($rawMessage, 'insufficient') !== false || stripos($rawMessage, 'credits') !== false) {
                    return $this->json([
                        'error' => 'Crédits OpenRouter insuffisants ou limite gratuite atteinte. Réessayez plus tard.'
                    ], 402);
                }

                if ($statusCode === 401) {
                    return $this->json(['error' => 'Clé API OpenRouter invalide ou expirée.'], 401);
                }

                if ($statusCode === 429) {
                    return $this->json(['error' => 'Trop de requêtes. Attendez quelques secondes et réessayez.'], 429);
                }

                return $this->json(['error' => 'Erreur IA : ' . $rawMessage], 502);
            }

            $resume = trim($body['choices'][0]['message']['content'] ?? '');

            if ($resume === '') {
                return $this->json(['error' => 'Aucun point important généré par l\'IA.'], 502);
            }

            return $this->json([
                'resume' => $resume,
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    // ===================== INSCRIPTION =====================

    #[Route('/{id}/inscription', name: 'cours_inscrire', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function inscrire(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            if (!$user || !$user->getId()) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            if (!$this->isGranted('ROLE_ETUDIANT') && !$this->isGranted('ROLE_MEDECIN')) {
                return $this->json(['error' => 'Seuls les étudiants et les médecins peuvent s\'inscrire à un cours.'], 403);
            }

            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if ($cours->getStatut() !== 'approuve') {
                return $this->json(['error' => 'Vous ne pouvez vous inscrire qu\'à un cours approuvé.'], 403);
            }

            if ($this->estProprietaire($cours, $user->getId())) {
                return $this->json(['error' => 'Vous êtes l\'auteur de ce cours : vous y avez déjà accès.'], 400);
            }

            $nouvelleInscription = $cours->inscrire($user->getId());
            $this->dm->flush();

            return $this->json([
                'message' => $nouvelleInscription
                    ? 'Inscription réussie. Vous pouvez maintenant consulter et télécharger le cours.'
                    : 'Vous êtes déjà inscrit à ce cours.',
                'estInscrit' => true,
                'peutAcceder' => true,
                'nombreInscrits' => $cours->getNombreInscrits(),
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/inscription', name: 'cours_desinscrire', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function desinscrire(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            if (!$user || !$user->getId()) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            $cours->desinscrire($user->getId());
            $this->dm->flush();

            return $this->json([
                'message' => 'Vous êtes désinscrit de ce cours.',
                'estInscrit' => false,
                'peutAcceder' => $this->peutAccederAuContenu($cours, $user->getId()),
                'nombreInscrits' => $cours->getNombreInscrits(),
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    // ============ ACCÈS AU CONTENU (inscrits uniquement) ============

    #[Route('/{id}/fichier', name: 'cours_fichier_voir', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function voirFichier(string $id): Response
    {
        return $this->servirFichier($id, false);
    }

    #[Route('/{id}/telecharger', name: 'cours_fichier_telecharger', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function telechargerFichier(string $id): Response
    {
        return $this->servirFichier($id, true);
    }

    // ========================= AVIS =========================

    #[Route('/{id}/avis', name: 'cours_avis_liste', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function listeAvis(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            $userId = $user?->getId();

            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if ($cours->getStatut() !== 'approuve' && !$this->estProprietaire($cours, $userId)) {
                return $this->json(['error' => 'Ce cours n\'est pas encore disponible.'], 403);
            }

            $avis = $cours->getAvis();
            usort($avis, static function (array $a, array $b): int {
                $da = $a['dateModification'] ?? $a['dateCreation'] ?? '';
                $db = $b['dateModification'] ?? $b['dateCreation'] ?? '';
                return strcmp($db, $da);
            });

            // On n'expose pas les identifiants des autres auteurs
            $avis = array_map(static function (array $a) use ($userId): array {
                $estMoi = $userId !== null && ($a['userId'] ?? null) === $userId;
                unset($a['userId']);
                $a['estMoi'] = $estMoi;
                return $a;
            }, $avis);

            return $this->json(array_merge(
                ['avis' => $avis],
                $this->avisPayload($cours, $userId),
                [
                    'estInscrit' => $cours->isInscritParUser($userId),
                    'estProprietaire' => $this->estProprietaire($cours, $userId),
                ]
            ));
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/avis', name: 'cours_avis_enregistrer', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function enregistrerAvis(string $id, Request $request): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            if (!$user || !$user->getId()) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            $cours = $this->chargerCoursPourAvis($id, $user->getId());
            if ($cours instanceof JsonResponse) {
                return $cours;
            }

            $data = json_decode($request->getContent(), true);
            if (!is_array($data)) {
                return $this->json(['error' => 'Données invalides.'], 400);
            }

            $note = isset($data['note']) ? (int) $data['note'] : 0;
            if ($note < 1 || $note > 5) {
                return $this->json(['error' => 'La note doit être comprise entre 1 et 5.'], 400);
            }

            $commentaire = trim((string) ($data['commentaire'] ?? ''));
            if (mb_strlen($commentaire) > 1000) {
                return $this->json(['error' => 'Le commentaire ne doit pas dépasser 1000 caractères.'], 400);
            }
            $commentaire = $commentaire === '' ? null : $commentaire;

            $auteurNom = trim(($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? ''));
            if ($auteurNom === '') {
                $auteurNom = 'Utilisateur';
            }
            $role = $this->isGranted('ROLE_MEDECIN') ? 'medecin' : 'etudiant';

            $cours->ajouterOuModifierAvis($user->getId(), $auteurNom, $role, $note, $commentaire);
            $this->dm->flush();

            return $this->json(array_merge(
                ['message' => 'Votre avis a été enregistré.'],
                $this->avisPayload($cours, $user->getId())
            ));
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/avis', name: 'cours_avis_supprimer', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function supprimerAvis(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            if (!$user || !$user->getId()) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if (!$cours->supprimerAvisParUser($user->getId())) {
                return $this->json(['error' => 'Vous n\'avez pas encore laissé d\'avis sur ce cours.'], 404);
            }
            $this->dm->flush();

            return $this->json(array_merge(
                ['message' => 'Votre avis a été supprimé.'],
                $this->avisPayload($cours, $user->getId())
            ));
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/favori', name: 'cours_toggle_favori', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function toggleFavori(string $id): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            if (!$user || !$user->getId()) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if ($cours->getStatut() !== 'approuve') {
                return $this->json(['error' => 'Ce cours ne peut pas être ajouté aux favoris.'], 403);
            }

            if ($cours->getMedecin()?->getUtilisateur()?->getId() === $user->getId()) {
                return $this->json([
                    'error' => 'Vous ne pouvez pas ajouter votre propre cours aux favoris.'
                ], 400);
            }

            $isFavori = $cours->toggleFavori($user->getId());
            $this->dm->flush();

            return $this->json([
                'isFavori' => $isFavori,
                'message' => $isFavori ? 'Cours ajouté aux favoris.' : 'Cours retiré des favoris.',
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/noter', name: 'cours_noter', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function noter(string $id, Request $request): JsonResponse
    {
        try {
            /** @var User|null $user */
            $user = $this->getUser();
            if (!$user || !$user->getId()) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if ($cours->getStatut() !== 'approuve') {
                return $this->json(['error' => 'Vous ne pouvez noter que les cours approuvés.'], 403);
            }

            if ($cours->getMedecin()?->getUtilisateur()?->getId() === $user->getId()) {
                return $this->json(['error' => 'Vous ne pouvez pas noter votre propre cours.'], 400);
            }

            if (!$cours->isInscritParUser($user->getId())) {
                return $this->json(['error' => 'Inscrivez-vous à ce cours pour pouvoir le noter.'], 403);
            }

            $data = json_decode($request->getContent(), true);
            $note = isset($data['note']) ? (int) $data['note'] : 0;

            if ($note < 1 || $note > 5) {
                return $this->json(['error' => 'La note doit être comprise entre 1 et 5.'], 400);
            }

            $cours->noterParUser($user->getId(), $note);
            $this->dm->flush();

            return $this->json([
                'message' => 'Note enregistrée avec succès.',
                'maNote' => $note,
                'moyenneNotes' => $cours->getMoyenneNotes(),
                'nombreNotes' => $cours->getNombreNotes(),
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('', name: 'cours_create', methods: ['POST'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function create(Request $request): JsonResponse
    {
        try {
            $data = $request->request->all();

            $required = ['titre', 'description', 'duree', 'langueCours', 'niveauCours'];
            foreach ($required as $field) {
                if (!isset($data[$field]) || trim((string) $data[$field]) === '') {
                    return $this->json(['error' => "Le champ '$field' est requis."], 400);
                }
            }

            $publicsCibles = array_values(array_intersect(
                $this->parseArrayField($data['publicsCibles'] ?? []),
                self::PUBLICS_CIBLES_DISPONIBLES
            ));
            if (empty($publicsCibles)) {
                return $this->json(['error' => 'Veuillez sélectionner au moins un public cible valide.'], 400);
            }

            $rawSpecialites = $this->parseArrayField($data['specialites'] ?? []);
            $specialites = array_values(array_intersect($rawSpecialites, self::SPECIALITES_DISPONIBLES));

            if (empty($specialites)) {
                return $this->json(['error' => 'Veuillez sélectionner au moins une spécialité valide.'], 400);
            }

            $objectifs = $this->parseArrayField($data['objectifs'] ?? []);
            if (empty($objectifs)) {
                return $this->json(['error' => 'Veuillez renseigner au moins un objectif pédagogique.'], 400);
            }

            $fichier = $request->files->get('contenuFichier');

            if (!$fichier) {
                return $this->json(['error' => 'Le contenu du cours (PDF, Word ou vidéo) est requis.'], 400);
            }

            if (!$fichier->isValid()) {
                return $this->json(['error' => 'Le fichier envoyé est invalide ou incomplet.'], 400);
            }

            if ($fichier->getSize() > self::MAX_FILE_SIZE) {
                return $this->json(['error' => 'Le fichier dépasse la taille maximale autorisée (200 Mo).'], 400);
            }

            $mimeType = $fichier->getMimeType();
            if (!isset(self::ALLOWED_MIME_TYPES[$mimeType])) {
                return $this->json([
                    'error' => 'Format de fichier non supporté. Utilisez un PDF, un document Word ou une vidéo.',
                ], 400);
            }

            $typeContenu = self::ALLOWED_MIME_TYPES[$mimeType];

            /** @var User $user */
            $user = $this->getUser();
            $medecin = $this->medecinRepository->findOneBy(['utilisateur' => $user->getId()]);

            if (!$medecin) {
                return $this->json(['error' => 'Profil médecin introuvable.'], 404);
            }

            $uploadDir = $this->getParameter('kernel.project_dir') . '/public/uploads/cours';
            if (!is_dir($uploadDir)) {
                mkdir($uploadDir, 0775, true);
            }

            $originalFilename = pathinfo($fichier->getClientOriginalName(), PATHINFO_FILENAME);
            $safeFilename = $this->slugger->slug($originalFilename);
            $newFilename = $safeFilename . '-' . uniqid() . '.' . $fichier->guessExtension();

            try {
                $fichier->move($uploadDir, $newFilename);
            } catch (FileException $e) {
                return $this->json(['error' => "Impossible d'enregistrer le fichier."], 500);
            }

            $cours = new Cours();
            $cours->setTitre(trim($data['titre']));
            $cours->setDescription(trim($data['description']));
            $cours->setDuree((int) $data['duree']);
            $cours->setLangueCours($data['langueCours']);
            $cours->setContenuCours('/uploads/cours/' . $newFilename);
            $cours->setNomOriginalFichier($fichier->getClientOriginalName());
            $cours->setTypeContenu($typeContenu);
            $cours->setNiveauCours($data['niveauCours']);
            $cours->setSpecialites($specialites);
            $cours->setObjectifs($objectifs);
            $cours->setPrerequis(isset($data['prerequis']) && trim($data['prerequis']) !== '' ? trim($data['prerequis']) : null);
            $cours->setPublicsCibles($publicsCibles);
            $cours->setMotifRejet(null);
            $cours->setMedecin($medecin);
            $cours->setStatut('en_attente');

            $this->dm->persist($cours);

            $adminNotif = $this->buildNewCoursNotification($cours, $user);
            $this->dm->persist($adminNotif);

            $this->dm->flush();

            $this->mercurePublisher->publish($adminNotif, null, ['ROLE_ADMIN']);

            return $this->json([
                'message' => 'Cours ajouté avec succès. Il sera visible après validation par un administrateur.',
                'cours' => $this->serializeCours($cours, $user->getId()),
            ], 201);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/mes-cours', name: 'cours_mes_cours', methods: ['GET'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function mesCours(): JsonResponse
    {
        try {
            /** @var User $user */
            $user = $this->getUser();

            if (!$user) {
                return $this->json(['error' => 'Utilisateur non authentifié.'], 401);
            }

            $medecin = $this->medecinRepository->findOneBy(['utilisateur' => $user->getId()]);

            if (!$medecin) {
                return $this->json(['error' => 'Profil médecin introuvable.'], 404);
            }

            $coursList = $this->coursRepository->findBy(
                ['medecin' => $medecin],
                ['dateCreation' => 'DESC']
            );

            $result = array_map(fn(Cours $c) => $this->serializeCours($c, $user->getId()), $coursList);

            return $this->json($result);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/public', name: 'cours_public_list', methods: ['GET'])]
    public function publicList(): JsonResponse
    {
        try {
            /** @var User|null $currentUser */
            $currentUser = $this->getUser();
            $currentUserId = $currentUser?->getId();

            $coursList = $this->coursRepository->findBy(
                ['statut' => 'approuve'],
                ['dateCreation' => 'DESC']
            );

            $result = array_map(fn(Cours $c) => $this->serializeCours($c, $currentUserId), $coursList);

            return $this->json($result);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/admin/en-attente', name: 'cours_admin_pending', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN')]
    public function adminPending(): JsonResponse
    {
        try {
            $coursList = $this->coursRepository->findBy(
                ['statut' => 'en_attente'],
                ['dateCreation' => 'DESC']
            );

            $result = array_map(fn(Cours $c) => $this->serializeCours($c, null), $coursList);

            return $this->json($result);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/approuver', name: 'cours_approve', methods: ['POST'])]
    #[IsGranted('ROLE_ADMIN')]
    public function approve(string $id): JsonResponse
    {
        try {
            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            if ($cours->getStatut() === 'approuve') {
                return $this->json(['message' => 'Ce cours est déjà approuvé.']);
            }

            $cours->setStatut('approuve');
            $cours->setMotifRejet(null);

            $auteurNotif = $this->buildDecisionNotification($cours, true);
            if ($auteurNotif) {
                $this->dm->persist($auteurNotif);
            }

            [$notifEtudiants, $notifMedecins] = $this->buildPublishedCoursBroadcastNotifications($cours);
            $this->dm->persist($notifEtudiants);
            $this->dm->persist($notifMedecins);

            $this->dm->flush();

            if ($auteurNotif && $auteurNotif->getDestinataireUserId()) {
                $this->mercurePublisher->publish($auteurNotif, $auteurNotif->getDestinataireUserId());
            }
            $this->mercurePublisher->publish($notifEtudiants, null, ['ROLE_ETUDIANT']);
            $this->mercurePublisher->publish($notifMedecins, null, ['ROLE_MEDECIN']);

            $emailSent = false;
            $emailError = null;

            try {
                $emailMedecin = $this->extractMedecinEmail($cours);
                if ($emailMedecin && filter_var($emailMedecin, FILTER_VALIDATE_EMAIL)) {
                    $this->sendApprovalEmail($emailMedecin, $cours);
                    $emailSent = true;
                } else {
                    $emailError = 'Email du médecin introuvable ou invalide.';
                }
            } catch (\Throwable $mailEx) {
                $emailError = $mailEx->getMessage();
            }

            $response = [
                'message' => 'Cours approuvé avec succès. Les étudiants et médecins ont été notifiés en temps réel.',
            ];

            if ($emailSent) {
                $response['email'] = 'Email de confirmation envoyé au médecin.';
            } elseif ($emailError) {
                $response['email_warning'] = 'Cours approuvé, mais l\'email n\'a pas pu être envoyé : ' . $emailError;
            }

            return $this->json($response);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}/rejeter', name: 'cours_reject', methods: ['POST'])]
    #[IsGranted('ROLE_ADMIN')]
    public function reject(string $id, Request $request): JsonResponse
    {
        try {
            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            $data = json_decode($request->getContent(), true) ?? [];
            $motifRejet = trim($data['motifRejet'] ?? '');

            if ($motifRejet === '') {
                return $this->json(['error' => 'Le motif du rejet est obligatoire.'], 400);
            }

            $cours->setStatut('rejete');
            $cours->setMotifRejet($motifRejet);

            $auteurNotif = $this->buildDecisionNotification($cours, false, $motifRejet);
            if ($auteurNotif) {
                $this->dm->persist($auteurNotif);
            }

            $this->dm->flush();

            if ($auteurNotif && $auteurNotif->getDestinataireUserId()) {
                $this->mercurePublisher->publish($auteurNotif, $auteurNotif->getDestinataireUserId());
            }

            try {
                $emailMedecin = $this->extractMedecinEmail($cours);
                if ($emailMedecin && filter_var($emailMedecin, FILTER_VALIDATE_EMAIL)) {
                    $this->sendRejectionEmail($emailMedecin, $cours, $motifRejet);
                }
            } catch (\Throwable) {
            }

            return $this->json([
                'message' => 'Cours rejeté avec succès.',
                'motifRejet' => $motifRejet,
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}', name: 'cours_update', methods: ['PUT'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function update(string $id, Request $request): JsonResponse
    {
        try {
            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            /** @var User $user */
            $user = $this->getUser();
            if ($cours->getMedecin()?->getUtilisateur()?->getId() !== $user->getId()) {
                return $this->json(['error' => 'Accès refusé.'], 403);
            }

            if ($cours->getStatut() === 'approuve') {
                return $this->json(['error' => 'Un cours déjà approuvé ne peut plus être modifié.'], 400);
            }

            $data = json_decode($request->getContent(), true);
            if (!is_array($data)) {
                return $this->json(['error' => 'JSON invalide'], 400);
            }

            if (isset($data['titre'])) $cours->setTitre(trim($data['titre']));
            if (isset($data['description'])) $cours->setDescription(trim($data['description']));
            if (isset($data['duree'])) $cours->setDuree((int) $data['duree']);
            if (isset($data['langueCours'])) $cours->setLangueCours($data['langueCours']);
            if (isset($data['niveauCours'])) $cours->setNiveauCours($data['niveauCours']);
            if (isset($data['specialites']) && is_array($data['specialites'])) {
                $validSpecialites = array_values(array_intersect($data['specialites'], self::SPECIALITES_DISPONIBLES));
                if (!empty($validSpecialites)) {
                    $cours->setSpecialites($validSpecialites);
                }
            }
            if (isset($data['objectifs']) && is_array($data['objectifs'])) {
                $cours->setObjectifs($data['objectifs']);
            }
            if (array_key_exists('prerequis', $data)) {
                $cours->setPrerequis($data['prerequis'] ? trim($data['prerequis']) : null);
            }
            if (isset($data['publicsCibles'])) {
                $publicsCibles = array_values(array_intersect(
                    $this->parseArrayField($data['publicsCibles']),
                    self::PUBLICS_CIBLES_DISPONIBLES
                ));
                if (empty($publicsCibles)) {
                    return $this->json(['error' => 'Veuillez sélectionner au moins un public cible valide.'], 400);
                }
                $cours->setPublicsCibles($publicsCibles);
            }

            if ($cours->getStatut() === 'rejete') {
                $cours->setStatut('en_attente');
                $cours->setMotifRejet(null);
            }

            $this->dm->flush();

            return $this->json([
                'message' => 'Cours mis à jour avec succès.',
                'cours' => $this->serializeCours($cours, $user->getId()),
            ]);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    #[Route('/{id}', name: 'cours_delete', methods: ['DELETE'])]
    #[IsGranted('ROLE_MEDECIN')]
    public function delete(string $id): JsonResponse
    {
        try {
            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            /** @var User $user */
            $user = $this->getUser();
            if ($cours->getMedecin()?->getUtilisateur()?->getId() !== $user->getId()) {
                return $this->json(['error' => 'Accès refusé.'], 403);
            }

            $filePath = $this->getParameter('kernel.project_dir') . '/public' . $cours->getContenuCours();
            if ($cours->getContenuCours() && file_exists($filePath)) {
                @unlink($filePath);
            }

            $this->dm->remove($cours);
            $this->dm->flush();

            return $this->json(['message' => 'Cours supprimé avec succès.']);
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    private function estProprietaire(Cours $cours, ?string $userId): bool
    {
        return $userId !== null
            && $cours->getMedecin()?->getUtilisateur()?->getId() === $userId;
    }

    /**
     * Qui peut voir / télécharger le contenu :
     * - un administrateur (validation des cours),
     * - le médecin auteur,
     * - un utilisateur inscrit à un cours approuvé.
     */
    private function peutAccederAuContenu(Cours $cours, ?string $userId): bool
    {
        if ($this->isGranted('ROLE_ADMIN')) {
            return true;
        }
        if ($userId === null) {
            return false;
        }
        if ($this->estProprietaire($cours, $userId)) {
            return true;
        }
        return $cours->getStatut() === 'approuve' && $cours->isInscritParUser($userId);
    }

    /**
     * Vérifie qu'un utilisateur peut noter / donner un avis (inscrit, non auteur, cours approuvé).
     */
    private function chargerCoursPourAvis(string $id, string $userId): Cours|JsonResponse
    {
        $cours = $this->coursRepository->find($id);
        if (!$cours) {
            return $this->json(['error' => 'Cours introuvable.'], 404);
        }
        if ($cours->getStatut() !== 'approuve') {
            return $this->json(['error' => 'Vous ne pouvez donner un avis que sur les cours approuvés.'], 403);
        }
        if ($this->estProprietaire($cours, $userId)) {
            return $this->json(['error' => 'Vous ne pouvez pas donner un avis sur votre propre cours.'], 400);
        }
        if (!$cours->isInscritParUser($userId)) {
            return $this->json(['error' => 'Inscrivez-vous à ce cours pour pouvoir donner votre avis.'], 403);
        }
        return $cours;
    }

    private function avisPayload(Cours $cours, ?string $userId): array
    {
        return [
            'maNote' => $cours->getNoteByUser($userId),
            'monAvis' => $cours->getAvisByUser($userId),
            'moyenneNotes' => $cours->getMoyenneNotes(),
            'nombreNotes' => $cours->getNombreNotes(),
            'nombreAvis' => $cours->getNombreAvis(),
        ];
    }

    private function servirFichier(string $id, bool $telecharger): Response
    {
        try {
            $cours = $this->coursRepository->find($id);
            if (!$cours) {
                return $this->json(['error' => 'Cours introuvable.'], 404);
            }

            /** @var User|null $user */
            $user = $this->getUser();
            if (!$this->peutAccederAuContenu($cours, $user?->getId())) {
                return $this->json(['error' => 'Inscrivez-vous à ce cours pour y accéder.'], 403);
            }

            if (!$cours->getContenuCours()) {
                return $this->json(['error' => 'Aucun fichier associé à ce cours.'], 404);
            }

            // Protection contre le path traversal : le fichier doit rester dans uploads/cours
            $baseDir = realpath($this->getParameter('kernel.project_dir') . '/public/uploads/cours');
            $realPath = realpath($this->getParameter('kernel.project_dir') . '/public' . $cours->getContenuCours());

            if (!$baseDir || !$realPath || !str_starts_with($realPath, $baseDir . DIRECTORY_SEPARATOR)) {
                return $this->json(['error' => 'Le fichier du cours est introuvable sur le serveur.'], 404);
            }

            $nom = $cours->getNomOriginalFichier() ?: basename($realPath);
            $fallback = preg_replace('/[^\x20-\x7e]|[%"\\\\]/', '_', $nom) ?: 'cours';

            $response = new BinaryFileResponse($realPath); // gère aussi les requêtes Range (vidéos)
            $response->setContentDisposition(
                $telecharger ? ResponseHeaderBag::DISPOSITION_ATTACHMENT : ResponseHeaderBag::DISPOSITION_INLINE,
                $nom,
                $fallback
            );
            $response->headers->set('X-Content-Type-Options', 'nosniff');
            $response->headers->set('Cache-Control', 'private, max-age=0, must-revalidate');

            return $response;
        } catch (\Throwable $e) {
            return $this->handleException($e);
        }
    }

    private function serializeCours(Cours $c, ?string $currentUserId): array
    {
        $medecin = $c->getMedecin();
        $utilisateur = $medecin?->getUtilisateur();
        $estProprietaire = $currentUserId !== null && $utilisateur?->getId() === $currentUserId;
        $estInscrit = $c->isInscritParUser($currentUserId);
        // Le contenu n'est exposé qu'aux inscrits, à l'auteur et aux administrateurs
        $peutAcceder = $this->peutAccederAuContenu($c, $currentUserId);

        return [
            'id' => $c->getId(),
            'titre' => $c->getTitre(),
            'description' => $c->getDescription(),
            'duree' => $c->getDuree(),
            'langueCours' => $c->getLangueCours(),
            'niveauCours' => $c->getNiveauCours(),
            'specialites' => $c->getSpecialites(),
            'objectifs' => $c->getObjectifs(),
            'prerequis' => $c->getPrerequis(),
            'publicsCibles' => $c->getPublicsCibles(),
            'publicCible' => $c->getPublicCible(), // compat : texte "A, B"
            'motifRejet' => $c->getMotifRejet(),
            'moyenneNotes' => $c->getMoyenneNotes(),
            'nombreNotes' => $c->getNombreNotes(),
            'maNote' => $c->getNoteByUser($currentUserId),
            'nombreAvis' => $c->getNombreAvis(),
            'monAvis' => $c->getAvisByUser($currentUserId),
            'estInscrit' => $estInscrit,
            'nombreInscrits' => $c->getNombreInscrits(),
            'peutAcceder' => $peutAcceder,
            'contenuCours' => $peutAcceder ? $c->getContenuCours() : null,
            'nomOriginalFichier' => $peutAcceder ? $c->getNomOriginalFichier() : null,
            'typeContenu' => $c->getTypeContenu(),
            'statut' => $c->getStatut(),
            'dateCreation' => $c->getDateCreation()?->format('Y-m-d H:i'),
            'estProprietaire' => $estProprietaire,
            'isFavori' => !$estProprietaire && $c->isFavoriByUser($currentUserId),
            'medecin' => $medecin ? [
                'id' => $medecin->getId(),
                'nom' => $utilisateur?->getNom(),
                'prenom' => $utilisateur?->getPrenom(),
            ] : null,
        ];
    }

    private function buildNewCoursNotification(Cours $cours, User $user): Notification
    {
        $nomMedecin = trim(
            ($user->getPrenom() ?? '') . ' ' . ($user->getNom() ?? '')
        );
        $auteur = $nomMedecin !== '' ? 'Dr ' . $nomMedecin : 'Un médecin';

        $notification = new Notification();
        $notification
            ->setType('nouveau_cours')
            ->setTitre('Nouveau cours à valider')
            ->setMessage(sprintf(
                '%s a ajouté le cours « %s ». Il est en attente de validation.',
                $auteur,
                $cours->getTitre() ?? ''
            ))
            ->setLien('/dashboard/admin/cours')
            ->setDestinataireRole('ROLE_ADMIN');

        return $notification;
    }

    private function buildDecisionNotification(Cours $cours, bool $approuve, ?string $motifRejet = null): ?Notification
    {
        $medecinUserId = $cours->getMedecin()?->getUtilisateur()?->getId();
        if (!$medecinUserId) {
            return null;
        }

        $titreCours = $cours->getTitre() ?? '';

        $notification = new Notification();
        $notification
            ->setDestinataireUserId((string) $medecinUserId)
            ->setLien('/dashboard/medecin/cours');

        if ($approuve) {
            $notification
                ->setType('cours_approuve')
                ->setTitre('Cours approuvé')
                ->setMessage(sprintf(
                    'Votre cours « %s » a été approuvé et est maintenant visible sur la plateforme.',
                    $titreCours
                ));
        } else {
            $notification
                ->setType('cours_rejete')
                ->setTitre('Cours rejeté')
                ->setMessage(sprintf(
                    'Votre cours « %s » a été rejeté. Motif : %s',
                    $titreCours,
                    $motifRejet ?? ''
                ));
        }

        return $notification;
    }

    private function buildPublishedCoursBroadcastNotifications(Cours $cours): array
    {
        $utilisateur = $cours->getMedecin()?->getUtilisateur();
        $nomMedecin = trim(
            ($utilisateur?->getPrenom() ?? '') . ' ' . ($utilisateur?->getNom() ?? '')
        );
        $auteur = $nomMedecin !== '' ? 'Dr ' . $nomMedecin : 'un médecin';
        $titreCours = $cours->getTitre() ?? '';
        $specialites = !empty($cours->getSpecialites())
            ? ' (' . implode(', ', $cours->getSpecialites()) . ')'
            : '';

        $message = sprintf(
            'Un nouveau cours « %s »%s publié par %s est maintenant disponible dans le catalogue.',
            $titreCours,
            $specialites,
            $auteur
        );

        $notifEtudiants = new Notification();
        $notifEtudiants
            ->setType('nouveau_cours_publie')
            ->setTitre('Nouveau cours disponible')
            ->setMessage($message)
            ->setLien('/dashboard/etudiant/cours')
            ->setDestinataireRole('ROLE_ETUDIANT');

        $notifMedecins = new Notification();
        $notifMedecins
            ->setType('nouveau_cours_publie')
            ->setTitre('Nouveau cours disponible')
            ->setMessage($message)
            ->setLien('/dashboard/medecin/cours')
            ->setDestinataireRole('ROLE_MEDECIN');

        return [$notifEtudiants, $notifMedecins];
    }

    private function parseArrayField(mixed $raw): array
    {
        if (is_array($raw)) {
            return array_values(array_filter(array_map('trim', $raw)));
        }
        if (is_string($raw) && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return array_values(array_filter(array_map('trim', $decoded)));
            }
            return array_values(array_filter(array_map('trim', explode(',', $raw))));
        }
        return [];
    }

    private function extractMedecinEmail(Cours $cours): ?string
    {
        $utilisateur = $cours->getMedecin()?->getUtilisateur();
        if (!$utilisateur) {
            return null;
        }
        if (method_exists($utilisateur, 'getEmail')) {
            return $utilisateur->getEmail();
        }
        if (method_exists($utilisateur, 'getEmailAddress')) {
            return $utilisateur->getEmailAddress();
        }
        if (method_exists($utilisateur, 'getMail')) {
            return $utilisateur->getMail();
        }
        return null;
    }

    private function sendApprovalEmail(string $toEmail, Cours $cours): void
    {
        $apiKey = $_ENV['RESEND_API_KEY'] ?? null;
        if (!$apiKey) {
            throw new \RuntimeException('Clé API Resend non configurée (RESEND_API_KEY).');
        }

        $from = $_ENV['MAIL_FROM'] ?? 'Tbibna <onboarding@resend.dev>';

        $titre  = htmlspecialchars($cours->getTitre() ?? 'Votre cours', ENT_QUOTES, 'UTF-8');
        $niveau = htmlspecialchars($cours->getNiveauCours() ?? '—', ENT_QUOTES, 'UTF-8');
        $langue = htmlspecialchars($cours->getLangueCours() ?? '—', ENT_QUOTES, 'UTF-8');
        $duree  = $cours->getDuree() ? (int) $cours->getDuree() . ' min' : '—';

        $html = <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><title>Cours approuvé - Tbibna</title></head>
<body style="margin:0; padding:0; background-color:#FBF9F4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#FBF9F4; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px; background:#ffffff; border-radius:16px; border:1px solid #E4DFD3; overflow:hidden;">
          <tr>
            <td style="background-color:#0F3D3E; padding:28px 32px;">
              <h1 style="margin:0; color:#F4C95D; font-size:22px; font-weight:700;">Tbibna</h1>
              <p style="margin:8px 0 0; color:#E8C77E; font-size:15px;">Votre cours a été approuvé ✓</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px; color:#3C3A34; font-size:15px; line-height:1.6;">Bonjour,</p>
              <p style="margin:0 0 24px; color:#3C3A34; font-size:15px; line-height:1.6;">
                Votre cours a été <strong style="color:#0F3D3E;">approuvé</strong> par un administrateur et est désormais visible sur la plateforme Tbibna.
              </p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#FBF9F4; border:1px solid #E4DFD3; border-radius:12px; margin-bottom:28px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 10px; font-size:17px; font-weight:600; color:#0F3D3E;">{$titre}</p>
                    <p style="margin:0; font-size:13px; color:#5C5A54; line-height:1.5;">
                      Niveau : <strong>{$niveau}</strong><br>
                      Langue : <strong>{$langue}</strong><br>
                      Durée : <strong>{$duree}</strong>
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin:0; color:#5C5A54; font-size:14px;">L’équipe Tbibna</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

        $this->httpClient->request('POST', 'https://api.resend.com/emails', [
            'headers' => [
                'Authorization' => 'Bearer ' . $apiKey,
                'Content-Type'  => 'application/json',
            ],
            'json' => [
                'from'    => $from,
                'to'      => [$toEmail],
                'subject' => 'Votre cours « ' . ($cours->getTitre() ?? '') . ' » a été approuvé – Tbibna',
                'html'    => $html,
            ],
            'timeout' => 15,
        ]);
    }

    private function sendRejectionEmail(string $toEmail, Cours $cours, string $motifRejet): void
    {
        $apiKey = $_ENV['RESEND_API_KEY'] ?? null;
        if (!$apiKey) {
            return;
        }

        $from = $_ENV['MAIL_FROM'] ?? 'Tbibna <onboarding@resend.dev>';
        $titre = htmlspecialchars($cours->getTitre() ?? 'Votre cours', ENT_QUOTES, 'UTF-8');
        $motifHtml = nl2br(htmlspecialchars($motifRejet, ENT_QUOTES, 'UTF-8'));

        $html = <<<HTML
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><title>Cours rejeté - Tbibna</title></head>
<body style="margin:0; padding:0; background-color:#FBF9F4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#FBF9F4; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px; background:#ffffff; border-radius:16px; border:1px solid #E4DFD3; overflow:hidden;">
          <tr>
            <td style="background-color:#7F1D1D; padding:28px 32px;">
              <h1 style="margin:0; color:#F4C95D; font-size:22px; font-weight:700;">Tbibna</h1>
              <p style="margin:8px 0 0; color:#FECACA; font-size:15px;">Votre cours nécessite des modifications</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px; color:#3C3A34; font-size:15px; line-height:1.6;">Bonjour,</p>
              <p style="margin:0 0 20px; color:#3C3A34; font-size:15px; line-height:1.6;">
                Votre cours <strong>« {$titre} »</strong> a été rejeté par un administrateur pour le motif suivant :
              </p>
              <div style="background:#FEF2F2; border-left:4px solid #DC2626; padding:14px 16px; border-radius:8px; color:#7F1D1D; font-size:14px; margin-bottom:24px;">
                {$motifHtml}
              </div>
              <p style="margin:0 0 16px; color:#3C3A34; font-size:14px; line-height:1.6;">
                Vous pouvez modifier votre cours depuis votre espace médecin afin de le soumettre à nouveau.
              </p>
              <p style="margin:0; color:#5C5A54; font-size:14px;">L’équipe Tbibna</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

        $this->httpClient->request('POST', 'https://api.resend.com/emails', [
            'headers' => [
                'Authorization' => 'Bearer ' . $apiKey,
                'Content-Type'  => 'application/json',
            ],
            'json' => [
                'from'    => $from,
                'to'      => [$toEmail],
                'subject' => 'Votre cours « ' . ($cours->getTitre() ?? '') . ' » a été rejeté – Tbibna',
                'html'    => $html,
            ],
            'timeout' => 15,
        ]);
    }

    private function handleException(\Throwable $e): JsonResponse
    {
        if (self::DEBUG_MODE) {
            return $this->json([
                'error' => 'Erreur serveur',
                'exception' => get_class($e),
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => explode("\n", $e->getTraceAsString()),
            ], 500);
        }

        return $this->json(['error' => 'Une erreur interne est survenue.'], 500);
    }
}