<?php

namespace App\Filament\Pages;

use App\Models\SiteSetting;
use Closure;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Concerns\InteractsWithForms;
use Filament\Forms\Contracts\HasForms;
use Filament\Notifications\Notification;
use Filament\Pages\Concerns\HasUnsavedDataChangesAlert;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Schema;

/**
 * What TechPlay says about itself, in one place.
 *
 * Every field here is read by the site, and each one says where its value
 * shows. The pages used to carry most of it in their own code: three inboxes,
 * the phone, the address, the Discord invite in nine files. This form could be
 * changed and only a search engine would have noticed. `lib/site.ts` in the
 * frontend is the other half; a field belongs on this page only when that file
 * reads it.
 *
 * A value is a string in the table whatever it is, and only what was changed
 * is written, so one corrected letter does not clear every page twice over.
 */
class Settings extends Page implements HasForms
{
    use HasUnsavedDataChangesAlert;
    use InteractsWithForms;

    public ?array $data = [];

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-cog-6-tooth';

    protected static string|\UnitEnum|null $navigationGroup = 'System';

    protected static ?int $navigationSort = 20;

    protected static ?string $title = 'Settings';

    /** key => the group it is stored under */
    public const KEYS = [
        'site_name' => 'general',
        'footer_text' => 'general',
        'seo_meta_description' => 'general',
        'seo_og_image_default' => 'general',

        'email_editorial' => 'contact',
        'email_marketing' => 'contact',
        'email_support' => 'contact',
        'email_privacy' => 'contact',
        'contact_form_to' => 'contact',
        'phone' => 'contact',
        'newsroom' => 'contact',

        'seo_organization_legal_name' => 'general',
        'seo_organization_founding_year' => 'general',
        'seo_organization_logo' => 'general',
        'seo_address_street' => 'general',
        'seo_address_city' => 'general',
        'seo_address_region' => 'general',
        'seo_address_postal' => 'general',
        'seo_address_country' => 'general',
        'advertise_visits' => 'general',

        'discord_url' => 'socials',
        'facebook_url' => 'socials',
        'instagram_url' => 'socials',
        'youtube_url' => 'socials',
        'tiktok_url' => 'socials',
        'bluesky_url' => 'socials',
        'twitter_url' => 'socials',
        'seo_social_twitter' => 'general',

        'seo_title_separator' => 'general',
        'seo_twitter_card_type' => 'general',
        'seo_organization_type' => 'general',
        'seo_google_verification' => 'general',
        'seo_bing_verification' => 'general',
        'seo_indexnow_key' => 'general',
        'seo_robots_txt_content' => 'general',
    ];

    public static function canAccess(): bool
    {
        return auth()->user()?->isAdmin() ?? false;
    }

    public function mount(): void
    {
        $stored = SiteSetting::whereIn('key', array_keys(self::KEYS))->pluck('value', 'key');

        $this->form->fill(collect(self::KEYS)->map(fn (string $group, string $key) => $stored[$key] ?? null)->all());
    }

    public function content(Schema $schema): Schema
    {
        return $schema->components([
            Form::make([EmbeddedSchema::make('form')])
                ->id('form')
                ->livewireSubmitHandler('save')
                ->footer([
                    Actions::make([
                        Action::make('save')
                            ->label('Save settings')
                            ->submit('save')
                            ->keyBindings(['mod+s']),
                    ])->sticky()->key('form-actions'),
                ]),
        ]);
    }

