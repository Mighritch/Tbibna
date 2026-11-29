<?php

namespace App\Controller;

use App\Document\Activite;
use App\Document\AvisActivite;
use App\Document\User;
use App\Repository\ActiviteRepository;
use App\Repository\AvisActiviteRepository;
use App\Repository\EtudiantRepository;
use App\Repository\MedecinRepository;
use Doctrine\ODM\MongoDB\DocumentManager;
use Doctrine\ODM\MongoDB\DocumentNotFoundException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/**
 * Notes et commentaires sur une activité, pour les étudiants ET les médecins inscrits.
 * Routes communes aux deux rôles : /api/activites/{id}/avis
 */
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class AvisActiviteController extends AbstractController
{
    #[Route('/api/activites/{id}/avis', name: 'activite_avis_liste', methods: ['GET'])]
    public function liste(
        string $id,
        ActiviteRepository $activiteRepository,
        AvisActiviteRepository $avisRepository,
        MedecinRepository $medecinRepository,
        EtudiantRepository $etudiantRepository
    ): JsonResponse {
        $activite = $activiteRepository->find($id);
        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        $profil = $this->getProfilConnecte($medecinRepository, $etudiantRepository);
        if (!$profil) {
            return $this->json(['message' => 'Profil introuvable.'], 403);
        }

        $estProprietaire = $profil['type'] === AvisActivite::TYPE_MEDECIN
            && $activite->getMedecin()?->getId() === $profil['id'];

        if ($activite->getStatut() !== 'accepte' && !$estProprietaire) {
            return $this->json(['message' => 'Cette activité n\'est pas disponible.'], 403);
        }

        return $this->json($this->construireReponse($activite, $avisRepository, $profil, $estProprietaire));
    }

    #[Route('/api/activites/{id}/avis', name: 'activite_avis_enregistrer', methods: ['POST', 'PUT'])]
    public function enregistrer(
        string $id,
        Request $request,
        DocumentManager $dm,
        ValidatorInterface $validator,
        ActiviteRepository $activiteRepository,
        AvisActiviteRepository $avisRepository,
        MedecinRepository $medecinRepository,
        EtudiantRepository $etudiantRepository
    ): JsonResponse {
        $activite = $activiteRepository->find($id);
        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        $profil = $this->getProfilConnecte($medecinRepository, $etudiantRepository);
        if (!$profil) {
            return $this->json(['message' => 'Profil introuvable.'], 403);
        }

        if ($activite->getStatut() !== 'accepte') {
            return $this->json(['message' => 'Cette activité n\'est pas disponible.'], 403);
        }

        if (!$activite->isParticipant($profil['id'])) {
            return $this->json([
                'message' => 'Vous devez être inscrit à cette activité pour la noter ou la commenter.'
            ], 403);
        }

        $payload = json_decode($request->getContent(), true);
        if (!is_array($payload)) {
            return $this->json(['message' => 'Données JSON invalides'], 400);
        }

        $note = $payload['note'] ?? null;
        if ($note === null || $note === '' || !is_numeric($note) || (float) $note != (int) $note) {
            return $this->json(['message' => 'La note doit être un nombre entier entre 1 et 5.'], 422);
        }

        $commentaire = isset($payload['commentaire']) ? trim((string) $payload['commentaire']) : '';

        $avis = $avisRepository->findOneByActiviteEtAuteur($activite->getId(), $profil['id']);
        $creation = $avis === null;

        if ($creation) {
            $avis = new AvisActivite();
            $avis->setActiviteId($activite->getId())
                ->setAuteurId($profil['id'])
                ->setAuteurType($profil['type']);
            $dm->persist($avis);
        } else {
            $avis->setUpdatedAt(new \DateTimeImmutable());
        }

        $avis->setAuteurNom($profil['nom'])
            ->setNote((int) $note)
            ->setCommentaire($commentaire !== '' ? $commentaire : null);

        $errors = $validator->validate($avis);
        if (count($errors) > 0) {
            $messages = [];
            foreach ($errors as $error) {
                $messages[] = $error->getMessage();
            }
            return $this->json(['message' => implode(' ', $messages)], 422);
        }

        $dm->flush();

        return $this->json(
            [
                'message' => $creation ? 'Votre avis a été publié.' : 'Votre avis a été modifié.',
            ] + $this->construireReponse($activite, $avisRepository, $profil, false),
            $creation ? 201 : 200
        );
    }

    #[Route('/api/activites/{id}/avis', name: 'activite_avis_supprimer', methods: ['DELETE'])]
    public function supprimer(
        string $id,
        DocumentManager $dm,
        ActiviteRepository $activiteRepository,
        AvisActiviteRepository $avisRepository,
        MedecinRepository $medecinRepository,
        EtudiantRepository $etudiantRepository
    ): JsonResponse {
        $activite = $activiteRepository->find($id);
        if (!$activite) {
            return $this->json(['message' => 'Activité introuvable.'], 404);
        }

        $profil = $this->getProfilConnecte($medecinRepository, $etudiantRepository);
        if (!$profil) {
            return $this->json(['message' => 'Profil introuvable.'], 403);
        }

        $avis = $avisRepository->findOneByActiviteEtAuteur($activite->getId(), $profil['id']);
        if (!$avis) {
            return $this->json(['message' => 'Aucun avis à supprimer.'], 404);
        }

        $dm->remove($avis);
        $dm->flush();

        return $this->json(
            ['message' => 'Votre avis a été supprimé.']
            + $this->construireReponse($activite, $avisRepository, $profil, false)
        );
    }

    // ------------------------------------------------------------------

    private function construireReponse(
        Activite $activite,
        AvisActiviteRepository $avisRepository,
        array $profil,
        bool $estProprietaire
    ): array {
        $avisList = $avisRepository->findByActivite($activite->getId());

        $total = count($avisList);
        $somme = array_sum(array_map(fn(AvisActivite $a) => $a->getNote() ?? 0, $avisList));

        $monAvis = null;
        $items = [];

        foreach ($avisList as $a) {
            $isMine = $a->getAuteurId() === $profil['id'];
            $item = [
                'id'          => $a->getId(),
                'auteurNom'   => $a->getAuteurType() === AvisActivite::TYPE_MEDECIN
                    ? 'Dr. ' . $a->getAuteurNom()
                    : $a->getAuteurNom(),
                'auteurType'  => $a->getAuteurType(),
                'note'        => $a->getNote(),
                'commentaire' => $a->getCommentaire(),
                'createdAt'   => $a->getCreatedAt()?->format('c'),
                'updatedAt'   => $a->getUpdatedAt()?->format('c'),
                'isMine'      => $isMine,
            ];
            if ($isMine) {
                $monAvis = $item;
            }
            $items[] = $item;
        }

        return [
            'moyenne'      => $total > 0 ? round($somme / $total, 1) : null,
            'total'        => $total,
            'avis'         => $items,
            'monAvis'      => $monAvis,
            'estProprietaire' => $estProprietaire,
            'peutNoter'    => !$estProprietaire
                && $activite->getStatut() === 'accepte'
                && $activite->isParticipant($profil['id']),
        ];
    }

    /**
     * @return array{id: string, type: string, nom: string}|null
     */
    private function getProfilConnecte(
        MedecinRepository $medecinRepository,
        EtudiantRepository $etudiantRepository
    ): ?array {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return null;
        }

        $medecin = $medecinRepository->findOneBy(['utilisateur' => $user->getId()]);
        if ($medecin) {
            return ['id' => $medecin->getId(), 'type' => AvisActivite::TYPE_MEDECIN, 'nom' => $this->nomComplet($user)];
        }

        $etudiant = $etudiantRepository->findOneBy(['utilisateur' => $user->getId()]);
        if ($etudiant) {
            return ['id' => $etudiant->getId(), 'type' => AvisActivite::TYPE_ETUDIANT, 'nom' => $this->nomComplet($user)];
        }

        return null;
    }

    private function nomComplet(User $user): string
    {
        try {
            $prenom = method_exists($user, 'getPrenom') ? ($user->getPrenom() ?? '') : '';
            $nom = method_exists($user, 'getNom') ? ($user->getNom() ?? '') : '';
            return trim($prenom . ' ' . $nom) ?: 'Utilisateur';
        } catch (DocumentNotFoundException) {
            return 'Utilisateur';
        }
    }
}