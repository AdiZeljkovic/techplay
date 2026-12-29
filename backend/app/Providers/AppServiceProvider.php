<?php

namespace App\Providers;

use App\Models\Article;
use App\Models\Category;
use App\Models\Comment;
use App\Models\ConnectedAccount;
use App\Models\Game;
use App\Models\GameRating;
use App\Models\GiveawayEntry;
use App\Models\Gta6Character;
use App\Models\Gta6Vehicle;
use App\Models\Gta6Weapon;
use App\Models\Guide;
use App\Models\HelpArticle;
use App\Models\HelpCategory;
use App\Models\Order;
use App\Models\PageSeo;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\User;
use App\Notifications\AdminAlert;
use App\Observers\ArticleObserver;
use App\Observers\ArticleVersionObserver;
use App\Observers\CategoryObserver;
use App\Observers\CommentObserver;
use App\Observers\ConnectedAccountObserver;
use App\Observers\ContentObserver;
use App\Observers\GameObserver;
use App\Observers\GameRatingObserver;
use App\Observers\GiveawayEntryObserver;
use App\Observers\Gta6CharacterObserver;
use App\Observers\Gta6VehicleObserver;
use App\Observers\Gta6WeaponObserver;
use App\Observers\GuideObserver;
use App\Observers\HelpArticleObserver;
use App\Observers\HelpCategoryObserver;
use App\Observers\OrderObserver;
use App\Observers\PageSeoObserver;
use App\Observers\ProductObserver;
use App\Observers\SiteSettingObserver;
use App\Observers\UserDropdownObserver;
use App\Services\LoggingService;
use App\Services\RewardLedger;
use App\Services\Socialite\BattleNetProvider;
use App\Services\Socialite\DiscordProvider;
use Filament\Forms\Components\FileUpload;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Socialite\Contracts\Factory;
use Symfony\Component\Mime\Address;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Request-scoped, and `scoped` is the word that makes it so.
        //
        // `singleton` means "one per container", which under FPM happens to be
        // one per request — the assumption this line was written under. Octane
        // keeps the container alive across requests, so the ledger became one
        // per worker: a reader's response could carry the XP, the unlocked
        // achievements and the rank promotion of everyone that worker had
        // served since it booted, and the entry list grew until it restarted.
        //
        // `scoped` is flushed for us at both boundaries that matter —
        // FlushTemporaryContainerInstances on RequestTerminated in Octane, and
        // forgetScopedInstances between jobs in the queue worker, where awards
        // fired from observers otherwise piled up with nobody to read them.
        $this->app->scoped(RewardLedger::class);

        // A floor under every outbound HTTP call. Guzzle's default timeout is
        // zero — meaning wait forever — and several integrations in the request
        // path (Turnstile on login, Steam OpenID, the PayPal webhook verifier)
        // set none of their own. One slow third party could pin every Octane
        // worker until the whole site stopped answering. Callers that need
        // longer still override this per request.
        Http::globalOptions([
            'timeout' => 10,
            'connect_timeout' => 3,
        ]);
    }

    /**
     * The default 60/min-per-IP api limiter, with one exception: our own
     * Next.js server. Every SSR request reaches Octane from 127.0.0.1, so
     * the whole site's server-side rendering shared a single visitor's
     * budget — five API calls per game page meant twelve page views a
     * minute site-wide before the backend started answering 429, which the
     * frontend dutifully showed readers as missing pages. The SSR process
     * now identifies itself with a shared-secret header instead; source IP
     * proves nothing here, since X-Forwarded-For passes through.
     */
    /**
     * Two headers every message leaves with, set in one place.
     *
     * Our mail server's filter reported the message as having nowhere to reply
     * to and nothing saying what sent it. Neither is worth much alone; together
     * they are part of how a filter decides whether a sender is a person or a
     * mailing.
     *
     * `Reply-To` matters most. A message nobody can answer is a weaker signal
     * than one that can receive an answer — and a member who hits reply on a
     * confirmation mail should reach somebody rather than a bounce from
     * no-reply. The From address stays as it is; only the reply path is added.
     *
     * Set on the event rather than per Mailable so nothing can be missed: the
     * verification mail, the reset, the contact form, the newsletter and
     * anything added later all pass through here.
     */
    private function bootOutgoingMailHeaders(): void
    {
        Event::listen(function (MessageSending $event) {
            $message = $event->message;

            $replyTo = (string) config('mail.reply_to.address');

            if ($replyTo !== '' && $message->getReplyTo() === []) {
                $message->replyTo(new Address($replyTo, (string) config('mail.reply_to.name')));
            }

            $headers = $message->getHeaders();

            if (! $headers->has('X-Mailer')) {
                $headers->addTextHeader('X-Mailer', 'TechPlay');
            }
        });
    }

    private function bootApiRateLimiter(): void
    {
        /*
         * The public reads. Our own server renders are let through by the same
         * token as below: they all come from one address, so with one shared
         * count a single visitor asking fast enough could use it up and leave
         * the home page without its stories.
         */
        RateLimiter::for('reading', function ($request) {
            $secret = (string) config('services.internal.token');

            return $secret !== '' && hash_equals($secret, (string) $request->header('X-Internal-Token'))
                ? Limit::none()
                : Limit::perMinute(3000)->by((string) $request->ip());
        });

        RateLimiter::for('api', function ($request) {
            $secret = (string) config('services.internal.token');

            if ($secret !== '' && hash_equals($secret, (string) $request->header('X-Internal-Token'))) {
                return Limit::none();
            }

            /*
             * 300, not 60.
             *
             * 60 a minute sounds generous until it is measured against what one
             * page of this site actually asks for. A single reader browsing
             * normally on 20 Sep 2026 filed 101 requests in one minute and was
             * locked out: the feed went empty, notifications stopped, and
             * /auth/me failed so the header showed them as logged out.
             *
             * Nothing was wrong with their behaviour. Every page fires
             * /navigation/tree, /ads/sidebar, /user/notifications/counts and
             * /auth/me before it fires anything the page is about, so three or
             * four pages in a minute reaches the ceiling — and a reader clicking
             * through game after game is the most engaged one we have.
             *
             * This is a backstop, not the defence. Cloudflare and nginx meter
             * the edge, and everything genuinely worth protecting says so at
             * the route: throttle:5,10 on the data export, 10,1 on creating a
             * thread, 5,10 on password reset. Those numbers are the policy.
             * This one only has to be high enough that reading the site does
             * not trip it.
             */
            return Limit::perMinute(300)->by($request->user()?->id ?: $request->ip());
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->bootApiRateLimiter();
        $this->bootOutgoingMailHeaders();

        // Register custom Socialite providers
        $this->bootSocialite();

        // The reset link has to land on the frontend. Laravel's default builds
        // it with url(), which here is the API host — the user would follow the
        // mail into a domain that has no such page.
        ResetPassword::createUrlUsing(function ($user, string $token) {
            return rtrim(config('app.frontend_url'), '/')
                .'/reset-password?token='.$token
                .'&email='.urlencode($user->getEmailForPasswordReset());
        });

        // Every admin upload is raster-only, enforced server-side.
        //
        // Filament's ->image() expands to `image/*`, which includes
        // image/svg+xml — and an SVG is a script container. Uploaded to the
        // public disk it is served from api-beta.techplay.gg, the same origin
        // that holds the Filament session cookie, so a journalist could plant
        // one and send the link to an admin. Laravel's own `image` rule
        // dropped SVG in v11; Filament's helper did not follow.
        //
        // A rule rather than acceptedFileTypes: rules accumulate, so a later
        // ->image() cannot widen it back, and an upload added tomorrow is
        // covered without anyone remembering.
        FileUpload::configureUsing(function (FileUpload $upload): void {
            $upload->rule('mimes:jpeg,jpg,png,gif,webp,avif');
        });

        // Force HTTPS in production/staging and fix URL generation.
        // The host check that used to live here read request() during boot,
        // which under Octane runs once per worker before any request exists —
        // so it took a different branch depending on the runtime.
        if ($this->app->environment('production', 'staging')) {
            URL::forceScheme('https');

            // Fix APP_URL if it's set to HTTP in .env
            if (str_starts_with(config('app.url'), 'http://')) {
                config(['app.url' => str_replace('http://', 'https://', config('app.url'))]);
            }
        }
        // Every observer is registered here and nowhere else.
        //
        // ArticleObserver was registered twice — here and again in
        // Article::booted() — and Laravel appends a listener per registration
        // rather than deduplicating. Every publish therefore ran the whole
        // fan-out twice: two Discord announcements, two notification walks over
        // every tracker and wishlister, two IndexNow submissions, and two
        // payouts to the author. The ledger still shows it: the same article
        // credited twice, a second apart. Live from 20 Jun to 29 Aug 2026.
        //
        // A model that registers its own observer looks harmless in isolation,
        // which is exactly why it survived two months. Keep the list here.
        Article::observe(ContentObserver::class);
        Article::observe(ArticleVersionObserver::class);

        // Real-time broadcast observers
        Article::observe(ArticleObserver::class);
        Comment::observe(CommentObserver::class);
        GameRating::observe(GameRatingObserver::class);
        Product::observe(ProductObserver::class);
        Guide::observe(GuideObserver::class);
        HelpArticle::observe(HelpArticleObserver::class);
        HelpCategory::observe(HelpCategoryObserver::class);
        User::observe(UserDropdownObserver::class);
        Category::observe(CategoryObserver::class);
        SiteSetting::observe(SiteSettingObserver::class);
        PageSeo::observe(PageSeoObserver::class);
        Order::observe(OrderObserver::class);

        // GTA 6 content observers — cache invalidation + Next.js ISR revalidation
        Gta6Character::observe(Gta6CharacterObserver::class);
        Gta6Vehicle::observe(Gta6VehicleObserver::class);
        Gta6Weapon::observe(Gta6WeaponObserver::class);

        // Game database — Cloudflare/ISR revalidation + IndexNow on Filament edits
        Game::observe(GameObserver::class);

        // Progression for the two things members actually do that nothing was
        // watching: linking a library, and entering a giveaway.
        ConnectedAccount::observe(ConnectedAccountObserver::class);
        GiveawayEntry::observe(GiveawayEntryObserver::class);

        // Prevent N+1 queries in non-production environments
        Model::preventLazyLoading(! app()->isProduction());

        // MONITORING: Query performance logging
        if (config('logging.slow_query_threshold')) {
            DB::listen(function ($query) {
                if ($query->time > config('logging.slow_query_threshold', 1000)) {
                    app(LoggingService::class)->logSlowQuery(
                        $query->sql,
                        $query->time,
                        $query->bindings
                    );
                }
            });
        }

    }

    /**
     * Register custom Socialite providers
     */
    protected function bootSocialite(): void
    {
        $socialite = $this->app->make(Factory::class);

        /*
         * Socialite builds its own Guzzle client, so the floor set by
         * Http::globalOptions() in register() does not reach it — and Guzzle's
         * own default is no timeout at all. Both the token exchange and the
         * profile fetch happen while somebody is signing in, on an Octane
         * worker: a discord.com that accepts the connection and then says
         * nothing would hold that worker until the process was restarted.
         *
         * The same numbers as the global floor, for the same reason.
         */
        $guzzle = ['guzzle' => ['timeout' => 10, 'connect_timeout' => 3]];

        $socialite->extend('battlenet', function ($app) use ($socialite, $guzzle) {
            $config = array_merge(config('services.battlenet'), $guzzle);

            return $socialite->buildProvider(BattleNetProvider::class, $config);
        });

        // Without this, Socialite::driver('discord') throws — which is what
        // both "Sign in with Discord" buttons have been doing.
        $socialite->extend('discord', function ($app) use ($socialite, $guzzle) {
            return $socialite->buildProvider(
                DiscordProvider::class,
                array_merge(config('services.discord'), $guzzle),
            );
        });

        /*
         * A failed job tells somebody.
         *
         * Until now a job could die and leave two traces: a row in
         * `failed_jobs`, and a red number on a dashboard you have to already be
         * looking at. This reaches the bell in the top bar instead.
         *
         * `Queue::failing()` fires once per job after its final retry, so it is
         * not chatty. And `AdminAlert` is deliberately not queued — an alert
         * about the queue being broken must not be delivered by the queue.
         */
        Queue::failing(function (JobFailed $event): void {
            AdminAlert::send(
                title: 'Job failed: '.class_basename($event->job->resolveName()),
                body: Str::limit($event->exception->getMessage(), 140),
                colour: 'danger',
            );
        });
    }
}
