<?php

namespace App\Providers\Filament;

use Croustibat\FilamentJobsMonitor\FilamentJobsMonitorPlugin;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Actions\View\ActionsIconAlias;
use Filament\Actions\ViewAction;
use Filament\Enums\ThemeMode;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Navigation\NavigationGroup;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Resources\Pages\CreateRecord;
use Filament\Resources\Pages\EditRecord;
use Filament\Support\Colors\Color;
use Filament\Support\Enums\Size;
use Filament\Support\Enums\Width;
use Filament\Support\Facades\FilamentIcon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Table;
use Filament\Tables\View\TablesIconAlias;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\HtmlString;
use Illuminate\View\Middleware\ShareErrorsFromSession;
use Leandrocfe\FilamentApexCharts\FilamentApexChartsPlugin;

class AdminPanelProvider extends PanelProvider
{
    /** What a row can do that an icon says by itself. */
    private const ICON_ACTIONS = ['view', 'edit', 'delete', 'onSite', 'copy_url', 'copyLink'];

    /**
     * The conventions every list in the panel keeps, set once.
     *
     * These were measured across all 37 resources before being written: not one
     * of them persisted a filter, chose a page size, or said anything useful
     * when its table was empty. Thirty-seven copies of the same four lines is
     * thirty-seven chances to forget one, and a convention that holds on
     * thirty-five screens is not a convention — it is a thing you have to
     * remember to check.
     *
     * `configureUsing` runs when the table is constructed, before the resource's
     * own `table()` method, so anything a resource sets for itself still wins.
     * A new resource gets all of this without being told.
     */
    public function boot(): void
    {
        // Save stays on screen. Under the last field it meant scrolling past a
        // whole article to keep a changed comma.
        EditRecord::stickyFormActions();
        CreateRecord::stickyFormActions();

        // Twenty-five red "Edit" down the side of a list said nothing was more
        // important than any other. Red is for what deletes.
        EditAction::configureUsing(fn (EditAction $action) => $action->color('gray'));
        ViewAction::configureUsing(fn (ViewAction $action) => $action->color('gray'));

        // One drawing style. Filament mixes filled and outlined ones.
        FilamentIcon::register([
            ActionsIconAlias::VIEW_ACTION => 'heroicon-o-eye',
            ActionsIconAlias::EDIT_ACTION => 'heroicon-o-pencil-square',
            ActionsIconAlias::DELETE_ACTION => 'heroicon-o-trash',
            TablesIconAlias::ACTIONS_COLUMN_MANAGER => 'heroicon-o-view-columns',
        ]);

        // "No" is not an error: an inactive quest stood there with a red cross.
        IconColumn::configureUsing(fn (IconColumn $column) => $column->falseColor('gray'));

        Table::configureUsing(function (Table $table): void {
            $table
                /*
                 * Opening, editing and deleting are icons with their name on
                 * hover; a decision ("Mark fixed", "Spam") is a word in a small
                 * button. Lists used to mix icons, words and both in one row.
                 */
                ->modifyUngroupedRecordActionsUsing(fn (Action $action) => $action->isIconButton() || in_array($action->getName(), self::ICON_ACTIONS, true)
                    ? $action->iconButton()->tooltip(fn (Action $action) => $action->getLabel())
                    : $action->button()->color('gray')->icon(null)->size(Size::ExtraSmall))

                // "Dec 23, 2026 17:42:22" beside "22 Dec 2026" on the next list.
                ->defaultDateDisplayFormat('j M Y')
                ->defaultDateTimeDisplayFormat('j M Y, H:i')
                /*
                 * The thing that costs the most time and is never written down:
                 * you filter comments to "pending", open one, come back, and the
                 * filter is gone. Multiply by every moderated comment.
                 */
                ->persistFiltersInSession()
                ->persistSortInSession()
                ->persistSearchInSession()

                /*
                 * Ten rows is Filament's default and it is a default chosen for
                 * screenshots. On a 1440px screen at 44px a row, twenty-five
                 * fits without scrolling and turns most of these lists into one
                 * page instead of three.
                 */
                ->paginationPageOptions([10, 25, 50, 100])
                // A word rather than a funnel, and a count only when there is
                // one: Filament prints "0", and theme.css hides the grey badge.
                ->filtersTriggerAction(fn (Action $action) => $action
                    ->button()
                    ->label('Filters')
                    ->icon(null)
                    ->badgeColor(fn ($livewire) => $livewire->getTable()->getActiveFiltersCount() > 0 ? 'primary' : 'gray'))
                ->defaultPaginationPageOption(25)

                /*
                 * "No records found" is what all thirty-seven said. This says
                 * which records, using the label the resource already declares,
                 * so every screen gets a specific sentence for free and the ones
                 * that deserve a written explanation can still override it.
                 */
                ->emptyStateHeading(fn (Table $table): string => 'No '.$table->getPluralModelLabel().' yet')
                /*
                 * The table arrives a moment after the page does.
                 *
                 * Measured on /admin/news-articles: 269 ms and 689 KB to send a
                 * finished page, against 102 ms and 194 KB to send the page and
                 * let the table follow. The shell alone is 76 ms of pure PHP
                 * with no queries at all — that is Filament's floor — so the
                 * other two thirds were the twenty-five rows, at roughly 8 ms
                 * and 21 KB each.
                 *
                 * The trade is honest and worth stating: the server does about
                 * 24% *more* work in total, because it answers twice. What
                 * changes is when the reader sees something — 42 ms instead of
                 * 206 — and on a phone that is the whole difference between a
                 * panel that feels like an app and one that feels like a
                 * website.
                 *
                 * Row count stops mattering once this is on: with the table
                 * deferred, ten rows and twenty-five both give ~100 ms, because
                 * the rows are not in the first answer either way. So the page
                 * size stays at 25.
                 *
                 * The Dashboard has worked this way since it was rebuilt; its
                 * widgets are lazy for the same reason. This makes the rest of
                 * the panel behave like the screen everybody opens first.
                 */
                ->deferLoading();
        });
    }

    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            ->login()
            ->spa()
            ->darkMode(true)
            ->defaultThemeMode(ThemeMode::Dark)
            ->brandName('TechPlay')
            // Two files, because the word in the logo is white on one theme and
            // ink on the other. With only the white one the light theme showed
            // the red half of the name.
            ->brandLogo(asset('techplay-logo-ink.png'))
            ->darkModeBrandLogo(asset('techplay-logo.png'))
            ->brandLogoHeight('1.625rem')
            ->globalSearchKeyBindings(['command+k', 'ctrl+k'])
            // Leaving a half-written article asks first.
            ->unsavedChangesAlerts()
            ->favicon(asset('favicon.ico'))
            // Collapsed means icons only. The width override that used to sit
            // here was 9rem — 144px, three times an icon — so the collapsed
            // sidebar read as a wide empty column with the labels missing
            // rather than as a sidebar somebody had folded away. Filament's own
            // collapsed width is the width of the icon, which is the point.
            ->sidebarCollapsibleOnDesktop()

