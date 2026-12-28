<?php

use App\Http\Controllers\Api\V1\AboutController;
use App\Http\Controllers\Api\V1\AchievementController;
use App\Http\Controllers\Api\V1\ActivityController;
use App\Http\Controllers\Api\V1\AdController;
use App\Http\Controllers\Api\V1\AnalyticsIngestController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\AuthorController;
use App\Http\Controllers\Api\V1\BacklogAdvisorController;
use App\Http\Controllers\Api\V1\BattleNetAuthController;
use App\Http\Controllers\Api\V1\BountyController;
use App\Http\Controllers\Api\V1\CalendarController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\ChatController;
use App\Http\Controllers\Api\V1\CollectionGoalController;
use App\Http\Controllers\Api\V1\CommentController;
use App\Http\Controllers\Api\V1\ConnectedAccountController;
use App\Http\Controllers\Api\V1\ContactController;
use App\Http\Controllers\Api\V1\CustomizationController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DiscordAdminController;
use App\Http\Controllers\Api\V1\DiscordDailyController;
use App\Http\Controllers\Api\V1\DiscordGiftController;
use App\Http\Controllers\Api\V1\DiscordIntegrationController;
use App\Http\Controllers\Api\V1\DiscordLeaderboardController;
use App\Http\Controllers\Api\V1\DiscordLibraryController;
use App\Http\Controllers\Api\V1\DiscordMembershipController;
use App\Http\Controllers\Api\V1\DiscordSubscriptionController;
use App\Http\Controllers\Api\V1\DiscordXpController;
use App\Http\Controllers\Api\V1\FeedController;
use App\Http\Controllers\Api\V1\ForumController;
use App\Http\Controllers\Api\V1\ForumReadController;
use App\Http\Controllers\Api\V1\ForumUploadController;
use App\Http\Controllers\Api\V1\FriendActivityController;
use App\Http\Controllers\Api\V1\FriendController;
use App\Http\Controllers\Api\V1\GameCollectionController;
use App\Http\Controllers\Api\V1\GameController;
use App\Http\Controllers\Api\V1\GameHubController;
use App\Http\Controllers\Api\V1\GameListController;
use App\Http\Controllers\Api\V1\GameRatingController;
use App\Http\Controllers\Api\V1\GamerDnaController;
use App\Http\Controllers\Api\V1\Gw2Controller;
use App\Http\Controllers\Api\V1\Gw2PublicController;
use App\Http\Controllers\Api\V1\GiveawayController;
use App\Http\Controllers\Api\V1\GiveawayHubController;
use App\Http\Controllers\Api\V1\Gta6CharactersController;
use App\Http\Controllers\Api\V1\Gta6Controller;
use App\Http\Controllers\Api\V1\Gta6VehiclesController;
use App\Http\Controllers\Api\V1\Gta6WeaponsController;
use App\Http\Controllers\Api\V1\GoogleAuthController;
use App\Http\Controllers\Api\V1\GuideController;
use App\Http\Controllers\Api\V1\HelpController;
use App\Http\Controllers\Api\V1\HomeController;
use App\Http\Controllers\Api\V1\JournalController;
use App\Http\Controllers\Api\V1\LastDiscController;
use App\Http\Controllers\Api\V1\LeaderboardController;
use App\Http\Controllers\Api\V1\NavigationController;
use App\Http\Controllers\Api\V1\NewsController;
use App\Http\Controllers\Api\V1\MailTrackingController;
use App\Http\Controllers\Api\V1\NewsletterController;
use App\Http\Controllers\Api\V1\NewsroomController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\PasswordResetController;
use App\Http\Controllers\Api\V1\PayPalController;
use App\Http\Controllers\Api\V1\PayPalWebhookController;
use App\Http\Controllers\Api\V1\PollController;
use App\Http\Controllers\Api\V1\PostReactionController;
use App\Http\Controllers\Api\V1\PresenceController;
use App\Http\Controllers\Api\V1\QuestController;
use App\Http\Controllers\Api\V1\ReadingController;
use App\Http\Controllers\Api\V1\RecognitionController;
use App\Http\Controllers\Api\V1\RedirectController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\ReviewController;
use App\Http\Controllers\Api\V1\RewardController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\SeasonController;
use App\Http\Controllers\Api\V1\SeoController;
use App\Http\Controllers\Api\V1\SettingsController;
use App\Http\Controllers\Api\V1\ShopController;
use App\Http\Controllers\Api\V1\SocialAuthController;
use App\Http\Controllers\Api\V1\SteamAchievementController;
use App\Http\Controllers\Api\V1\StreakController;
use App\Http\Controllers\Api\V1\StudioController;
use App\Http\Controllers\Api\V1\SupportController;
use App\Http\Controllers\Api\V1\SystemController;
use App\Http\Controllers\Api\V1\TasteMatchController;
use App\Http\Controllers\Api\V1\TechController;
use App\Http\Controllers\Api\V1\TrackingController;
use App\Http\Controllers\Api\V1\TrophyCaseController;
use App\Http\Controllers\Api\V1\UserRatingController;
use App\Http\Controllers\Api\V1\UserWowCharactersController;
use App\Http\Controllers\Api\V1\VerificationController;
use App\Http\Controllers\Api\V1\WebhookController;
use App\Http\Controllers\Api\V1\WowAnalyzerController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {

    /*
     * The frontend's GA relay hands us a copy of every hit.
     *
     * Public in the routing sense and closed by a shared secret in the
     * controller, because the caller is our own Next process rather than a
     * signed-in person. The throttle is high on purpose: this is one call per
     * page view of the whole site, all of it arriving from one address.
     */
    Route::middleware('throttle:6000,1')
        ->post('/analytics/collect', [AnalyticsIngestController::class, 'collect']);

    // System Status (Public)
    Route::get('/system/status', [SystemController::class, 'status']);
    /*
     * The oldest app build this API will still serve.
     *
     * Public and unauthenticated on purpose: an app too old to sign in has to
     * be able to find out that it is too old. See SystemController.
     */
    Route::get('/system/app-version', [SystemController::class, 'appVersion']);
    Route::get('/system/health', [SystemController::class, 'health']);

    // Auth (Rate Limited - 60 per minute)
    Route::middleware('throttle:60,1')->group(function () {
        Route::post('/auth/register', [AuthController::class, 'register']);
        Route::post('/auth/login', [AuthController::class, 'login']);

        // Social Auth (Discord)
        // Forgotten passwords. The login page has linked to /forgot-password
        // since launch with nothing behind it, so a forgotten password meant a
        // lost account. Throttled hard: this endpoint sends mail.
        // The last word is the counter's own name. Without one, every numeric
        // throttle on the site shares a single counter per visitor, so five
        // failed sign-ins used up the "forgot password" allowance.
        Route::post('/auth/forgot-password', [PasswordResetController::class, 'sendLink'])
            ->middleware('throttle:5,10,forgot');
        Route::post('/auth/reset-password', [PasswordResetController::class, 'reset'])
            ->middleware('throttle:5,10,reset');

        Route::post('/email/resend-public', [VerificationController::class, 'resendPublic'])
            ->middleware('throttle:5,10,resend');
        Route::get('/auth/discord/redirect', [SocialAuthController::class, 'redirect']);
        // Says "this is me" before the browser leaves for Discord. Authenticated,
        // because that is the whole point: the callback has no other way to know
        // whether it is a stranger signing in or a member attaching an account.
        Route::post('/auth/discord/link-intent', [SocialAuthController::class, 'linkIntent'])
            ->middleware('auth:sanctum');
        Route::get('/auth/discord/callback', [SocialAuthController::class, 'callback']);

        // Sign in with Google.
        //
        // Same shape as Discord above, and the link-intent is authenticated
        // for the same reason: the callback cannot otherwise tell a stranger
        // signing in from a member attaching an account, and guessing from the
        // email address is what once gave a member with 1,895 XP a second,
        // empty account.
        Route::get('/auth/google/redirect', [GoogleAuthController::class, 'redirect']);
        Route::post('/auth/google/link-intent', [GoogleAuthController::class, 'linkIntent'])
            ->middleware('auth:sanctum');
        Route::get('/auth/google/callback', [GoogleAuthController::class, 'callback']);

        // Social Auth (Battle.net)
        Route::get('/auth/battlenet/redirect', [BattleNetAuthController::class, 'redirect']);
        Route::get('/auth/battlenet/callback', [BattleNetAuthController::class, 'callback']);

        // (The Discord relay used to sit here, unauthenticated — moved down to
        // the staff block, since it posts as TechPlay in the community channel.)
    });

    // Discord Bot Integration (Bot-token authenticated, higher rate limit)
    // 300/min allows for active Discord servers while preventing abuse
    // The bot-token check lives on the group, not in each controller. It was
    // copy-pasted per endpoint before, and the copies that were never written
    // left /discord/presence and /discord/user open to anyone.
    Route::middleware(['throttle:300,1', 'discord.bot'])->prefix('discord')->group(function () {
        // User & XP
        Route::get('/user/{discordId}', [DiscordIntegrationController::class, 'getUser']);
        // The ladder itself, so the bot builds its role map from the table
        // rather than from a list written down a second time.
        Route::get('/ranks', [DiscordIntegrationController::class, 'ranks']);
        // What the bot can say about a shelf. Each refuses a private profile,
        // because a library read out in a channel is still a library read.
        Route::get('/library/{discordId}', [DiscordLibraryController::class, 'library']);
        Route::get('/match/{discordId}/{otherDiscordId}', [DiscordLibraryController::class, 'match']);
        Route::get('/backlog/{discordId}', [DiscordLibraryController::class, 'backlog']);
        Route::post('/xp', [DiscordXpController::class, 'addXp']);
        // Presence from Discord Rich Presence (bot reports game activity)
        Route::post('/presence', [PresenceController::class, 'discordUpdate']);
        // Guild membership — the bot is the only thing that knows who is
        // actually in the server, as opposed to who linked an account once.
        Route::post('/membership', [DiscordMembershipController::class, 'update']);
        Route::post('/membership/sync', [DiscordMembershipController::class, 'sync']);
        Route::get('/leaderboard', [DiscordLeaderboardController::class, 'top']);
        Route::post('/daily', [DiscordDailyController::class, 'claim']);

        // Subscriptions (news/giveaway notifications)
        Route::get('/subscriptions', [DiscordSubscriptionController::class, 'index']);
        Route::post('/subscriptions', [DiscordSubscriptionController::class, 'subscribe']);
        Route::delete('/subscriptions', [DiscordSubscriptionController::class, 'unsubscribe']);

        // Gift XP
        Route::post('/gift', [DiscordGiftController::class, 'gift']);

        // Admin Operations
        Route::prefix('admin')->group(function () {
            Route::post('/xp/give', [DiscordAdminController::class, 'giveXp']);
            Route::post('/xp/remove', [DiscordAdminController::class, 'removeXp']);
            Route::post('/event', [DiscordAdminController::class, 'startEvent']);
        });
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/refresh', [AuthController::class, 'refresh']);
        Route::get('/auth/me', [AuthController::class, 'user']);
        Route::put('/user/profile', [AuthController::class, 'updateProfile']);
        Route::put('/user/password', [AuthController::class, 'changePassword']);
        // Throttle jer izvoz vise nije cetiri polja nego cijela kolekcija:
        // rijetka radnja, skupa da se sastavi, bez razloga da se ponavlja.
        Route::middleware('throttle:5,10')->get('/user/export-data', [AuthController::class, 'exportData']);
        // Was this guide any use. The handler has existed since guides
        // shipped and was never routed, so every guide printed "0 found
        // helpful" beside a counter nothing could reach.
        Route::middleware('throttle:30,1')->post('/guides/{slug}/vote', [GuideController::class, 'vote']);
        Route::get('/guides/{slug}/vote', [GuideController::class, 'myVote']);
        Route::get('/last-disc/export', [LastDiscController::class, 'export']);
        Route::delete('/user/account', [AuthController::class, 'deleteAccount']);
        Route::get('/user/notifications/counts', [NotificationController::class, 'counts']);
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::patch('/notifications/{id}/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        // User WoW Characters
        Route::get('/user/wow-characters', [UserWowCharactersController::class, 'index']);
        Route::post('/user/wow-characters/{id}/set-main', [UserWowCharactersController::class, 'setMain']);
        Route::delete('/user/wow-characters/{id}', [UserWowCharactersController::class, 'destroy']);

        /*
         * Guild Wars 2 Progression Advisor.
         *
         * Connecting is throttled harder than the rest: each attempt spends a
         * call on ArenaNet's shared budget to check the key, and somebody
         * pasting the wrong thing repeatedly should not cost the whole site
         * its rate limit. Reading the connection is free — it comes from our
         * own tables — so it sits on the ordinary allowance.
         */
        Route::middleware('throttle:10,1')->group(function () {
            Route::post('/gw2/connect', [Gw2Controller::class, 'connect']);
            Route::post('/gw2/sync', [Gw2Controller::class, 'sync']);
        });

        Route::get('/gw2/connection', [Gw2Controller::class, 'connection']);
        Route::get('/gw2/dashboard', [Gw2Controller::class, 'dashboard']);
        Route::get('/gw2/masteries', [Gw2Controller::class, 'masteries']);
        Route::get('/gw2/tonight', [Gw2Controller::class, 'tonight']);
        Route::get('/gw2/content', [Gw2Controller::class, 'content']);

        /*
         * What the player tells us, as against what ArenaNet does. Pins persist
         * a goal, the character overrides our guess, and a confirmation answers
         * something the API cannot see.
         */
        Route::post('/gw2/pins', [Gw2Controller::class, 'pin']);
        Route::delete('/gw2/pins/{goal}', [Gw2Controller::class, 'unpin']);
        Route::put('/gw2/character', [Gw2Controller::class, 'chooseCharacter']);
        Route::post('/gw2/confirm', [Gw2Controller::class, 'confirm']);
        Route::get('/gw2/story', [Gw2Controller::class, 'story']);
        Route::get('/gw2/personalise/{key}', [Gw2Controller::class, 'personalise']);
        Route::get('/gw2/plan', [Gw2Controller::class, 'plan']);
        Route::get('/gw2/ascended', [Gw2Controller::class, 'ascended']);
        Route::get('/gw2/achievements', [Gw2Controller::class, 'achievements']);
        Route::get('/gw2/fractals', [Gw2Controller::class, 'fractals']);
        Route::get('/gw2/items', [Gw2Controller::class, 'items']);
        Route::delete('/gw2/connection', [Gw2Controller::class, 'disconnect']);
        Route::get('/gw2/insights', [Gw2Controller::class, 'insights']);
        // What the account owns, holds, still lacks and has waiting at the
        // trading post — one page, four panels, all from the last read.
        Route::get('/gw2/account', [Gw2Controller::class, 'accountOverview']);
        Route::get('/gw2/whats-new', [Gw2Controller::class, 'whatsNew']);
        Route::put('/gw2/returned', [Gw2Controller::class, 'returned']);
        Route::get('/gw2/legendary', [Gw2Controller::class, 'legendary']);

        // Forum activity (own profile)
        Route::get('/user/watched-threads', [ForumController::class, 'myWatchedThreads']);
        Route::get('/user/bookmarked-threads', [ForumController::class, 'myBookmarkedThreads']);

        // Friends
        Route::get('/friends', [FriendController::class, 'index']);
        Route::post('/friends/request', [FriendController::class, 'sendRequest']);
        Route::post('/friends/block/{id}', [FriendController::class, 'block']);
        Route::delete('/friends/block/{id}', [FriendController::class, 'unblock']);
        Route::post('/friends/accept/{id}', [FriendController::class, 'acceptRequest']);
        Route::post('/friends/decline/{id}', [FriendController::class, 'declineRequest']);

        // Messages
        // Social Hub — one chat system for direct and group conversations
        Route::get('/social', [ChatController::class, 'hub']);
        Route::get('/conversations', [ChatController::class, 'index']);
        Route::post('/conversations', [ChatController::class, 'store']);
        Route::get('/conversations/{conversation}/messages', [ChatController::class, 'messages']);
        Route::post('/conversations/{conversation}/messages', [ChatController::class, 'send']);
        Route::post('/conversations/{conversation}/read', [ChatController::class, 'markRead']);
        Route::delete('/conversations/{conversation}/messages/{message}', [ChatController::class, 'destroyMessage']);
        Route::post('/conversations/{conversation}/participants', [ChatController::class, 'addParticipants']);
        Route::delete('/conversations/{conversation}/leave', [ChatController::class, 'leave']);
        Route::post('/messages/{message}/react', [ChatController::class, 'react']);

        // The legacy mail system is gone: conversations replaced it, no screen
        // reads it, and its index() matched on sender_id — which also matched
        // conversation rows, leaking Social Hub messages back
        // through a shape nobody maintains.
        //   Route::get('/messages', ...)  — removed 08.08.2026

        // Email Verification
        Route::post('/email/resend', [VerificationController::class, 'resend']);
        Route::get('/email/status', [VerificationController::class, 'status']);

        // Shop & PayPal
        Route::post('/shop/orders', [PayPalController::class, 'createOrder']);
        Route::post('/shop/orders/capture', [PayPalController::class, 'captureOrder']);
        Route::post('/shop/orders/cod', [ShopController::class, 'storeOrder']);

        // Subscriptions

        // Forum (Authenticated)
        Route::middleware(['throttle:10,1', 'ban.check'])->post('/forum/threads', [ForumController::class, 'createThread']);
        Route::middleware(['throttle:20,1', 'ban.check'])->post('/forum/threads/{slug}/posts', [ForumController::class, 'createPost']);
        Route::middleware(['throttle:20,1', 'ban.check'])->post('/forum/threads/{slug}/upvote', [ForumController::class, 'upvote']);
        Route::post('/forum/threads/{slug}/pin', [ForumController::class, 'pinThread']);
        Route::middleware(['throttle:5,1', 'ban.check'])->post('/forum/threads/{slug}/self-pin', [ForumController::class, 'selfPinThread']);
        Route::post('/forum/threads/{slug}/lock', [ForumController::class, 'lockThread']);
        Route::middleware(['throttle:20,1', 'ban.check'])->put('/forum/threads/{slug}', [ForumController::class, 'updateThread']);
        Route::delete('/forum/threads/{slug}', [ForumController::class, 'deleteThread']);
        Route::post('/forum/threads/{slug}/restore', [ForumController::class, 'restoreThread']);
        Route::post('/forum/threads/{slug}/merge', [ForumController::class, 'mergeThread']);
        Route::middleware(['throttle:20,1', 'ban.check'])->put('/forum/threads/{slug}/posts/{postId}', [ForumController::class, 'updatePost']);
        Route::middleware(['throttle:20,1', 'ban.check'])->delete('/forum/threads/{slug}/posts/{postId}', [ForumController::class, 'deletePost']);
        Route::middleware('throttle:20,1')->post('/forum/threads/{slug}/posts/{postId}/solution', [ForumController::class, 'markSolution']);
        Route::middleware('throttle:20,1')->post('/forum/threads/{slug}/watch', [ForumController::class, 'watchThread']);
        Route::middleware('throttle:20,1')->post('/forum/threads/{slug}/bookmark', [ForumController::class, 'bookmarkThread']);

        // Read state. Kept out of the board payloads because those are cached
        // and shared between readers.
        Route::get('/forum/reads', [ForumReadController::class, 'index']);
        Route::middleware('throttle:60,1')->post('/forum/threads/{slug}/read', [ForumReadController::class, 'markThread']);
        Route::middleware('throttle:10,1')->post('/forum/reads/all', [ForumReadController::class, 'markAll']);

        // Screenshots. Ten a minute is generous for writing one post and mean
        // for a script filling the disk.
        Route::middleware('throttle:10,1')->post('/forum/uploads', [ForumUploadController::class, 'store']);

        // Reacting to one reply rather than to the whole thread.
        Route::middleware('throttle:40,1')
            ->post('/forum/threads/{slug}/posts/{postId}/reactions', [PostReactionController::class, 'toggle']);

        // One poll per thread, added by its author or by staff.
        Route::middleware('throttle:5,1')->post('/forum/threads/{slug}/poll', [PollController::class, 'store']);
        Route::middleware('throttle:20,1')->post('/forum/threads/{slug}/poll/vote', [PollController::class, 'vote']);

        // Game Ratings (Auth)
        Route::get('/games/{slug}/ratings/my', [GameRatingController::class, 'my']);
        Route::middleware('throttle:30,1')->post('/games/{slug}/ratings', [GameRatingController::class, 'upsert']);
        Route::middleware('throttle:30,1')->delete('/games/{slug}/ratings', [GameRatingController::class, 'destroy']);

        // Game Collection (Auth) — the current user's library
        Route::get('/collection/games/{slug}', [GameCollectionController::class, 'show']);
        Route::middleware('throttle:60,1')->put('/collection/games/{slug}', [GameCollectionController::class, 'upsert']);
        Route::middleware('throttle:60,1')->delete('/collection/games/{slug}', [GameCollectionController::class, 'destroy']);
        Route::middleware('throttle:60,1')->post('/collection/games/{slug}/showcase', [GameCollectionController::class, 'toggleShowcase']);
        Route::middleware('throttle:5,1')->post('/collection/import', [GameCollectionController::class, 'import']);

        // Presence (Auth) — set / clear what you're currently playing
        Route::post('/presence', [PresenceController::class, 'store']);
        Route::delete('/presence', [PresenceController::class, 'destroy']);

        // Library index — slug→status map for badge rendering
        Route::get('/collection/index', [GameCollectionController::class, 'libraryIndex']);

        // Slugs the member set a launch-day reminder on
        Route::get('/collection/reminders', [GameCollectionController::class, 'reminders']);

        // Upcoming releases from user's wishlist/backlog
        Route::get('/collection/upcoming', [GameCollectionController::class, 'upcoming']);
        Route::post('/calendar/{slug}/reminder', [CalendarController::class, 'toggleReminder']);

        // Collection goals (targets are yours to set; progress is read live)
        Route::put('/me/collection-goals', [CollectionGoalController::class, 'update']);

        // Trophy case — the five achievements the owner chooses to show
        Route::get('/me/trophy-case/available', [TrophyCaseController::class, 'available']);
        Route::put('/me/trophy-case', [TrophyCaseController::class, 'update']);

        // Personalized feed
        Route::get('/feed/personalized', [FeedController::class, 'personalized']);

        // Logged-in homepage dashboard (aggregated read-only payload)
        Route::get('/me/dashboard', [DashboardController::class, 'index']);
        Route::get('/me/recommendations', [DashboardController::class, 'recommendations']);
        Route::get('/me/upcoming', [DashboardController::class, 'upcoming']);

        // Reading list, progress and search history
        Route::get('/me/reading', [ReadingController::class, 'index']);
        Route::get('/articles/{slug}/bookmark', [ReadingController::class, 'showBookmark']);
        Route::post('/articles/{slug}/bookmark', [ReadingController::class, 'toggleBookmark'])->middleware('throttle:60,1');
        Route::put('/articles/{slug}/progress', [ReadingController::class, 'updateProgress'])->middleware('throttle:120,1,progress');

        // AI Backlog Advisor
        Route::get('/backlog/recommendations', [BacklogAdvisorController::class, 'recommendations']);

        // Daily streak
        Route::get('/user/streak', [StreakController::class, 'show']);
        Route::post('/user/streak/claim', [StreakController::class, 'claim']);

        // Quests
        Route::get('/user/quests', [QuestController::class, 'index']);

        // Recognitions (Auth)
        Route::post('/users/{username}/recognitions', [RecognitionController::class, 'store']);
        Route::delete('/users/{username}/recognitions/{type}', [RecognitionController::class, 'destroy']);

        // Friend activity feed
        Route::get('/friends/activity', [FriendActivityController::class, 'index']);

        // Connected Accounts (Auth) — platform linking and library sync
        Route::prefix('connected-accounts')->group(function () {
            Route::get('/', [ConnectedAccountController::class, 'index']);
            Route::get('/steam/connect', [ConnectedAccountController::class, 'steamConnectUrl']);
            Route::middleware('throttle:10,1')->post('/xbox/connect', [ConnectedAccountController::class, 'xboxConnect']);
            // Proving the gamertag is actually yours — a code in the Xbox bio,
            // read back by us. Linking alone never proved anything.
            Route::middleware('throttle:10,1')->post('/xbox/verify', [ConnectedAccountController::class, 'xboxVerifyStart']);
            Route::middleware('throttle:20,1')->post('/xbox/verify/confirm', [ConnectedAccountController::class, 'xboxVerifyConfirm']);
            // Sony offers no consent screen, so the reader pastes their own npsso.
            Route::middleware('throttle:6,1')->post('/playstation/connect', [ConnectedAccountController::class, 'playstationConnect']);
            // GOG has no consent screen either — the reader pastes the `code`
            // out of the address bar after signing in on GOG's own page.
            Route::middleware('throttle:6,1')->post('/gog/connect', [ConnectedAccountController::class, 'gogConnect']);
            // Epic offers no entitlements scope, so the reader pastes the code
            // Epic hands them while signed in.
            Route::middleware('throttle:6,1')->post('/epic/connect', [ConnectedAccountController::class, 'epicConnect']);
            Route::post('/{id}/sync', [ConnectedAccountController::class, 'sync']);
            Route::patch('/{id}/visibility', [ConnectedAccountController::class, 'visibility']);
            Route::delete('/{id}', [ConnectedAccountController::class, 'destroy']);
        });

        // Bounty + Rewards (Auth)
        // Sessions the site noticed from Steam playtime, waiting to be confirmed
        Route::get('/journal/suggestions', [JournalController::class, 'suggestions']);
        Route::post('/journal/suggestions/{suggestion}', [JournalController::class, 'acceptSuggestion']);
        Route::delete('/journal/suggestions/{suggestion}', [JournalController::class, 'dismissSuggestion']);
        Route::post('/journal/sessions', [JournalController::class, 'store']);
        Route::put('/journal/sessions/{session}', [JournalController::class, 'update']);
        Route::delete('/journal/sessions/{session}', [JournalController::class, 'destroy']);
        Route::post('/journal/sessions/{session}/moments', [JournalController::class, 'addMoment']);
        Route::delete('/journal/moments/{moment}', [JournalController::class, 'deleteMoment']);
        Route::get('/bounty', [BountyController::class, 'index']);
        Route::get('/rewards/catalog', [RewardController::class, 'catalog']);
        Route::get('/rewards/redemptions', [RewardController::class, 'redemptions']);
        Route::post('/rewards/{slug}/redeem', [RewardController::class, 'redeem']);

        // Loyalty & Customization (Auth)
        Route::get('/customizations', [CustomizationController::class, 'index']);
        Route::post('/customizations/{id}/acquire', [CustomizationController::class, 'acquire']);
        Route::post('/customizations/{id}/equip', [CustomizationController::class, 'equip']);
        Route::post('/customizations/{id}/unequip', [CustomizationController::class, 'unequip']);

        // Custom Game Lists (Auth)
        Route::get('/game-lists/mine', [GameListController::class, 'mine']);
        Route::middleware('throttle:60,1')->group(function () {
            Route::post('/game-lists', [GameListController::class, 'store']);
            Route::put('/game-lists/{id}', [GameListController::class, 'update']);
            Route::delete('/game-lists/{id}', [GameListController::class, 'destroy']);
            Route::post('/game-lists/{id}/cover', [GameListController::class, 'uploadCover']);
            Route::post('/game-lists/{id}/items', [GameListController::class, 'addItem']);
            Route::put('/game-lists/{id}/items', [GameListController::class, 'syncItems']);
            Route::post('/game-lists/{id}/items/bulk', [GameListController::class, 'addItems']);
            Route::delete('/game-lists/{id}/items/{itemId}', [GameListController::class, 'removeItem']);
            Route::put('/game-lists/{id}/reorder', [GameListController::class, 'reorder']);
            Route::put('/game-lists/{id}/items/{itemId}', [GameListController::class, 'updateItem']);
            Route::post('/game-lists/{id}/like', [GameListController::class, 'toggleLike']);
            Route::post('/game-lists/{id}/comments', [GameListController::class, 'addComment']);
            Route::delete('/game-lists/{id}/comments/{commentId}', [GameListController::class, 'deleteComment']);
        });

        // Support Plans
        // (create-plan removed: it pointed at a SupportController method that
        // was never written, so every call 500'd. No frontend caller existed.)
        Route::post('/support/pledge', [SupportController::class, 'pledge']);
        Route::get('/support/mine', [SupportController::class, 'mySupport']);
    });

    // Public Routes (High Rate Limit - 3000 per minute for production traffic)
    Route::middleware('throttle:3000,1')->group(function () {
        // Email Verification (Public - from email link)
        Route::get('/email/verify/{id}/{hash}', [VerificationController::class, 'verify'])
            ->middleware('signed')
            ->name('verification.verify');

        // Steam OpenID callback — public; user identity verified via short-lived token in URL
        Route::get('/connected-accounts/steam/callback', [ConnectedAccountController::class, 'steamCallback']);

        // Newsletter (Rate limited to prevent email bombing)
        // 5 subscribes per 10 minutes per IP
        Route::middleware('throttle:5,10,subscribe')->group(function () {
            Route::post('/newsletter/subscribe', [NewsletterController::class, 'subscribe']);
        });

        // Newsletter verification - separate limit (stricter)
        Route::middleware('throttle:5,60,confirm')->group(function () {
            Route::post('/newsletter/verify', [NewsletterController::class, 'verify']);
        });

        /*
         * Getting off the list. Both verbs, and deliberately looser limits than
         * anything else here.
         *
         * POST is what Gmail calls by itself when the reader presses the
         * unsubscribe button in the message header (RFC 8058); GET is the link
         * in the body. Throttling this the way subscribing is throttled would
         * mean somebody who cannot get off the list because they tried twice —
         * which is the failure this route exists to prevent. The token is a
         * 64-character secret, so the route is not guessable in the first place.
         */
        Route::middleware('throttle:30,1')->group(function () {
            Route::get('/newsletter/unsubscribe/{token}', [NewsletterController::class, 'unsubscribe']);
            Route::post('/newsletter/unsubscribe/{token}', [NewsletterController::class, 'unsubscribe']);
        });

        /*
         * What a campaign email talks back through.
         *
         * Open on purpose and named, because signed URLs need names. Neither
         * route trusts its caller: the pixel writes nothing an unknown token
         * could reach, and the click route refuses to redirect anywhere its
         * signature does not cover — without that check it is an open redirect
         * carrying our domain's reputation, which is the exact shape of a
         * phishing link.
         *
         * Throttled loosely. A mail client that prefetches every link in a
         * message would trip a tight limit and cost us the click, and there is
         * nothing here worth protecting from volume.
         */
        Route::middleware('throttle:120,1')->group(function () {
            Route::get('/mail/o/{token}', [MailTrackingController::class, 'open'])->name('mail.open');
            Route::get('/mail/c/{token}', [MailTrackingController::class, 'click'])->name('mail.click');
        });

        // The Last Disc — open letter and poll. Reads are open; writing is
        // throttled hard, because a petition's whole value is that its number
        // is real.
        Route::get('/last-disc', [LastDiscController::class, 'index']);
        Route::middleware('throttle:5,10')->post('/last-disc/sign', [LastDiscController::class, 'sign']);
        Route::middleware('throttle:10,10')->post('/last-disc/vote', [LastDiscController::class, 'vote']);

        // Contact Form (Rate limited - 3 per 10 minutes to prevent spam)
        // Counted by its own name: on the shared counter the group above and
        // every other read from this address had used the three up already.
        Route::middleware('throttle:3,10,contact')->group(function () {
            Route::post('/contact', [ContactController::class, 'store']);
        });

        // Navigation
        Route::get('/navigation/tree', [NavigationController::class, 'index']);

        // Home
        Route::get('/home', [HomeController::class, 'index']);

        // Media Kit

        // Search
        Route::get('/search/articles', [SearchController::class, 'articles']);
        Route::get('/search/games', [SearchController::class, 'games']);
        Route::get('/search/users', [SearchController::class, 'users']);
        Route::get('/search/help', [SearchController::class, 'help']);

        // Help centre (help.techplay.gg)
        //
        // Anonymous throughout, deliberately: the two questions this section
        // was built for are asked by people who cannot sign in.
        Route::get('/help', [HelpController::class, 'index']);
        Route::get('/help/search', [HelpController::class, 'search']);
        Route::get('/help/topics/{slug}', [HelpController::class, 'topic']);
        Route::get('/help/answers/{slug}', [HelpController::class, 'answer']);
        // Ten a minute is far above reading a page and pressing a button, and
        // far below what it takes to move a counter that nothing else guards.
        // Its own counter: unnamed ones are one counter per reader across the API.
        Route::middleware('throttle:10,1,help-vote')
            ->post('/help/answers/{slug}/helpful', [HelpController::class, 'helpful']);

        // Latest across the editorial sections, for the dashboard strip
        Route::get('/feed/latest', [FeedController::class, 'latest']);
        Route::get('/feed/recommended-news', [FeedController::class, 'recommendedNews']);

        // News
        // One endpoint for news, reviews and tech — they are the same model
        // told apart by their category's type.
        Route::get('/newsroom/{section}', [NewsroomController::class, 'index']);
        Route::get('/news', [NewsController::class, 'index']);
        Route::get('/news/{slug}', [NewsController::class, 'show']);

        // Reviews
        Route::get('/reviews', [ReviewController::class, 'index']);
        Route::get('/reviews/{slug}', [ReviewController::class, 'show']);

        // Categories (General)
        Route::get('/categories/{slug}', [CategoryController::class, 'show']);

        // Forum
        Route::get('/forum/stats', [ForumController::class, 'stats']);
        Route::get('/forum/categories', [ForumController::class, 'categories']);
        Route::get('/forum/active', [ForumController::class, 'activeThreads']);
        Route::get('/forum/unanswered', [ForumController::class, 'unansweredThreads']);
        Route::get('/forum/categories/{slug}', [ForumController::class, 'showCategory']);
        Route::get('/forum/threads/{slug}', [ForumController::class, 'showThread']);
        Route::get('/forum/search', [ForumController::class, 'search'])->middleware('throttle:30,1');

        // Videos

        // Guides
        Route::get('/guides', [GuideController::class, 'index']);
        Route::get('/guides/{slug}', [GuideController::class, 'show']);

        // Tech / Hardware
        Route::get('/tech', [TechController::class, 'index']);
        Route::get('/tech/{slug}', [TechController::class, 'show']);

        // Global Leaderboards (cached 5 min, public)
        Route::get('/leaderboard', [LeaderboardController::class, 'index']);

        // Presence (Public) — profile page reads who's playing what
        Route::get('/presence/{username}', [PresenceController::class, 'show']);

        // WoW Character Analyzer (Rate limited to 60 req/min to protect OpenAI costs)
        Route::middleware('throttle:60,1')->prefix('wow')->group(function () {
            Route::post('/analyze', [WowAnalyzerController::class, 'analyze']);
            Route::get('/leaderboard', [WowAnalyzerController::class, 'leaderboard']);
            Route::get('/recent', [WowAnalyzerController::class, 'recent']);
            Route::get('/analysis/{id}', [WowAnalyzerController::class, 'show']);
            Route::post('/analysis/{id}/share', [WowAnalyzerController::class, 'share']);
            Route::get('/realms/{region}', [WowAnalyzerController::class, 'getRealms']);
        });

        // Shop
        Route::get('/shop/products', [ShopController::class, 'index']);
        Route::get('/shop/products/{slug}', [ShopController::class, 'show']);

        // Support (Public view)
        Route::get('/support/tiers', [SupportController::class, 'index']);

        // Site Settings (Public)
        Route::get('/settings', [SettingsController::class, 'index']);

        // Page SEO (Public)
        Route::get('/page-seo', [SettingsController::class, 'pageSeo']);
        Route::get('/page-seo/{path}', [SettingsController::class, 'pageSeoByPath'])->where('path', '.*');

        // Rewards store catalog (Public)
        Route::get('/rewards', [RewardController::class, 'index']);

        // Custom Game Lists (Public read)
        Route::get('/game-lists/discover', [GameListController::class, 'discover']);
        Route::get('/game-lists/tags', [GameListController::class, 'tags']);
        Route::get('/game-lists/{id}', [GameListController::class, 'show'])->whereNumber('id');
        Route::get('/game-lists/{id}/comments', [GameListController::class, 'comments'])->whereNumber('id');

        // Seasons — public
        Route::get('/seasons', [SeasonController::class, 'index']);
        Route::get('/seasons/active', [SeasonController::class, 'active']);

        // Profile comparison — how much two libraries overlap. Signed-in
        // only: a comparison needs two shelves and an anonymous reader has
        // not brought one.
        Route::get('/users/{username}/taste-match', [TasteMatchController::class, 'show']);

        // Public Profile
        Route::get('/users/{username}/collection', [GameCollectionController::class, 'index']);
        Route::get('/users/{username}/collection-goals', [CollectionGoalController::class, 'index']);
        Route::get('/users/{username}/achievements', [AchievementController::class, 'index']);
        Route::get('/users/{username}/gamer-dna', [GamerDnaController::class, 'show']);
        Route::get('/users/{username}/journal', [JournalController::class, 'index']);
        Route::get('/users/{username}/lists', [GameListController::class, 'index']);
        Route::get('/users/{username}/lists/{slug}', [GameListController::class, 'showBySlug']);
        Route::get('/users/{username}/activity', [ActivityController::class, 'index']);
        Route::get('/users/{username}/recognitions', [RecognitionController::class, 'index']);
        // A member's scores and reviews, and one of them by its address
        Route::get('/users/{username}/ratings', [UserRatingController::class, 'index']);
        Route::get('/users/{username}/ratings/{slug}', [UserRatingController::class, 'show']);
        Route::get('/users/{username}/steam-achievements', [SteamAchievementController::class, 'index']);
        Route::get('/users/{username}/trophy-case', [TrophyCaseController::class, 'show']);
        Route::get('/users/{username}', [AuthController::class, 'show']);

        // Redirects
        Route::get('/redirects', [RedirectController::class, 'index']);

        // Staff / About Us
        Route::get('/staff', [AboutController::class, 'index']);

        // Author pages (public, editorial staff only)
        Route::get('/authors/{slug}', [AuthorController::class, 'show']);
        Route::get('/authors/{slug}/articles', [AuthorController::class, 'articles']);

        // GTA 6 Interactive Map (public)
        Route::prefix('gta6')->group(function () {
            Route::get('/locations', [Gta6Controller::class, 'locations']);
            Route::get('/categories', [Gta6Controller::class, 'categories']);

            // GTA 6 content databases (public, admin-curated)
            Route::get('/characters', [Gta6CharactersController::class, 'index']);
            Route::get('/characters/{slug}', [Gta6CharactersController::class, 'show']);

            Route::get('/vehicles', [Gta6VehiclesController::class, 'index']);
            Route::get('/vehicles/classes', [Gta6VehiclesController::class, 'classes']);
            Route::get('/vehicles/{slug}', [Gta6VehiclesController::class, 'show']);

            Route::get('/weapons', [Gta6WeaponsController::class, 'index']);
            Route::get('/weapons/types', [Gta6WeaponsController::class, 'types']);
            Route::get('/weapons/{slug}', [Gta6WeaponsController::class, 'show']);
        });

        // Ads
        Route::get('/ads/{position}', [AdController::class, 'show']);
        Route::post('/ads/{id}/click', [AdController::class, 'click']);

        // Comments
        Route::get('/comments/{type}/{id}', [CommentController::class, 'index']);

        // Tracking
        Route::get('/articles/{slug}/views', [TrackingController::class, 'getViews']);

        // Funnel analytics (auth-only, whitelisted events, aggregate counters)
        Route::post('/track/event', [TrackingController::class, 'recordEvent'])
            ->middleware(['auth:sanctum', 'throttle:30,1']);
    });

    // Games — the named 'api' limiter: 60/min per visitor against scraping,
    // but our own SSR process (X-Internal-Token) is exempt. A fixed
    // throttle:60,1 here made every server render on the site share one
    // visitor's budget, which is where the intermittent 404s came from.
    Route::middleware('throttle:api')->group(function () {
        Route::get('/calendar', [CalendarController::class, 'index']);
        // Before the slug route, so a date is never mistaken for a game.
        Route::get('/calendar/day/{date}', [CalendarController::class, 'day']);
        Route::get('/calendar/{slug}', [CalendarController::class, 'show']);
        /*
         * Guild Wars 2 reference, for everyone.
         *
         * Game data that is the same for every player: what a recipe takes,
         * what a mastery tier costs. No key, no account, nothing personal —
         * and the reason somebody arrives at the tool in the first place.
         * Connecting personalises these pages rather than unlocking them.
         */
        // The goal picker is public: it is half the product's promise and
        // should be readable before anybody connects a key.
        Route::get('/gw2/goals', [Gw2Controller::class, 'goals']);
        Route::get('/gw2/public/guides', [Gw2PublicController::class, 'guides']);
        Route::get('/gw2/public/guides/{family}/{slug}', [Gw2PublicController::class, 'guide']);
        Route::get('/gw2/public/masteries', [Gw2PublicController::class, 'masteries']);
        Route::get('/gw2/public/craftable', [Gw2PublicController::class, 'craftable']);
        Route::get('/gw2/public/recipe/{item}', [Gw2PublicController::class, 'recipe'])
            ->whereNumber('item');
        Route::get('/gw2/public/insights', [Gw2PublicController::class, 'insights']);
        Route::get('/gw2/public/insights/{map}', [Gw2PublicController::class, 'insightMap'])
            ->whereNumber('map');
        // Where the game changed, dated and sourced — public, because a returning
        // player reads it before connecting anything.
        Route::get('/gw2/public/changes', [Gw2PublicController::class, 'changes']);

        Route::get('/games/hub', [GameHubController::class, 'index']);
        Route::get('/games/calendar', [GameController::class, 'calendar']);
        Route::get('/games/hidden-gems', [GameController::class, 'hiddenGems']);
        Route::get('/games/on-this-day', [GameController::class, 'onThisDay']);
        Route::get('/games/random', [GameController::class, 'random']);
        Route::get('/games/hub/{type}/{value}', [GameRatingController::class, 'hub']);
        Route::get('/games', [GameController::class, 'index']);
        // One call for a whole game page. Five separate ones per render put the
        // catalogue over the API's per-IP rate limit at twelve views a minute.
        Route::get('/games/{slug}/bundle', [GameController::class, 'bundle']);
        Route::get('/games/{slug}/articles', [GameController::class, 'articles']);
        Route::get('/games/{slug}/screenshots', [GameController::class, 'screenshots']);
        Route::get('/games/{slug}/videos', [GameController::class, 'videos']);
        // Before /games/{slug}, or 'series' is read as a game slug.
        Route::get('/games/series/{slug}', [GameController::class, 'seriesShow']);
        Route::get('/games/{slug}/series', [GameController::class, 'series']);
        Route::get('/games/{slug}/suggested', [GameController::class, 'suggested']);
        Route::get('/games/{slug}/ratings', [GameRatingController::class, 'index']);
        // The newest reader reviews from every game
        Route::get('/ratings/recent', [GameRatingController::class, 'recent']);
        Route::get('/games/{slug}/threads', [ForumController::class, 'gameThreads']);
        Route::get('/games/{slug}', [GameController::class, 'show']);

        // Studios. Listed before the catch-all slug for the same reason the
        // game routes above are ordered as they are.
        Route::get('/studios', [StudioController::class, 'index']);
        Route::get('/studios/{slug}', [StudioController::class, 'show']);
    });

    // Rate-limited authenticated actions
    Route::middleware(['auth:sanctum', 'throttle:30,1'])->post('/comments', [CommentController::class, 'store']);
    Route::middleware(['auth:sanctum', 'throttle:30,1'])->post('/comments/{id}/vote', [CommentController::class, 'vote']);
    Route::middleware(['auth:sanctum', 'throttle:5,1,reports'])->post('/reports', [ReportController::class, 'store']);

    // Journal screenshots — same signed-URL treatment as DM attachments.
    Route::get('/journal/moments/{moment}/image', [JournalController::class, 'momentImage'])
        ->middleware('signed')
        ->name('journal.moment.image');

    // DM attachments — signed rather than auth'd, because an <img> tag cannot
    // send a bearer token. The signature expires; the file is off the public disk.
    Route::get('/chat/attachments/{message}', [ChatController::class, 'attachment'])
        ->middleware('signed')
        ->name('chat.attachment');

    // Manual Discord announcement relay (staff check inside the controller)
    Route::middleware(['auth:sanctum', 'throttle:10,1'])
        ->post('/webhooks/discord/notify', [WebhookController::class, 'notify']);

    // SEO Tools (Admin only)
    Route::middleware(['auth:sanctum'])->prefix('seo')->group(function () {
        Route::post('/suggest-links', [SeoController::class, 'suggestLinks']);
        Route::get('/orphan-pages', [SeoController::class, 'getOrphanPages']);
        Route::get('/articles/{article}/inbound-links', [SeoController::class, 'getInboundLinks']);
        Route::get('/articles/{article}/schemas', [SeoController::class, 'getSchemas']);
    });

    // ═══════════════════════════════════════════════════════════════════════
    // GIVEAWAYS
    // ═══════════════════════════════════════════════════════════════════════

    // Public routes
    Route::get('/giveaways/hub', [GiveawayHubController::class, 'index']);
    Route::get('/giveaways', [GiveawayController::class, 'index']);
    Route::get('/giveaways/{slug}', [GiveawayController::class, 'show']);
    Route::get('/giveaways/{slug}/leaderboard', [GiveawayController::class, 'leaderboard']);

    // Authenticated routes (rate-limited to prevent abuse)
    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
        // Entry actions - stricter limits, on their own counter: without the name
        // a member's likes and ratings used these ten up before they entered
        Route::middleware('throttle:10,1,giveaway')->group(function () {
            Route::post('/giveaways/{slug}/enter', [GiveawayController::class, 'enter']);
            Route::post('/giveaways/{slug}/tasks/{taskId}/complete', [GiveawayController::class, 'completeTask']);
            Route::post('/giveaways/{slug}/daily-bonus', [GiveawayController::class, 'claimDailyBonus']);
        });

        // Read actions - more relaxed
        Route::get('/giveaways/{slug}/my-entry', [GiveawayController::class, 'myEntry']);
    });

    // ═══════════════════════════════════════════════════════════════════════
    // WEBHOOKS (No Auth Required - External Services)
    // ═══════════════════════════════════════════════════════════════════════

    // PayPal Webhooks (Signature Verified Internally)
    Route::post('/webhooks/paypal', [PayPalWebhookController::class, 'handleWebhook']);

});
