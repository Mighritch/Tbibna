<?php

namespace App\Service;

/**
 * Normalise les questions d'un examen, les « nettoie » avant de les envoyer
 * au candidat (sans les bonnes réponses) et corrige les réponses côté serveur.
 *
 * Formats de question acceptés (tolérant) :
 *  - énoncé : enonce | question | texte | intitule | titre | libelle
 *  - type   : "QCM", "Vrai/Faux", "Question ouverte"… (sinon déduit des options)
 *  - options: ["A", "B"] ou [{texte:"A", correct:true}, ...] (options | choix | reponses | propositions)
 *  - bonne(s) réponse(s) : index, liste d'index, texte ou lettre (A, B…) dans
 *    reponseCorrecte | bonneReponse | reponsesCorrectes | bonnesReponses | correctAnswer(s)
 *    — pour Vrai/Faux : true/false, "vrai"/"faux"
 *  - points : points | bareme (défaut 1)
 */
final class ExamenCorrecteur
{
    public const TYPE_CHOIX = 'choix';
    public const TYPE_VF = 'vf';
    public const TYPE_OUVERTE = 'ouverte';

    /** @return array<int, array<string, mixed>> */
    public function normaliser(array $questions): array
    {
        $out = [];
        foreach (array_values($questions) as $i => $q) {
            if (is_array($q)) {
                $out[] = $this->normaliserQuestion($q, $i);
            }
        }
        return $out;
    }

    /**
     * Construit des questions ouvertes à partir du texte du champ « instructions »
     * (cas où le médecin a écrit les questions dans les instructions).
     *
     * - Si le texte contient des questions numérotées (« 1. », « 2) », « Q3 : », « Question 4 - »),
     *   chaque numéro devient une question (les lignes suivantes, ex. « a) … », lui sont rattachées).
     * - Sinon, chaque ligne se terminant par « ? » devient une question.
     * - Sinon, tout le texte forme une seule question.
     *
     * @return array<int, array<string, mixed>>
     */
    public function depuisInstructions(?string $instructions): array
    {
        $texte = trim(str_replace(["\r\n", "\r"], "\n", (string) $instructions));
        if ($texte === '') {
            return [];
        }

        $blocs = [];
        $courant = null;
        foreach (explode("\n", $texte) as $ligne) {
            if (preg_match('/^\s*(?:q(?:uestion)?\s*)?(\d{1,3})\s*[.):\-–—]\s*(.*)$/iu', $ligne, $m)) {
                if ($courant !== null) {
                    $blocs[] = trim($courant);
                }
                $courant = $m[2];
            } elseif ($courant !== null) {
                $courant .= "\n" . $ligne;
            }
        }
        if ($courant !== null) {
            $blocs[] = trim($courant);
        }

        if ($blocs === []) {
            foreach (explode("\n", $texte) as $ligne) {
                $ligne = trim($ligne);
                if ($ligne !== '' && str_ends_with($ligne, '?')) {
                    $blocs[] = $ligne;
                }
            }
        }

        if ($blocs === []) {
            $blocs = [$texte];
        }

        $questions = [];
        foreach (array_values(array_filter($blocs, static fn($b) => $b !== '')) as $i => $enonce) {
            $questions[] = [
                'key' => (string) $i,
                'enonce' => $enonce,
                'type' => self::TYPE_OUVERTE,
                'options' => [],
                'points' => 1.0,
                'correct' => null,
                'explication' => null,
            ];
        }

        return $questions;
    }

    /**
     * Version envoyée au candidat : aucune information sur la correction.
     */
    public function pourCandidat(array $normalisees): array
    {
        return array_map(static function (array $q): array {
            return [
                'key' => $q['key'],
                'enonce' => $q['enonce'],
                'type' => $q['type'],
                'options' => $q['options'],
                'multiple' => $q['type'] === self::TYPE_CHOIX && is_array($q['correct']) && count($q['correct']) > 1,
                'points' => $q['points'],
            ];
        }, $normalisees);
    }

    /**
     * @param array<string, mixed> $reponses  clé de question => réponse du candidat
     * @return array{note: ?float, enAttente: bool, details: array<int, array<string, mixed>>}
     */
    public function corriger(array $normalisees, array $reponses, float $pointsTotaux): array
    {
        $gagnes = 0.0;
        $gradables = 0.0;
        $enAttente = false;
        $details = [];

        foreach ($normalisees as $q) {
            $rep = $reponses[$q['key']] ?? null;
            $detail = [
                'key' => $q['key'],
                'type' => $q['type'],
                'points' => $q['points'],
                'obtenus' => 0.0,
                'correct' => null,
                'enAttente' => false,
                'bonneReponse' => $q['correct'],
                'explication' => $q['explication'],
                'reponse' => $rep,
            ];

            $corrigeable = $q['type'] !== self::TYPE_OUVERTE
                && $q['correct'] !== null
                && $q['correct'] !== [];

            if (!$corrigeable) {
                $detail['enAttente'] = true;
                $enAttente = true;
            } else {
                $gradables += $q['points'];
                $ok = $this->estCorrecte($q, $rep);
                $detail['correct'] = $ok;
                if ($ok) {
                    $detail['obtenus'] = $q['points'];
                    $gagnes += $q['points'];
                }
            }

            $details[] = $detail;
        }

        // Aucune question corrigeable automatiquement (ex. questions ouvertes) : pas de note
        $note = $gradables > 0 ? round($gagnes / $gradables * $pointsTotaux, 2) : null;

        return ['note' => $note, 'enAttente' => $enAttente, 'details' => $details];
    }