            /*
             * The palette, and the reason it is written out longhand.
             *
             * This used to be six calls to `Color::hex()`. That looked right and
             * was not: `generatePalette()` reads only the **hue** off the colour
             * you hand it, then rebuilds lightness and chroma from a fixed
             * ladder — and it zeroes the chroma entirely when the input is
             * near-grey. So `Color::hex('#10141B')`, the site's darkest panel,
             * came out the far end as `oklch(0.3946 0 261)` at shade 900: a flat
             * mid-grey. Every section, the sidebar and the topbar are painted
             * from `--gray-900`, so the whole panel was mid-grey while the site
             * is near-black. The accent fared no better — #DC143C went in and a
             * lighter, washed-out crimson came out.
             *
             * Overriding `--color-gray-*` in the stylesheet did not fix it,
             * because the compiled component rules read `--gray-*`, which is a
             * different variable injected at runtime from exactly this array.
             *
             * Shades 700–950 are the site's surfaces (theme.css: s3, s2, s1 and
             * the page), and the light end is its paper. The ramp stays
             * monotonic, so both themes read from the same eleven values.
             */
            ->colors([
                'gray' => [
                    50 => 'oklch(0.955 0.008 301)',  // #F1EFF5  page, light
                    100 => 'oklch(0.930 0.012 301)',  // #E9E6EF
                    200 => 'oklch(0.883 0.017 301)',  // #DAD6E2
                    300 => 'oklch(0.811 0.026 299)',  // #C3BED0
                    400 => 'oklch(0.708 0.031 299)',  // #A39DB2  quiet text, dark
                    500 => 'oklch(0.548 0.036 297)',  // #736D84  quiet text, light
                    600 => 'oklch(0.402 0.030 298)',  // #4A4557
                    700 => 'oklch(0.286 0.024 295)',  // #2B2835  s3
                    800 => 'oklch(0.249 0.025 295)',  // #221F2C  s2
                    900 => 'oklch(0.212 0.022 293)',  // #191722  s1
                    950 => 'oklch(0.154 0.013 292)',  // #0C0B11  page, dark
                ],

                /*
                 * Dark mode reads 400 for words and icons and 500 for fills;
                 * light mode reads 700 and 600. The main button is not red in
                 * either: theme.css turns it white (ink), as on the site, so
                 * red is left for "you are here", links and deleting.
                 */
                'primary' => [
                    50 => 'oklch(0.969 0.015 12)',
                    100 => 'oklch(0.933 0.034 11)',
                    200 => 'oklch(0.870 0.070 12)',
                    300 => 'oklch(0.787 0.125 15)',
                    400 => 'oklch(0.687 0.203 20)',   // #FF5763
                    500 => 'oklch(0.571 0.222 20)',   // #DC143C
                    600 => 'oklch(0.530 0.207 22)',   // #C8102E
                    700 => 'oklch(0.490 0.189 20)',   // #B3102F  the red plate
                    800 => 'oklch(0.408 0.154 19)',
                    900 => 'oklch(0.331 0.119 16)',
                    950 => 'oklch(0.233 0.077 14)',
                ],

                /*
                 * The four semantic colours are Filament's own ramps rather than
                 * hand-written ones, because they already land on the site's
                 * values: Red 500 and #EF4444 share a lightness of 0.637 and a
                 * hue of 25.3, Emerald 500 and #10B981 share 0.696 / 162.5, and
                 * so on for Amber and Blue. Only the chroma differs, and there
                 * Filament's is the wider-gamut version of the same colour.
                 */
                'danger' => Color::Red,
                'success' => Color::Emerald,
                'warning' => Color::Amber,
                'info' => Color::Blue,
            ])

