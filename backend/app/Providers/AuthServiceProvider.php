<?php

namespace App\Providers;

use App\Models\Achievement;
use App\Models\Article;
use App\Models\BrokenLink;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Game;
use App\Models\GameRating;
use App\Models\Giveaway;
use App\Models\Gta6Character;
use App\Models\Gta6Vehicle;
use App\Models\Gta6Weapon;
use App\Models\Guide;
use App\Models\Gw2Achievement;
use App\Models\Gw2Change;
use App\Models\Gw2Event;
use App\Models\Gw2ForgeRecipe;
use App\Models\Gw2Goal;
use App\Models\Gw2Guide;
use App\Models\Gw2Product;
use App\Models\Gw2Rule;
use App\Models\Gw2Source;
use App\Models\HelpArticle;
use App\Models\HelpCategory;
use App\Models\MailTemplate;
use App\Models\Media;
use App\Models\Order;
use App\Models\PageSeo;
use App\Models\Product;
use App\Models\Quest;
use App\Models\Rank;
use App\Models\Redirect;
use App\Models\Report;
use App\Models\SiteSetting;
use App\Models\User;
use App\Models\UserGame;
use App\Policies\AdminOnlyPolicy;
use App\Policies\ArticlePolicy;
use App\Policies\ContentPolicy;
use App\Policies\ModerationPolicy;
use App\Policies\UserManagementPolicy;
use Croustibat\FilamentJobsMonitor\Models\QueueMonitor;
use Illuminate\Foundation\Support\Providers\AuthServiceProvider as ServiceProvider;
use Spatie\Permission\Models\Role;

class AuthServiceProvider extends ServiceProvider
{
    /**
     * The policy mappings for the application.
     *
     * Every model behind a Filament resource is listed. Filament treats an
     * unmapped model as "allowed", so an omission here is not a missing
     * feature — it is an open door for anyone who can open the panel. The GTA 6,
     * Guild Wars 2 and help models have no screen since January 2027 and stay
     * listed, so that one coming back does not arrive unguarded.
     *
     * @var array<class-string, class-string>
     */
    protected $policies = [
        // Editorial — these three keep their own hand-written policies, which
        // are already tiered by permission (create/update on `manage content`,
        // delete on `delete articles`, publish on `publish articles`).
        Article::class => ArticlePolicy::class,

        // Moderation
        Comment::class => ModerationPolicy::class,
        Report::class => ModerationPolicy::class,

        // Editorial content and the curated databases
        Category::class => ContentPolicy::class,
        Game::class => ContentPolicy::class,
        GameRating::class => ContentPolicy::class,
        Gta6Character::class => ContentPolicy::class,
        Gta6Vehicle::class => ContentPolicy::class,
        Gta6Weapon::class => ContentPolicy::class,
        Guide::class => ContentPolicy::class,
        // Editorial in the strictest sense: these rows decide what the Guild
        // Wars 2 advisor tells a reader, so an open door here writes advice.
        Gw2Rule::class => ContentPolicy::class,
        // Spawn times somebody has to check against the game. Editorial, same
        // as the rules: a wrong one sends a player to an empty map.
        Gw2Event::class => ContentPolicy::class,
        // Curation: which achievements the advisor may speak confidently about,
        // and which goals a player may pick. Editorial in the strictest sense.
        Gw2Achievement::class => ContentPolicy::class,
        Gw2Goal::class => ContentPolicy::class,
        Gw2Guide::class => ContentPolicy::class,
        Gw2Source::class => ContentPolicy::class,
        // A forge recipe is a month of somebody's play; the product table says
        // what a purchase includes; the changes are what a returning player
        // reads first. All three are claims the site makes.
        Gw2ForgeRecipe::class => ContentPolicy::class,
        Gw2Product::class => ContentPolicy::class,
        Gw2Change::class => ContentPolicy::class,
        HelpArticle::class => ContentPolicy::class,
        HelpCategory::class => ContentPolicy::class,
        Media::class => ContentPolicy::class,
        PageSeo::class => ContentPolicy::class,

        // Money, personal data, configuration, economy
        Achievement::class => AdminOnlyPolicy::class,
        Giveaway::class => AdminOnlyPolicy::class,
        Order::class => AdminOnlyPolicy::class,
        Product::class => AdminOnlyPolicy::class,
        Rank::class => AdminOnlyPolicy::class,
        SiteSetting::class => AdminOnlyPolicy::class,
        BrokenLink::class => AdminOnlyPolicy::class,
        UserGame::class => AdminOnlyPolicy::class,

        // `manage users` — Editor-in-Chief holds this by design.
        User::class => UserManagementPolicy::class,

        // Three resources that were added after the tiering above and never
        // joined it. Filament allows everything for an unmapped model, so
        // until now a Moderator — whose only granted power is moderating
        // comments — could open Roles and tick `manage users` onto their own
        // role. That is the whole ladder climbed from its bottom rung.
        Role::class => AdminOnlyPolicy::class,

        // Redirects rewrite routing for the entire site, but editors need them
        // the moment an article slug changes, so they sit with the rest of the
        // editorial SEO surface. PanelPolicy still keeps bulk delete to admins.
        Redirect::class => ContentPolicy::class,

        // The XP economy, which had no admin surface until now.
        Quest::class => AdminOnlyPolicy::class,

        /*
         * The Jobs Monitor's own model, added with the plugin on 18.08.2026 and
         * the last one left unmapped. Filament allows everything for a model it
         * has no policy for, and that list ships two bulk actions — so anybody
         * who can open the panel could clear the queue history, which is the
         * only record of what failed and why.
         */
        QueueMonitor::class => AdminOnlyPolicy::class,

        // The wording of the mail that confirms an address and resets a
        // password. Admin-only: a wrong word there reaches every new member.
        MailTemplate::class => AdminOnlyPolicy::class,
    ];

    /**
     * Register any authentication / authorization services.
     */
    public function boot(): void
    {
        //
    }
}
