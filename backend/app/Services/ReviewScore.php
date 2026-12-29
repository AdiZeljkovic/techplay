<?php

namespace App\Services;

/**
 * How a review's final number is made.
 *
 * Until December 2026 it was the plain average of five categories. That
 * punished a game whose parts are uneven and whose whole is not: weak combat
 * around an unforgettable story averaged out to a middling score. The model
 * written by the editor-in-chief splits it in half. One half is the craft, the
 * average of five pillars; the other is the reviewer's own impression.
 *
 * The reader sees the final score and the five pillars. The impression stays
 * in the admin, because the specification asks for one number, not two.
 *
 * Reviews scored before the change keep the categories and the score they were
 * published with. Nobody wrote an impression down for them, and working one out
 * backwards would put a number in the reviewer's mouth.
 */
final class ReviewScore
{
    /** The five pillars of the craft, in the order the radar draws them. */
    public const PILLARS = ['gameplay', 'narrative', 'presentation', 'content', 'performance'];

    /** Only the new model has these. */
    public const NEW_ONLY = ['presentation', 'content', 'performance'];

    /** Only the old model had these. */
    public const OLD_ONLY = ['visuals', 'audio', 'replayability'];

    /** Was this review scored as the average of the old five? */
    public static function isOld(?array $data): bool
    {
        $ratings = (array) ($data['ratings'] ?? []);

        return self::anyFilled($ratings, self::OLD_ONLY) && ! self::anyFilled($ratings, self::NEW_ONLY);
    }

    /** Has anything been entered that only the new model asks for? */
    public static function isNew(?array $data): bool
    {
        return self::anyFilled((array) ($data['ratings'] ?? []), self::NEW_ONLY) || filled($data['author_impression'] ?? null);
    }

    /**
     * Half the average of the five pillars, half the impression, to one decimal.
     * Null until all six are in, because a gap would count as a zero.
     *
     * Worked in whole tenths: 9.05 has no exact binary form, and the worked
     * example in the specification has to come out as 9.1 every time.
     */
    public static function final(?array $data): ?float
    {
        $sum = 0;

        foreach (self::PILLARS as $pillar) {
            $value = $data['ratings'][$pillar] ?? null;

            if (! is_numeric($value)) {
                return null;
            }

            $sum += self::tenths($value);
        }

        $impression = $data['author_impression'] ?? null;

        if (! is_numeric($impression)) {
            return null;
        }

        return intdiv($sum + 5 * self::tenths($impression) + 5, 10) / 10;
    }

    /** The pillars in the radar's order; an old review's categories as they are. */
    public static function ordered(array $ratings): array
    {
        if (! self::anyFilled($ratings, self::NEW_ONLY)) {
            return $ratings;
        }

        return array_intersect_key(array_replace(array_flip(self::PILLARS), $ratings), $ratings);
    }

    private static function tenths(int|float|string $value): int
    {
        return (int) round((float) $value * 10);
    }

    /** @param list<string> $keys */
    private static function anyFilled(array $ratings, array $keys): bool
    {
        foreach ($keys as $key) {
            if (is_numeric($ratings[$key] ?? null)) {
                return true;
            }
        }

        return false;
    }
}