    // ------------------------------------------------------------------

    private function estCorrecte(array $q, mixed $rep): bool
    {
        if ($q['type'] === self::TYPE_VF) {
            $b = $this->versBool($rep);
            return $b !== null && $b === $q['correct'];
        }

        $indices = [];
        foreach ((array) $rep as $v) {
            if (is_numeric($v)) {
                $indices[] = (int) $v;
            }
        }
        $indices = array_values(array_unique($indices));
        sort($indices);

        return $indices === $q['correct'];
    }

    private function normaliserQuestion(array $q, int $i): array
    {
        $enonce = $this->premiereChaine($q, ['enonce', 'question', 'texte', 'intitule', 'titre', 'libelle'])
            ?? 'Question ' . ($i + 1);
        $typeBrut = mb_strtolower((string) ($q['type'] ?? $q['typeQuestion'] ?? ''));

        $rawOptions = $q['options'] ?? $q['choix'] ?? $q['reponses'] ?? $q['propositions'] ?? [];
        if (!is_array($rawOptions)) {
            $rawOptions = [];
        }

        $options = [];
        $flags = [];
        foreach (array_values($rawOptions) as $k => $opt) {
            if (is_array($opt)) {
                $options[] = $this->premiereChaine($opt, ['texte', 'text', 'label', 'libelle', 'valeur', 'option']) ?? '';
                $flag = $opt['correct'] ?? $opt['estCorrecte'] ?? $opt['isCorrect'] ?? $opt['correcte'] ?? false;
                if (filter_var($flag, FILTER_VALIDATE_BOOLEAN)) {
                    $flags[] = $k;
                }
            } else {
                $options[] = (string) $opt;
            }
        }

        $explicit = $q['reponseCorrecte'] ?? $q['bonneReponse'] ?? $q['reponsesCorrectes']
            ?? $q['bonnesReponses'] ?? $q['correctAnswer'] ?? $q['correctAnswers'] ?? $q['correctIndex'] ?? null;

        // Détermination du type
        if (str_contains($typeBrut, 'ouvert') || str_contains($typeBrut, 'open')) {
            $type = self::TYPE_OUVERTE;
        } elseif (str_contains($typeBrut, 'vrai') || str_contains($typeBrut, 'bool')
            || ($options === [] && $this->versBool($explicit) !== null)) {
            $type = self::TYPE_VF;
        } elseif ($options !== []) {
            $type = self::TYPE_CHOIX;
        } else {
            $type = self::TYPE_OUVERTE;
        }

        // Bonne réponse
        $correct = null;
        if ($type === self::TYPE_VF) {
            $correct = $this->versBool($explicit);
            if ($correct === null && $flags !== [] && isset($options[$flags[0]])) {
                $correct = $this->versBool($options[$flags[0]]);
            }
            $options = ['Vrai', 'Faux'];
        } elseif ($type === self::TYPE_CHOIX) {
            $correct = $flags !== [] ? $flags : $this->versIndices($explicit, $options);
        }

        $points = (float) ($q['points'] ?? $q['bareme'] ?? 1);

        return [
            'key' => (string) $i,
            'enonce' => $enonce,
            'type' => $type,
            'options' => $options,
            'points' => $points > 0 ? $points : 1.0,
            'correct' => $correct,
            'explication' => $this->premiereChaine($q, ['explication', 'justification', 'commentaire']),
        ];
    }

    private function premiereChaine(array $source, array $cles): ?string
    {
        foreach ($cles as $c) {
            if (isset($source[$c]) && is_string($source[$c]) && trim($source[$c]) !== '') {
                return trim($source[$c]);
            }
        }
        return null;
    }

    private function versBool(mixed $v): ?bool
    {
        if (is_bool($v)) {
            return $v;
        }
        if (is_int($v) && ($v === 0 || $v === 1)) {
            return $v === 1;
        }
        if (is_string($v)) {
            $s = mb_strtolower(trim($v));
            if (in_array($s, ['vrai', 'true', 'v', '1', 'oui'], true)) {
                return true;
            }
            if (in_array($s, ['faux', 'false', 'f', '0', 'non'], true)) {
                return false;
            }
        }
        return null;
    }

    /** @return int[]|null */
    private function versIndices(mixed $explicit, array $options): ?array
    {
        if ($explicit === null || $explicit === '') {
            return null;
        }

        $result = [];
        foreach ((array) $explicit as $v) {
            if (is_int($v) || (is_string($v) && ctype_digit($v))) {
                $idx = (int) $v;
            } elseif (is_string($v)) {
                $needle = mb_strtolower(trim($v));
                $idx = null;
                foreach ($options as $k => $o) {
                    if (mb_strtolower(trim($o)) === $needle) {
                        $idx = $k;
                        break;
                    }
                }
                if ($idx === null && mb_strlen($needle) === 1 && ctype_alpha($needle)) {
                    $idx = ord($needle) - ord('a'); // lettre A, B, C…
                }
            } else {
                $idx = null;
            }

            if ($idx !== null && isset($options[$idx])) {
                $result[] = $idx;
            }
        }

        $result = array_values(array_unique($result));
        sort($result);

        return $result !== [] ? $result : null;
    }
}