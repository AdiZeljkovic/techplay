<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\SyncEpicLibrary;
use App\Jobs\SyncGogLibrary;
use App\Jobs\SyncPlayStationLibrary;
use App\Jobs\SyncSteamLibrary;
use App\Jobs\SyncXboxLibrary;
use App\Models\ConnectedAccount;
use App\Models\User;
use App\Services\AchievementService;
use App\Services\EpicService;
use App\Services\FunnelAnalytics;
use App\Services\GogService;
use App\Services\OpenXblService;
use App\Services\PlayStationService;
use App\Services\PresenceService;
use App\Services\SteamService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ConnectedAccountController extends Controller
{
    use ApiResponse;

    /**
     * Past this, a row still saying `syncing` has nobody behind it.
     *
     * Deliberately the same six hours `platforms:resync` uses — two different
     * thresholds for the same judgement is how they drift apart.
     */
    private const STALE_SYNC_HOURS = 6;

    /**
     * GET /connected-accounts — list all connected accounts for the auth user.
     */
    public function index(Request $request): JsonResponse
    {
        $accounts = ConnectedAccount::where('user_id', $request->user()->id)
            ->get(['id', 'provider', 'display_name', 'sync_status', 'sync_error', 'last_synced_at', 'visibility', 'metadata', 'updated_at'])
            ->map(fn (ConnectedAccount $account) => [
                'id' => $account->id,
                'provider' => $account->provider,
                'display_name' => $account->display_name,
                'sync_status' => $account->sync_status,
                'sync_error' => $account->sync_error,
                'last_synced_at' => $account->last_synced_at?->toIso8601String(),
                'visibility' => $account->visibility,
                /*
                 * Whether `syncing` still means anything.
                 *
                 * A worker killed outright never releases the lock, so the row
                 * can keep saying `syncing` with nobody behind it. Sent as an
                 * answer rather than a timestamp so the six-hour threshold lives
                 * in one place — the screen greys its button on this, and the
                 * sync endpoint lets a retry through on the same rule.
                 */
                'sync_stale' => $account->sync_status === 'syncing'
                    && $account->updated_at?->lt(now()->subHours(self::STALE_SYNC_HOURS)),
                // Whether the gamertag was ever proved, and when a PlayStation
                // link will need a fresh token — both things the screen has to
                // say out loud rather than discover by failing.
                'verified' => data_get($account->metadata, 'verified_at') !== null,
                'reconnect_after' => data_get($account->metadata, 'reconnect_after'),
            ]);

        // provider_user_id is deliberately not here. It is a Steam ID or an
        // XUID — a stable handle to somebody's account elsewhere, and the
        // screen has a display name to show instead.
        return $this->success($accounts);
    }

    /**
     * POST /connected-accounts/steam/connect — initiate Steam OpenID flow.
     * Returns the Steam login URL for the frontend to redirect to.
     */
    public function steamConnectUrl(Request $request): JsonResponse
    {
        // A short-lived, single-purpose handle — not a bearer token. This
        // URL travels to steamcommunity.com, lands in the user's history and
        // comes back as a query string in our access logs; a full-privilege
        // Sanctum token with a seven-day life had no business in it.
        $state = Str::random(48);
        Cache::put(
            'steam:link:'.$state,
            $request->user()->id,
            now()->addMinutes(10)
        );

        $returnUrl = url('/api/v1/connected-accounts/steam/callback').'?state='.$state;

        $params = http_build_query([
            'openid.ns' => 'http://specs.openid.net/auth/2.0',
            'openid.mode' => 'checkid_setup',
            'openid.return_to' => $returnUrl,
            'openid.realm' => config('app.url'),
            'openid.identity' => 'http://specs.openid.net/auth/2.0/identifier_select',
            'openid.claimed_id' => 'http://specs.openid.net/auth/2.0/identifier_select',
        ]);

        return $this->success(['url' => 'https://steamcommunity.com/openid/login?'.$params]);
    }

    /**
     * GET /connected-accounts/steam/callback — Steam OpenID callback.
     * Verifies the assertion, stores the account, queues a sync.
     */
    public function steamCallback(Request $request, SteamService $steam): RedirectResponse
    {
        // The handle first. It costs one cache read, where checking the
        // assertion is a request to Steam — so an address nobody was sent to
        // makes this server do nothing at all. `pull` reads and removes in one
        // step, so a replayed callback finds nothing either.
        $state = (string) $request->input('state', '');
        $userId = $state !== ''
            ? Cache::pull('steam:link:'.$state)
            : null;

        $user = $userId ? User::find($userId) : null;
        if (! $user) {
            return redirect(config('app.frontend_url').'/settings?section=connections&steam_error=1');
        }

        $steamId = $this->verifySteamOpenId($request, $state);

        if (! $steamId) {
            return redirect(config('app.frontend_url').'/settings?section=connections&steam_error=1');
        }

        // One Steam account, one member — the rule every other platform here
        // already had.
        $taken = ConnectedAccount::where('provider', 'steam')
            ->where('provider_user_id', $steamId)
            ->where('user_id', '!=', $user->id)
            ->exists();

        if ($taken) {
            return redirect(config('app.frontend_url').'/settings?section=connections&steam_error=taken');
        }

        // Get display name from Steam
        $profile = $steam->getPlayerSummary($steamId);
        $displayName = $profile['personaname'] ?? null;

        $account = ConnectedAccount::updateOrCreate(
            ['user_id' => $user->id, 'provider' => 'steam'],
            [
                'provider_user_id' => $steamId,
                'display_name' => $displayName,
                'sync_status' => 'pending',
                'visibility' => 'public',
            ]
        );

        SyncSteamLibrary::dispatch($account->id)->onQueue('default');

        FunnelAnalytics::increment($account->wasRecentlyCreated ? 'steam_connected' : 'steam_reconnected');

        // Check connected_accounts achievement after linking Steam
        try {
            app(AchievementService::class)->check($user, ['connected_accounts']);
        } catch (\Throwable) {
        }

        return redirect(config('app.frontend_url').'/settings?section=connections&steam_connected=1');
    }

    /** Hours a code waits to be put in the bio. */
    private const XBOX_CLAIM_HOURS = 24;

    private function xboxClaimKey(Request $request): string
    {
        return 'xbox:claim:'.$request->user()->id;
    }

    /** Has somebody else already shown that this gamertag is theirs? */
    private function xboxTaken(string $xuid, Request $request): bool
    {
        return ConnectedAccount::where('provider', 'xbox')
            ->where('provider_user_id', $xuid)
            ->where('user_id', '!=', $request->user()->id)
            ->proven()
            ->exists();
    }

    /**
     * POST /connected-accounts/xbox/connect — "this gamertag is mine".
     *
     * Xbox has no sign-in for other sites and OpenXBL answers about anybody, so
     * a typed gamertag proves nothing. Until 29 Dec 2026 it connected all the
     * same: the profile showed somebody else's handle, their library landed on
     * the claimant's shelf, and the real owner was told it was taken.
     *
     * So this answers with a code and connects nothing. The claim waits outside
     * the table, because a row there is already an account to the profile, the
     * weekly import, the quests and the trophies.
     */
    public function xboxConnect(Request $request, OpenXblService $xbl): JsonResponse
    {
        $request->validate(['gamertag' => 'required|string|min:2|max:32']);

        $profile = $xbl->findByGamertag($request->input('gamertag'));

        if (! $profile) {
            return $this->error("Couldn't find that gamertag on Xbox Live. Check the spelling — and note the profile must not be private.", 404);
        }

        if ($this->xboxTaken($profile['xuid'], $request)) {
            return $this->error('That gamertag is already linked to another TechPlay account.', 409);
        }

        // Asking twice gives the same code: the first one may be in the bio by now.
        $before = Cache::get($this->xboxClaimKey($request));
        $code = data_get($before, 'xuid') === $profile['xuid']
            ? $before['code']
            : 'TP-'.strtoupper(Str::random(6));

        Cache::put($this->xboxClaimKey($request), [...$profile, 'code' => $code], now()->addHours(self::XBOX_CLAIM_HOURS));

        return $this->success([
            'gamertag' => $profile['gamertag'],
            'code' => $code,
        ], 'Put the code in your Xbox bio to finish.');
    }

    /**
     * POST /connected-accounts/xbox/verify/confirm — read the code back and connect.
     */
    public function xboxVerifyConfirm(Request $request, OpenXblService $xbl): JsonResponse
    {
        $claim = Cache::get($this->xboxClaimKey($request));

        if (! $claim) {
            return $this->error('That code has expired. Enter your gamertag again for a new one.', 422);
        }

        $summary = $xbl->playerSummary($claim['xuid']);

        // Xbox itself is unreachable — a different answer from "the code is
        // not there", and one the reader can do nothing about by editing
        // their bio again.
        if ($summary === null) {
            return $this->error("Couldn't reach Xbox just now. Try again in a moment.", 503);
        }

        if (! str_contains(strtoupper((string) data_get($summary, 'bio', '')), $claim['code'])) {
            return $this->error("The code isn't in that Xbox bio yet. Xbox can take a minute to show a change, and the bio has to be visible to everyone.", 422);
        }

        if ($this->xboxTaken($claim['xuid'], $request)) {
            return $this->error('That gamertag is already linked to another TechPlay account.', 409);
        }

        // Whoever only typed this gamertag, back when that was enough, makes way.
        ConnectedAccount::where('provider', 'xbox')
            ->where('provider_user_id', $claim['xuid'])
            ->where('user_id', '!=', $request->user()->id)
            ->delete();

        $account = ConnectedAccount::updateOrCreate(
            ['user_id' => $request->user()->id, 'provider' => 'xbox'],
            [
                'provider_user_id' => $claim['xuid'],
                'display_name' => $claim['gamertag'],
                'sync_status' => 'pending',
                'visibility' => 'public',
                'metadata' => [
                    'gamerscore' => $claim['gamerscore'],
                    'avatar' => $claim['avatar'],
                    'verified_at' => now()->toIso8601String(),
                ],
            ]
        );

        Cache::forget($this->xboxClaimKey($request));

        SyncXboxLibrary::dispatch($account->id)->onQueue('default');

        FunnelAnalytics::increment($account->wasRecentlyCreated ? 'xbox_connected' : 'xbox_reconnected');

        try {
            app(AchievementService::class)->check($request->user(), ['connected_accounts']);
        } catch (\Throwable) {
        }

        return $this->success(
            ['gamertag' => $account->display_name],
            "Connected as {$account->display_name} — importing your library now. You can take the code out of your bio."
        );
    }

    /**
     * POST /connected-accounts/playstation/connect
     *
     * Sony runs no developer programme and offers no consent screen, so the
     * only way in is the token the PlayStation website already put in the
     * reader's own browser. We ask for it plainly and say what it does.
     */
    public function playstationConnect(Request $request, PlayStationService $psn): JsonResponse
    {
        if (! $psn->enabled()) {
            return $this->error('PlayStation linking is switched off right now.', 503);
        }

        $data = $request->validate([
            // Sony's npsso is a 64-character token. Loose on the length so a
            // format change does not lock everybody out before we notice.
            'npsso' => 'required|string|min:32|max:256',
        ]);

        $tokens = $psn->exchangeNpsso(trim($data['npsso']));

        if (! $tokens) {
            /*
             * Sony refused the token, and the expiry is the cause we can stand
             * behind.
             *
             * This message briefly also blamed a second application holding
             * the PlayStation session — a reader's own theory, which read well
             * and was never true of his case: linking was broken on our side
             * for everyone. Naming an unverified cause sends people off to
             * revoke things that were never the problem, so it says the one
             * thing that is documented and leaves the rest to the help page.
             */
            return $this->error(
                'Sony would not accept that token. It expires within minutes, so reload the Sony page and '
                    .'copy a fresh one rather than reusing what is on your clipboard.',
                422
            );
        }

        $profile = $psn->profile($tokens['access_token']);

        if (! $profile) {
            /*
             * 503, not 502 — the reader has to be able to read this.
             *
             * Cloudflare replaces a 502 or a 504 from the origin with its own
             * error page, body and all, so a message sent with either status
             * never reaches the browser. This exact sentence was returned eight
             * times across two days and not one reader saw it; they all saw the
             * generic fallback and had nothing to go on.
             *
             * 503 is also the more honest code. Nothing here is a bad gateway:
             * we reached Sony, Sony answered, and the answer was short of what
             * we needed.
             */
            return $this->error(
                "Signed in, but PlayStation didn't say who you are. Try again in a minute — and if it "
                    .'keeps happening, tell us, because that one is on our side rather than yours.',
                503
            );
        }

        $takenByAnother = ConnectedAccount::where('provider', 'playstation')
            ->where('provider_user_id', $profile['account_id'])
            ->where('user_id', '!=', $request->user()->id)
            ->exists();

        if ($takenByAnother) {
            return $this->error('That PlayStation account is already linked to another TechPlay account.', 409);
        }

        $account = ConnectedAccount::updateOrCreate(
            ['user_id' => $request->user()->id, 'provider' => 'playstation'],
            [
                'provider_user_id' => $profile['account_id'],
                'display_name' => $profile['online_id'],
                'access_token' => $tokens['access_token'],
                'refresh_token' => $tokens['refresh_token'],
                'token_expires_at' => now()->addSeconds($tokens['expires_in']),
                'sync_status' => 'pending',
                'visibility' => 'public',
                // Roughly two months, which is what Sony's refresh window has
                // been. The connections screen warns before it lands rather
                // than letting a sync fail on the day.
                'metadata' => ['reconnect_after' => now()->addDays(55)->toDateString()],
            ]
        );

        SyncPlayStationLibrary::dispatch($account->id)->onQueue('default');

        try {
            app(AchievementService::class)->check($request->user(), ['connected_accounts']);
        } catch (\Throwable) {
        }

        return $this->success(
            ['online_id' => $profile['online_id']],
            "Connected as {$profile['online_id']} — importing your trophies now."
        );
    }

    /**
     * POST /connected-accounts/epic/connect — a code Epic hands out to whoever
     * is signed in.
     *
     * Epic Account Services, the OAuth a website may use, has no entitlements
     * scope — checked against Epic's own docs. So this is the launcher's flow,
     * the way Legendary and Heroic do it: the reader opens a page Epic answers
     * with a JSON authorizationCode and pastes it here.
     */
    public function epicConnect(Request $request, EpicService $epic): JsonResponse
    {
        if (! $epic->enabled()) {
            return $this->error('Epic linking is switched off right now.', 503);
        }

        $data = $request->validate([
            'code' => 'required|string|min:10|max:256',
        ]);

        $tokens = $epic->exchangeCode(trim($data['code']));

        if (! $tokens) {
            return $this->error(
                "That code didn't work. Epic's codes are single-use and expire in minutes — open the link again and copy a fresh one.",
                422,
            );
        }

        if (! $tokens['account_id']) {
            // 503, not 502: Cloudflare swaps a 502 body for its own error page,
            // so the reader would see nothing. See the note on playstationConnect.
            return $this->error("Signed in, but Epic didn't say who you are. Try again in a minute.", 503);
        }

        $takenByAnother = ConnectedAccount::where('provider', 'epic')
            ->where('provider_user_id', $tokens['account_id'])
            ->where('user_id', '!=', $request->user()->id)
            ->exists();

        if ($takenByAnother) {
            return $this->error('That Epic account is already linked to another TechPlay account.', 409);
        }

        $account = ConnectedAccount::updateOrCreate(
            ['user_id' => $request->user()->id, 'provider' => 'epic'],
            [
                'provider_user_id' => $tokens['account_id'],
                'display_name' => $tokens['display_name'],
                'access_token' => $tokens['access_token'],
                'refresh_token' => $tokens['refresh_token'],
                'token_expires_at' => now()->addSeconds($tokens['expires_in']),
                'sync_status' => 'pending',
                'visibility' => 'public',
            ]
        );

        SyncEpicLibrary::dispatch($account->id)->onQueue('default');

        try {
            app(AchievementService::class)->check($request->user(), ['connected_accounts']);
        } catch (\Throwable) {
        }

        return $this->success(
            ['display_name' => $tokens['display_name']],
            'Connected — importing your Epic library now.',
        );
    }

    /**
     * POST /connected-accounts/gog/connect — a code out of the address bar.
     *
     * GOG has no OAuth programme for third parties, so this is the flow the
     * Galaxy client uses: the reader signs in on GOG's own page, lands on a
     * blank success page, and copies the `code=` out of the URL. Exactly the
     * shape the PlayStation link already has, for exactly the same reason —
     * there is no consent screen to send them to.
     */
    public function gogConnect(Request $request, GogService $gog): JsonResponse
    {
        if (! $gog->enabled()) {
            return $this->error('GOG linking is switched off right now.', 503);
        }

        $data = $request->validate([
            // GOG's codes have been a fixed length for years; loose bounds so
            // a format change does not lock everybody out before we notice.
            'code' => 'required|string|min:10|max:256',
        ]);

        $tokens = $gog->exchangeCode(trim($data['code']));

        if (! $tokens) {
            return $this->error(
                "That code didn't work. It can only be used once and expires quickly — open the GOG sign-in link again and copy a fresh one.",
                422,
            );
        }

        $gogUserId = $tokens['user_id'];

        if (! $gogUserId) {
            // 503, not 502: Cloudflare swaps a 502 body for its own error page,
            // so the reader would see nothing. See the note on playstationConnect.
            return $this->error("Signed in, but GOG didn't say who you are. Try again in a minute.", 503);
        }

        $takenByAnother = ConnectedAccount::where('provider', 'gog')
            ->where('provider_user_id', $gogUserId)
            ->where('user_id', '!=', $request->user()->id)
            ->exists();

        if ($takenByAnother) {
            return $this->error('That GOG account is already linked to another TechPlay account.', 409);
        }

        // The token exchange returns an id and no name. Asked for separately so
        // the settings list has something to show beside the account, the way
        // Steam shows a persona and Xbox a gamertag.
        $displayName = $gog->username($tokens['access_token'], GogService::CONNECT_NAME_TIMEOUT);

        $account = ConnectedAccount::updateOrCreate(
            ['user_id' => $request->user()->id, 'provider' => 'gog'],
            array_filter([
                'provider_user_id' => $gogUserId,
                'access_token' => $tokens['access_token'],
                'refresh_token' => $tokens['refresh_token'],
                'token_expires_at' => now()->addSeconds($tokens['expires_in']),
                'sync_status' => 'pending',
                'visibility' => 'public',
                // Dropped by array_filter when GOG did not answer, so a name we
                // already hold survives a reconnect that could not fetch one.
                'display_name' => $displayName,
            ], fn ($v) => $v !== null)
        );

        SyncGogLibrary::dispatch($account->id)->onQueue('default');

        try {
            app(AchievementService::class)->check($request->user(), ['connected_accounts']);
        } catch (\Throwable) {
        }

        return $this->success(
            ['login_url' => GogService::LOGIN_URL],
            'Connected — importing your GOG library now.',
        );
    }

    /**
     * POST /connected-accounts/{id}/sync — re-trigger a sync.
     */
    public function sync(Request $request, int $id): JsonResponse
    {
        $account = ConnectedAccount::where('user_id', $request->user()->id)->findOrFail($id);

        /*
         * `syncing` blocks a second run — but only while a sync could still be
         * running.
         *
         * Two things already release the lock: the jobs do it in failed(), which
         * covers a timeout, and `platforms:resync` sweeps anything older than six
         * hours, which covers a worker killed outright before failed() could run.
         *
         * That sweep is weekly. So a member whose sync died on a Thursday kept a
         * disabled button and a 422 until the following Wednesday — the recovery
         * existed and simply arrived days late. The same six-hour threshold is
         * applied here so they can just press the button again.
         */
        if ($account->sync_status === 'syncing'
            && $account->updated_at?->gt(now()->subHours(self::STALE_SYNC_HOURS))) {
            return $this->error('Sync already in progress', 422);
        }

        if (! $account->isProven()) {
            return $this->error('Show that this gamertag is yours first.', 422);
        }

        $account->update(['sync_status' => 'pending']);

        match ($account->provider) {
            'steam' => SyncSteamLibrary::dispatch($account->id)->onQueue('default'),
            'xbox' => SyncXboxLibrary::dispatch($account->id)->onQueue('default'),
            'playstation' => SyncPlayStationLibrary::dispatch($account->id)->onQueue('default'),
            default => null,
        };

        return $this->success(['message' => 'Sync queued']);
    }

    /**
     * PATCH /connected-accounts/{id}/visibility — show or hide what this
     * account says about you.
     *
     * The settings page has always told the reader "only you control its
     * visibility", and there was no control: connecting set `public` and
     * nothing could ever change it, so the only way to stop publishing what you
     * are playing was to disconnect the account.
     *
     * The column was already doing real work — PollSteamPresence only reads
     * accounts marked public, and the profile's Xbox chip checks the same — so
     * this is a switch for a mechanism that already existed.
     */
    public function visibility(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'visibility' => 'required|in:public,private',
        ]);

        $account = ConnectedAccount::where('user_id', $request->user()->id)->findOrFail($id);

        $account->update(['visibility' => $data['visibility']]);

        // Going private stops the poller at its next pass, but whatever it last
        // wrote is on the profile now.
        if ($data['visibility'] === 'private') {
            $presence = app(PresenceService::class);
            $active = $presence->getActive($request->user());

            if ($active && $active->source === $account->provider) {
                $presence->clear($request->user());
            }
        }

        return $this->success(
            ['visibility' => $account->visibility],
            $data['visibility'] === 'public' ? 'Visible on your profile.' : 'Hidden from your profile.'
        );
    }

    /**
     * DELETE /connected-accounts/{id} — disconnect an account.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        ConnectedAccount::where('user_id', $request->user()->id)->findOrFail($id)->delete();

        return $this->success(['message' => 'Account disconnected']);
    }

    /**
     * Verify Steam OpenID 2.0 response by sending it back to Steam.
     */
    /**
     * Ask Steam whether the assertion it just sent us is really its own.
     *
     * This has never once returned true. `$request->all()` was handing back
     * `openid_claimed_id`, `openid_sig`, `openid_signed` — PHP rewrites a dot
     * in a query-string key to an underscore, and has since forever — while
     * check_authentication requires every field echoed back under the exact
     * name Steam sent it with. The one key that kept its dot was the
     * `openid.mode` this method set itself, so Steam received a payload with
     * no recognisable OpenID fields in it and answered is_valid:false. Every
     * attempt redirected to steam_error=1, which nothing on the frontend
     * displayed, so linking Steam looked like a button that did nothing.
     *
     * `parse_str()` is no escape: it performs the same substitution. The raw
     * query string has to be split by hand.
     */
    private function verifySteamOpenId(Request $request, string $state): ?string
    {
        $params = [];

        foreach (explode('&', (string) $request->server('QUERY_STRING')) as $pair) {
            if ($pair === '') {
                continue;
            }

            [$key, $value] = array_pad(explode('=', $pair, 2), 2, '');
            $key = urldecode($key);

            // Only the assertion goes back. `state` is ours, not Steam's.
            if (str_starts_with($key, 'openid.')) {
                $params[$key] = urldecode($value);
            }
        }

        if (! isset($params['openid.sig'], $params['openid.signed'])) {
            Log::warning('Steam OpenID callback carried no signature.', ['keys' => array_keys($params)]);

            return null;
        }

        /*
         * Whose account this is, read from the part Steam signed.
         *
         * It used to be read back out of the request as `openid_claimed_id`,
         * which is PHP's spelling of the parameter and not Steam's. Sent
         * alongside a real assertion, a second parameter with that name was
         * never part of what Steam checked and was the one this method
         * believed — so anybody could sign in to Steam as themselves and link
         * somebody else's account. Found in the review of 30 Dec 2026.
         *
         * The signature has to cover the id and the address it was issued for,
         * and that address has to be this callback with this handle: an
         * assertion made for another site is a real one too.
         */
        $signed = explode(',', $params['openid.signed']);
        $ours = url('/api/v1/connected-accounts/steam/callback').'?state='.$state;

        if (array_diff(['claimed_id', 'identity', 'return_to'], $signed) !== []
            || ($params['openid.return_to'] ?? '') !== $ours
            || ! preg_match('#^https://steamcommunity\.com/openid/id/(\d{17})$#', $params['openid.claimed_id'] ?? '', $id)) {
            Log::warning('Steam OpenID assertion was not made for this callback.', ['signed' => $signed]);

            return null;
        }

        $params['openid.mode'] = 'check_authentication';

        try {
            $response = Http::asForm()
                ->timeout(10)
                ->post('https://steamcommunity.com/openid/login', $params);
        } catch (\Throwable $e) {
            Log::warning('Steam OpenID verification could not reach Steam.', ['error' => $e->getMessage()]);

            return null;
        }

        $valid = str_contains($response->body(), 'is_valid:true');

        if (! $valid) {
            // Silence here is what hid this for months: three attempts across
            // two weeks, all 302, and not one line in the log to say why.
            Log::warning('Steam OpenID assertion rejected by Steam.', [
                'status' => $response->status(),
                'body' => Str::limit($response->body(), 200),
            ]);
        }

        return $valid ? $id[1] : null;
    }
}
