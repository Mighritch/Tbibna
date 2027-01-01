<?php

namespace App\Service;

class FiltreGrosMots
{
    /** Liste à compléter selon vos besoins (en minuscules, sans accents). Mots entiers uniquement. */
    private const MOTS = [
        // Français
        'merde', 'merdique', 'putain', 'pute', 'con', 'cons', 'conne', 'connard', 'connasse', 'conard',
        'salope', 'salaud', 'encule', 'enculer', 'nique', 'niquer', 'batard', 'bordel', 'chier', 'chiant',
        'bite', 'couille', 'couilles', 'foutre', 'pd', 'fdp', 'ntm', 'tg', 'ta gueule',
        // Anglais
        'fuck', 'fucking', 'shit', 'bitch', 'asshole', 'bastard',
        // Tunisien en lettres latines
        'zebi', 'zebbi', 'zeb', 'zab', 'kahba', '9a7ba', '9ahba', 'miboun', 'nayek', 'nayak',
        'nikomok', 'nik omk', 'kos omk', '3asba', 'tahan', 'ta7an',
        // Arabe
        'زبي', 'زب', 'قحبة', 'قحبه', 'شرموطة', 'شرموطه', 'ميبون', 'نيك', 'كس امك', 'طحان',
    ];

    public function contientGrosMot(string $texte): bool
    {
        $texte = mb_strtolower($texte);
        $texte = strtr($texte, [
            'à' => 'a', 'â' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
            'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u',
            'ç' => 'c', 'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا',
        ]);
        // Retire les accents arabes et l'étirement (ـ)
        $texte = preg_replace('/[\x{064B}-\x{0652}\x{0640}]/u', '', $texte);

        // Deux lectures : telle quelle (arabizi) et avec les substitutions du type "m3rd€"
        $variantes = [
            $texte,
            strtr($texte, ['@' => 'a', '$' => 's', '€' => 'e', '0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's']),
        ];

        foreach ($variantes as $variante) {
            $propre = trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', $variante));
            // Recolle les lettres espacées : "m e r d e" ou "m.e.r.d.e"
            $propre = preg_replace('/(?<=\b\p{L}) (?=\p{L}\b)/u', '', $propre);

            foreach (self::MOTS as $mot) {
                // Accepte les lettres répétées ("meeerde") et le pluriel ("connards")
                $motif = implode('', array_map(
                    static fn(string $lettre) => preg_quote($lettre, '/') . '+',
                    mb_str_split($mot)
                ));
                if (preg_match('/(?<![\p{L}\p{N}])' . $motif . '(?:s+)?(?![\p{L}\p{N}])/u', $propre)) {
                    return true;
                }
            }
        }

        return false;
    }
}