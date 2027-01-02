<?php

namespace App\Filament\Components;

use App\Models\User;
use Closure;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

/** One account as a form: who it is, how it is signed, and whether it may speak. */
class MemberFields
{
    public static function make(Schema $schema): Schema
    {
        return Split::of(
            $schema,
            [static::person(), static::author(), static::ban()],
            [static::access(), static::standing()],
        );
    }

    private static function person(): Section
    {
        return Section::make()
            ->extraAttributes(['class' => 'tp-story'])
            ->schema([
                TextInput::make('display_name')
                    ->label('Name on the site')
                    ->placeholder('Empty: the username is shown')
                    ->maxLength(100)
                    ->extraInputAttributes(['class' => 'tp-headline'])
                    ->live(onBlur: true)
                    // Only into an empty box: an author's address is linked from
                    // every piece they wrote.
                    ->afterStateUpdated(fn (?string $state, $set, $get) => filled($state) && blank($get('author_slug'))
                        ? $set('author_slug', Str::slug($state))
                        : null),

                TextInput::make('username')
                    ->label('Username')
                    ->prefix('techplay.gg/profile/')
                    ->extraInputAttributes(['class' => 'tp-permalink'])
                    ->required()
                    ->minLength(3)
                    ->maxLength(32)
                    ->alphaDash()
                    // The question the database asks, capitals and all.
                    ->rule(fn (string $operation): Closure => function (string $attribute, mixed $value, Closure $fail) use ($operation): void {
                        if ($operation === 'create' && User::byUsername((string) $value)->exists()) {
                            $fail('That username is already taken.');
                        }
                    })
                    ->disabledOn('edit')
                    ->helperText(fn (string $operation): string => $operation === 'edit'
                        ? 'Fixed: it is the address of the profile and of every list on it.'
                        : 'Letters, numbers, - and _. It cannot be changed later.'),
            ]);
    }

    private static function author(): Section
    {
        $social = fn (string $key, string $label, string $prefix): TextInput => TextInput::make("author_social_links.{$key}")
            ->label($label)
            ->prefix($prefix)
            ->maxLength(255);

        return Section::make('Author')
            ->description('Shown under their pieces, on the author page, and told to Google with every article.')
            ->schema([
                Textarea::make('bio')
                    ->label('About')
                    ->placeholder('Who they are and what they write about, in two or three sentences.')
                    ->rows(3)
                    ->autosize()
                    ->maxLength(500),

                TextInput::make('author_slug')
                    ->label('Address')
                    ->prefix('techplay.gg/author/')
                    ->unique(ignoreRecord: true)
                    ->alphaDash()
                    ->maxLength(100),

                Grid::make(['default' => 1, 'md' => 2])->schema([
                    $social('twitter', 'X', 'x.com/'),
                    $social('linkedin', 'LinkedIn', 'linkedin.com/in/'),
                    $social('instagram', 'Instagram', 'instagram.com/'),
                    TextInput::make('author_social_links.youtube')
                        ->label('YouTube')
                        ->url()
                        ->placeholder('https://www.youtube.com/@')
                        ->maxLength(255),
                    TextInput::make('author_social_links.website')
                        ->label('Own site')
                        ->url()
                        ->placeholder('https://')
                        ->maxLength(255),
                ]),
            ])
            // A hidden section is not saved either, so a member's own text stays theirs.
            ->visible(fn (?User $record): bool => ! $record || $record->isStaff() || $record->articles()->exists())
            ->collapsed(fn (string $operation): bool => $operation === 'create');
    }

    private static function ban(): Section
    {
        return Section::make('May they take part')
            ->schema([
                Toggle::make('is_banned')
                    ->label('Banned')
                    ->live()
                    ->helperText('They can read the site, but not comment, rate, chat or change anything.'),

                Textarea::make('ban_reason')
                    ->label('Why')
                    ->rows(2)
                    ->visible(fn ($get): bool => (bool) $get('is_banned'))
                    ->placeholder('For us, so the next person who looks knows.'),

                DateTimePicker::make('banned_until')
                    ->label('Or only until')
                    ->native(false)
                    ->helperText('The same, and it ends by itself. Empty means no such limit.')
                    ->visible(fn ($get): bool => ! $get('is_banned')),
            ])
            // Nor on one's own account: a ban shuts the panel too, and whoever
            // pressed it here could not come back to lift it.
            ->hidden(fn (?User $record): bool => ! $record || $record->is(auth()->user()));
    }

    private static function access(): Section
    {
        return Section::make('Signing in')
            ->schema([
                TextInput::make('email')
                    ->label('E-mail')
                    ->email()
                    ->required()
                    ->unique(ignoreRecord: true)
                    ->maxLength(255),

                TextInput::make('password')
                    ->label(fn (string $operation): string => $operation === 'create' ? 'Password' : 'New password')
                    ->password()
                    ->revealable()
                    ->autocomplete('new-password')
                    ->placeholder(fn (string $operation): ?string => $operation === 'create' ? null : 'Empty: stays as it is')
                    ->minLength(8)
                    ->maxLength(255)
                    ->dehydrateStateUsing(fn ($state) => filled($state) ? Hash::make($state) : null)
                    ->required(fn (string $operation): bool => $operation === 'create')
                    ->dehydrated(fn ($state): bool => filled($state)),

                TextInput::make('name')
                    ->label('Name in notifications')
                    ->placeholder(fn (string $operation): ?string => $operation === 'create' ? 'Empty: the username' : null)
                    ->required(fn (string $operation): bool => $operation === 'edit')
                    ->maxLength(255),

                Select::make('roles')
                    ->label('Role in the panel')
                    ->placeholder('None: an ordinary member')
                    ->relationship('roles', 'name')
                    ->multiple()
                    ->preload()
                    // Who is staff is the administrators' decision alone. Shown to
                    // everybody with `manage users`, this box let an Editor-in-Chief
                    // tick Super Admin on their own account. A hidden field is
                    // neither validated nor saved.
                    ->visible(fn (): bool => (bool) auth()->user()?->isAdmin()),
            ]);
    }

    /** What the site worked out by itself. XP is earned, never typed. */
    private static function standing(): Section
    {
        return Section::make('On the site')
            ->schema([
                Placeholder::make('standing')
                    ->hiddenLabel()
                    ->content(fn (User $record): HtmlString => Words::facts([
                        'Joined' => $record->created_at?->format('j M Y'),
                        'Last seen' => $record->last_seen_at?->diffForHumans() ?? 'Never signed in',
                        'E-mail confirmed' => $record->email_verified_at?->format('j M Y') ?? 'Not yet',
                        'Rank' => $record->rank?->name,
                        'XP' => number_format((int) $record->xp),
                        'Comments' => number_format($record->comments()->count()),
                        'Articles' => ($n = $record->articles()->count()) ? number_format($n) : null,
                        'Discord' => filled($record->discord_id) ? 'Linked' : null,
                    ])),
            ])
            ->hiddenOn('create');
    }
}