    public function form(Schema $schema): Schema
    {
        $two = ['default' => 1, 'md' => 2];

        return $schema
            ->components([
                Tabs::make('settings')
                    ->persistTabInQueryString()
                    ->columnSpanFull()
                    ->tabs([
                        Tab::make('Site')
                            ->schema([
                                TextInput::make('site_name')
                                    ->label('Site name')
                                    ->required()
                                    ->maxLength(60)
                                    ->helperText('After the title of every page in Google.'),
                                Textarea::make('footer_text')
                                    ->label('Line under the logo in the footer')
                                    ->required()
                                    ->rows(2)
                                    ->autosize()
                                    ->maxLength(160),
                                Textarea::make('seo_meta_description')
                                    ->label('Description for search engines')
                                    ->required()
                                    ->rows(3)
                                    ->autosize()
                                    ->maxLength(320)
                                    ->helperText('For a page that has no description of its own. Google shows about 155 characters.'),
                                self::picture('seo_og_image_default')
                                    ->label('Picture for shared links')
                                    ->helperText('On Facebook, X and Discord, when the page that is shared has no picture of its own. 1200×630.'),
                            ]),

                        Tab::make('Contact')
                            ->schema([
                                Grid::make($two)->schema([
                                    self::mailbox('email_editorial', 'Editorial e-mail')
                                        ->helperText('Contact, About, Impressum, Terms and the rating page.'),
                                    self::mailbox('email_marketing', 'Advertising e-mail')
                                        ->helperText('Contact, About and Advertise.'),
                                    self::mailbox('email_support', 'Support e-mail')
                                        ->helperText('Contact, About and Terms.'),
                                    self::mailbox('email_privacy', 'Privacy e-mail')
                                        ->helperText('Privacy and Cookies.'),
                                    self::mailbox('contact_form_to', 'Messages from the contact form go to')
                                        ->helperText('Not shown anywhere on the site.'),
                                    TextInput::make('phone')
                                        ->label('Phone')
                                        ->tel()
                                        ->telRegex('/^\+?[\d\s()\/-]{6,30}$/')
                                        ->helperText('Contact and Impressum. Leave it empty to show no phone.'),
                                    TextInput::make('newsroom')
                                        ->label('Newsroom')
                                        ->required()
                                        ->maxLength(120)
                                        ->placeholder('City, Country')
                                        ->helperText('About, Contact and Impressum.'),
                                ]),
                            ]),

                        Tab::make('Company')
                            ->schema([
                                Grid::make($two)->schema([
                                    TextInput::make('seo_organization_legal_name')
                                        ->label('Company')
                                        ->required()
                                        ->maxLength(120)
                                        ->helperText('Impressum, Contact, About and the legal pages.'),
                                    TextInput::make('seo_organization_founding_year')
                                        ->label('TechPlay since')
                                        ->required()
                                        ->integer()
                                        ->minValue(1990)
                                        ->maxValue((int) now()->year)
                                        ->helperText('The year in the footer and on About.'),
                                ]),
                                Grid::make(['default' => 1, 'md' => 6])->schema([
                                    TextInput::make('seo_address_street')->label('Street')->required()->maxLength(120)->columnSpan(['md' => 6]),
                                    TextInput::make('seo_address_city')->label('City')->required()->maxLength(80)->columnSpan(['md' => 2]),
                                    TextInput::make('seo_address_region')->label('State or region')->maxLength(40)->columnSpan(['md' => 1]),
                                    TextInput::make('seo_address_postal')->label('Postal code')->maxLength(20)->columnSpan(['md' => 1]),
                                    Select::make('seo_address_country')
                                        ->label('Country')
                                        ->required()
                                        ->searchable()
                                        ->options(self::countries())
                                        ->columnSpan(['md' => 2]),
                                ]),
                                TextInput::make('advertise_visits')
                                    ->label('Visits a year')
                                    ->integer()
                                    ->minValue(0)
                                    ->helperText('The figure advertisers read on Advertise with us. Leave it empty to show none.'),
                                self::picture('seo_organization_logo')
                                    ->label('Logo for Google')
                                    ->helperText('Square, at least 112×112, and readable on white. Beside TechPlay in search results. The logo in the header is part of the design.'),
                            ]),

                        Tab::make('Social')
                            ->schema([
                                Grid::make($two)->schema([
                                    self::network('discord_url', 'Discord', ['discord.gg', 'discord.com'])
                                        ->required()
                                        ->helperText('Every Discord button on the site. Use an invite that does not expire.'),
                                    self::network('facebook_url', 'Facebook', ['facebook.com']),
                                    self::network('instagram_url', 'Instagram', ['instagram.com']),
                                    self::network('youtube_url', 'YouTube', ['youtube.com']),
                                    self::network('tiktok_url', 'TikTok', ['tiktok.com']),
                                    self::network('bluesky_url', 'Bluesky', ['bsky.app']),
                                    self::network('twitter_url', 'X', ['x.com', 'twitter.com'])
                                        ->helperText('A network with no address has no icon in the footer.'),
                                    TextInput::make('seo_social_twitter')
                                        ->label('X account named on shared links')
                                        ->placeholder('@TechPlayGG')
                                        ->regex('/^@?\w{1,15}$/')
                                        ->dehydrateStateUsing(fn (?string $state): ?string => filled($state) ? '@'.ltrim($state, '@') : null),
                                ]),
                            ]),

                        Tab::make('Search engines')
                            ->schema([
                                Grid::make(['default' => 1, 'md' => 3])->schema([
                                    TextInput::make('seo_title_separator')
                                        ->label('Between a title and the site name')
                                        ->maxLength(5),
                                    Select::make('seo_twitter_card_type')
                                        ->label('Shared links on X')
                                        ->selectablePlaceholder(false)
                                        ->options(['summary_large_image' => 'Large picture', 'summary' => 'Small picture']),
                                    Select::make('seo_organization_type')
                                        ->label('What TechPlay is')
                                        ->selectablePlaceholder(false)
                                        ->options(['NewsMediaOrganization' => 'News organisation', 'Organization' => 'Organisation', 'Corporation' => 'Corporation']),
                                ]),
                                Grid::make($two)->schema([
                                    self::proof('seo_google_verification', 'Google Search Console')
                                        ->helperText('The code, or the whole tag Google gives.'),
                                    self::proof('seo_bing_verification', 'Bing Webmaster Tools'),
                                ]),
                                TextInput::make('seo_indexnow_key')
                                    ->label('IndexNow key')
                                    ->regex('/^[A-Za-z0-9]{8,128}$/')
                                    ->helperText('Tells Bing about a story the moment it is published.'),
                                Textarea::make('seo_robots_txt_content')
                                    ->label('robots.txt')
                                    ->rows(12)
                                    ->extraInputAttributes(['class' => 'font-mono text-sm'])
                                    ->helperText('What crawlers may read. The sitemap line is added by itself, and an empty field uses the built-in rules.')
                                    ->rules([self::keepsGoogle()]),
                            ]),
                    ]),
            ])
            ->statePath('data');
    }

