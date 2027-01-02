<?php

namespace App\Services;

use App\Models\ConnectedAccount;
use App\Models\User;
use App\Models\UserIntegration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Closing an account: the person goes, what they wrote stays.
 *
 * The one way out, for a member who leaves and for the admin who shows one the
 * door. The row is emptied rather than removed, because eighteen tables hang
 * off it: taking it away takes the comments out of other people's threads, and
 * for an author it took every article they had published.
 */
class AccountCloser
{
    /** What we published under this name. Somebody who has any stays as its author. */
    public function wrote(User $user): int
    {
        return DB::table('articles')->where('author_id', $user->id)->count()
            + DB::table('guides')->where('author_id', $user->id)->count()
            + DB::table('giveaways')->where('created_by', $user->id)->count();
    }

    public static function isClosed(User $user): bool
    {
        return str_ends_with((string) $user->email, '@deleted.techplay.gg');
    }

    public function close(User $user): void
    {
        $id = $user->id;

        /*
         * Where the uploads live, read before anything is cleared.
         *
         * The cleanup at the end of this method used `getOriginal()`, which it
         * reached only after `$user->save()` — and saving syncs the originals,
         * so by then the "original" avatar was the null that had just been
         * written. It has therefore never deleted a single file: not avatars,
         * not covers. Every deleted account left its portrait readable on the
         * public disk.
         *
         * An avatar is stored as `asset('storage/…')`, an absolute URL, while a
         * cover is stored relative — so both shapes are reduced to a disk path
         * here. An avatar taken from Discord's CDN has no `/storage/` in it and
         * is not ours to delete; it drops out as null.
         */
        $ownedFiles = collect([$user->avatar_url, $user->cover_image])
            ->filter()
            ->map(function (string $value): ?string {
                $path = str_contains($value, '/storage/') ? Str::after($value, '/storage/') : $value;

                return str_starts_with($path, 'http') ? null : $path;
            })
            ->filter()
            ->all();

        // Anonymize personal data
        $user->email = "deleted_{$id}@deleted.techplay.gg";
        $user->name = 'Deleted User';
        $user->username = "deleted_user_{$id}";
        $user->display_name = null;
        $user->bio = null;
        $user->avatar_url = null;
        $user->cover_image = null;
        $user->discord_id = null;

        // The row stays so that what the account wrote keeps an author, and
        // until 30 Dec 2026 it kept the password too: the hash of a real one,
        // on a row nobody will sign in to again. Replaced by one nobody knows.
        $user->password = Str::random(64);
        $user->email_verified_at = null;

        // These all still named the person after "deletion": platform handles
        // on the public profile, hardware, location, the editorial byline.
        /*
         * Kolone se provjeravaju kroz getAttributes() jer ih cetiri ovdje
         * uopste ne postoje na tabeli — steam_id, psn_id, xbox_gamertag i
         * discord_username. Straza ih cini bezopasnim, ali je i sakrila da
         * `gamertags`, koja POSTOJI i drzi platformske nadimke, nije bila na
         * spisku: poslije "brisanja" naloga nadimci su ostajali u bazi.
         * Nadjeno u pregledu 28.08.2026, na sedam naloga.
         */
        foreach ([
            'gamertags',
            'steam_id', 'psn_id', 'xbox_gamertag', 'discord_username',
            'discord_avatar',
            // Google, dodan 10.09.2026. Test brisanja naloga ga je uhvatio isti
            // dan kad je kolona nastala — probni podatak je prezivio brisanje,
            // sto je tacno ono za sta taj test i postoji.
            'google_id', 'google_avatar',
            // Ostaci veze s Discordom. discord_id se brisao, a ova dva su
            // ostajala — kad je clanstvo uslo i kad je zadnji put provjereno.
            'discord_guild_joined_at', 'discord_guild_checked_at',
            'location', 'tagline', 'author_slug', 'author_social_links',
        ] as $column) {
            if (array_key_exists($column, $user->getAttributes())) {
                $user->{$column} = null;
            }
        }

        // Ova je NOT NULL, pa se gasi a ne prazni. Prvi pokusaj ju je stavio u
        // istu petlju s ostalima i brisanje naloga je pocelo da vraca 500 —
        // uhvaceno testom prije nego je iko probao.
        if (array_key_exists('discord_guild_member', $user->getAttributes())) {
            $user->discord_guild_member = false;
        }

        $user->save();

        // The linked accounts carried the raw Steam64 / XUID and persona name,
        // and the public profile listed them.
        ConnectedAccount::where('user_id', $id)->delete();

        // The sign-in links are a second table holding the same kind of secret:
        // access and refresh tokens for Discord. They outlived
        // the account until 29 Dec 2026, while the privacy policy and the help
        // centre both said they were deleted.
        UserIntegration::where('user_id', $id)->delete();

        // The account is emptied, not removed, so the foreign key never fires.
        DB::table('gta6_marks')->where('user_id', $id)->delete();
        DB::table('piece_drafts')->where('user_id', $id)->delete();

        // The paths were taken before the columns were cleared — see above.
        foreach ($ownedFiles as $path) {
            Storage::disk('public')->delete($path);
        }

        /*
         * The address and the browser string a giveaway entry recorded.
         *
         * Both were collected to catch somebody entering twice, and both are
         * personal data that outlives the reason for holding them the moment
         * the giveaway closes — let alone the moment the account is deleted.
         * The entry row itself stays: it is part of a draw that has a winner,
         * and removing it would change a result already announced.
         */
        DB::table('giveaway_entries')
            ->where('user_id', $id)
            ->update(['ip_address' => null, 'user_agent' => null]);

        // Revoke all tokens
        $user->tokens()->delete();
    }
}