            /*
             * The site's two faces: Rubik for everything, Barlow Condensed for
             * the names in the menu. Filament loads the first; the hook below
             * fetches the second from the same provider.
             */
            ->font('Rubik')

            // Without this the stylesheet is compiled on every deploy and never
            // sent to a browser.
            ->viteTheme('resources/css/filament/admin/theme.css')

            /*
             * The script gives everybody the folded menu once: Filament keeps
             * each browser's own state, and every browser that has opened the
             * panel already holds "nothing folded". After that it is theirs.
             */
            ->renderHook(
                'panels::head.end',
                fn () => new HtmlString(<<<'HTML'
<link rel="stylesheet" href="https://fonts.bunny.net/css?family=barlow-condensed:600&display=swap" />
<script>
try {
    if (localStorage.getItem('tp-menu') !== '2027') {
        localStorage.removeItem('collapsedGroups');
        localStorage.setItem('tp-menu', '2027');
    }
} catch (e) {}
</script>
HTML)
            )
            // Start writing from anywhere, without finding the right list first.
            ->renderHook('panels::global-search.before', fn () => view('filament.write-menu'))
            ->renderHook('panels::global-search.after', fn () => view('filament.theme-toggle'))
            ->renderHook('panels::topbar.logo.after', fn () => view('filament.topbar-links'))
            // The same two ways out for a phone, where the bar has no room.
            ->userMenuItems([
                Action::make('site')
                    ->label('Open the site')
                    ->icon('heroicon-o-globe-alt')
                    ->url(fn (): string => config('app.site_url'), shouldOpenInNewTab: true)
                    ->extraAttributes(['class' => 'tp-phone-only']),
                Action::make('studio')
                    ->label('Open the Studio')
                    ->icon('heroicon-o-film')
                    ->url(fn (): string => config('app.studio_url'), shouldOpenInNewTab: true)
                    ->extraAttributes(['class' => 'tp-phone-only']),
            ])
            ->renderHook(
                'panels::body.end',
                fn () => new HtmlString(<<<'HTML'
<script>
// Fix: prevent RichEditor toolbar buttons from stealing focus off the editor.
// Without this, clicking a toolbar button blurs the contenteditable which can
// cause TipTap to restore the cursor at the wrong position, making heading
// commands apply to the wrong paragraph.
document.addEventListener('mousedown', function (e) {
    if (e.target.closest('.fi-fo-rich-editor-toolbar button')) {
        e.preventDefault();
    }
}, true);

// The group you are in is never folded, or the menu would hide where you are.
document.addEventListener('livewire:navigated', function () {
    var group = document.querySelector('.fi-sidebar-group.fi-active');
    var sidebar = window.Alpine && Alpine.store('sidebar');
    if (group && sidebar && sidebar.groupIsCollapsed(group.dataset.groupLabel)) {
        sidebar.toggleCollapsedGroup(group.dataset.groupLabel);
    }
});
</script>
HTML)
            )
            /*
             * The phone's bottom navigation.
             *
             * Injected at body end so it sits above the page and outside the
             * scroll container, fixed to the bottom of the viewport. It is
             * hidden above 1024px in CSS, so on a desk it costs nothing but a
             * hidden <nav>. The fifth button opens Filament's own sidebar
             * drawer through `$store.sidebar.open()`, so the full menu has one
             * home rather than two.
             */
            ->renderHook(
                'panels::body.end',
                fn () => view('filament.mobile-nav'),
            )
            ->maxContentWidth(Width::Full)
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\Filament\Resources')
            ->discoverPages(in: app_path('Filament/Pages'), for: 'App\Filament\Pages')
            ->pages([])
            // Undeclared groups still render, but they queue up after every
            // declared one, no matter what navigationSort their resources carry.
            /*
             * Seven groups, and the order is the day: what you publish, what
             * the catalogue holds, who is here, what they earn, what it makes,
             * how it is found, how it is configured.
             *
             * The GTA 6 hub, the GW2 tool and the help centre have no screens
             * here (owner, 1 January 2027): their rows are edited in code or
             * with artisan, never by hand, and the menu was paying for them.
             *
             * A group not listed here lands at the bottom, as Jobs did under a
             * 'Settings' of its own; PanelToolingTest catches the next one.
             *
             * The three that are opened every day stand open. The rest are
             * folded to their names: a row of every entry is a list to search,
             * seven names is a menu.
             */
            ->navigationGroups([
                NavigationGroup::make('Content Studio'),
                NavigationGroup::make('Game Database'),
                NavigationGroup::make('Community'),
                NavigationGroup::make('Gamification')->collapsed(),
                NavigationGroup::make('Shop & Monetization')->collapsed(),
                NavigationGroup::make('SEO & Marketing')->collapsed(),
                NavigationGroup::make('System')->collapsed(),
            ])
            ->discoverWidgets(in: app_path('Filament/Widgets'), for: 'App\Filament\Widgets')
            /*
             * Deliberately empty. Widgets registered here are appended to every
             * dashboard; the Dashboard page names its own five in the order the
             * questions get asked, and a sixth arriving from the panel config
             * would land at the bottom without anybody choosing where.
             */
            ->widgets([])
            /*
             * Two plugins, and the reason each is here.
             *
             * **Jobs Monitor** gives the queue a screen. Seven kinds of job run
             * through it — OG data, view counters, MobyGames enrichment, two
             * IndexNow submitters, giveaway reminders, chat reminders — and
             * until now the only sign any of them existed was a count of
             * failures on the dashboard that led nowhere. This lists what ran,
             * what is waiting, and groups failures by error rather than
             * repeating the same one forty times. It is what Horizon would do,
             * except Horizon needs Redis as the queue driver and this works
             * with the one we have.
             *
             * **Apex Charts** is here for the charts the analytics work will
             * need. Filament's own ChartWidget is in core and the dashboard's
             * sparkline is hand-drawn SVG, so nothing today depends on this —
             * it earns its place when a real analytics page gets built, and
             * until then it costs an autoloaded class nobody instantiates.
             */
            /*
             * The bell in the top bar.
             *
             * Filament reads Laravel's own `notifications` table, so this needed
             * no plugin — the table has been there all along with 157 rows in
             * it. What it did not have is a reader: every one of those was
             * written for a **site** user (achievements, quests, rank-ups) and
             * seen only on techplay.gg.
             *
             * That is worth knowing before opening it: the one admin account is
             * also a player, so the bell will show their own achievements
             * alongside anything addressed to them as staff. `AdminAlert` is the
             * class that speaks to them as staff — see App\Notifications.
             *
             * Polled every 30 seconds rather than pushed. Reverb is running and
             * could carry these live, but a websocket per open admin tab to
             * learn about a failed job half a minute sooner is not a trade worth
             * making; the poll is one indexed query.
             */
            ->databaseNotifications()
            ->databaseNotificationsPolling('30s')

            ->plugins([
                FilamentJobsMonitorPlugin::make(),
                FilamentApexChartsPlugin::make(),
            ])

            ->middleware([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                VerifyCsrfToken::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
            ])
            ->authMiddleware([
                Authenticate::class,
            ]);
    }
}