    public function save(): void
    {
        $stored = SiteSetting::whereIn('key', array_keys(self::KEYS))->pluck('value', 'key');
        $changed = 0;

        foreach (array_intersect_key($this->form->getState(), self::KEYS) as $key => $value) {
            $value = trim((string) $value);

            if ($value === (string) ($stored[$key] ?? '')) {
                continue;
            }

            SiteSetting::set($key, $value, 'text', self::KEYS[$key]);
            $changed++;
        }

        $this->rememberData();

        Notification::make()
            ->title($changed ? 'Saved' : 'Nothing was changed')
            ->body($changed ? 'The site shows it within a few minutes.' : null)
            ->success()
            ->send();
    }

    private static function mailbox(string $key, string $label): TextInput
    {
        return TextInput::make($key)->label($label)->email()->required()->maxLength(120);
    }

    /** @param  list<string>  $hosts */
    private static function network(string $key, string $label, array $hosts): TextInput
    {
        return TextInput::make($key)
            ->label($label)
            ->url()
            ->placeholder("https://{$hosts[0]}/")
            ->rules([fn (): Closure => function (string $attribute, mixed $value, Closure $fail) use ($hosts, $label): void {
                $host = preg_replace('/^(www|m)\./', '', strtolower((string) parse_url((string) $value, PHP_URL_HOST)));

                if (filled($value) && ! in_array($host, $hosts, true)) {
                    $fail("This is not an address on {$label}.");
                }
            }]);
    }

    /** The whole tag is what a search engine hands out; the code inside it is what we need. */
    private static function proof(string $key, string $label): TextInput
    {
        return TextInput::make($key)
            ->label($label)
            ->maxLength(300)
            ->dehydrateStateUsing(fn (?string $state): string => preg_match('/content=["\']([^"\']+)/i', (string) $state, $tag) ? $tag[1] : trim((string) $state));
    }

    /**
     * A picture whose file is gone stays named.
     *
     * Filament drops a missing file from the form, so saving anything else on
     * this page would have cleared it from the settings as well.
     */
    private static function picture(string $key): FileUpload
    {
        return FileUpload::make($key)
            ->image()
            ->disk('public')
            ->directory('seo')
            ->maxSize(4096)
            ->fetchFileInformation(false)
            ->imagePreviewHeight('180');
    }

    /** One slash too many here would take the whole site out of Google. */
    private static function keepsGoogle(): Closure
    {
        return fn (): Closure => function (string $attribute, mixed $value, Closure $fail): void {
            $agents = [];
            $inRules = false;

            foreach (preg_split('/\R/', (string) $value) ?: [] as $line) {
                if (! preg_match('/^\s*([\w-]+)\s*:\s*([^#]*)/', $line, $part)) {
                    continue;
                }

                [$field, $text] = [strtolower($part[1]), trim($part[2])];

                if ($field === 'user-agent') {
                    $agents = $inRules ? [] : $agents;
                    $inRules = false;
                    $agents[] = strtolower($text);

                    continue;
                }

                $inRules = true;

                if ($field === 'disallow' && in_array($text, ['/', '/*', '*'], true) && array_intersect($agents, ['*', 'googlebot', 'bingbot'])) {
                    $fail('"Disallow: '.$text.'" under "'.implode(', ', $agents).'" would take the whole site out of search.');

                    return;
                }
            }
        };
    }

    /** @return array<string, string> */
    private static function countries(): array
    {
        $codes = ['AT', 'BA', 'BE', 'BG', 'CA', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'ME', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK', 'TR', 'US'];

        return collect($codes)
            ->mapWithKeys(fn (string $code): array => [$code => \Locale::getDisplayRegion('-'.$code, 'en')])
            ->sort()
            ->all();
    }
}
