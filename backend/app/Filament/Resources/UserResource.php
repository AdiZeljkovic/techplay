<?php

namespace App\Filament\Resources;

use App\Filament\Components\MemberFields;
use App\Filament\Components\Words;
use App\Filament\Resources\UserResource\Pages;
use App\Models\User;
use App\Services\AccountCloser;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;

class UserResource extends Resource
{
    /**
     * Findable from the top bar.
     *
     * The search box was wired to four resources, none of them the ones
     * anybody looks for. A hit is titled by `$recordTitleAttribute` and
     * matched against the columns below.
     */
    protected static ?string $recordTitleAttribute = 'username';

    /**
     * Five hits, not fifty.
     *
     * Filament's default is 50 per resource, and with 332,455 games in the
     * catalogue any common word floods the panel: searching "adi" returned
     * fifty games and buried the two users it was actually looking for. The
     * point of a global search is to show a spread across types and let you
     * pick a lane — for more of one kind, that resource's own list is one
     * click away and has filters.
     */
    protected static int $globalSearchResultsLimit = 5;

    /** @return list<string> */
    public static function getGloballySearchableAttributes(): array
    {
        return ['username', 'display_name', 'email'];
    }

    /** @return array<string, string|null> */
    public static function getGlobalSearchResultDetails(Model $record): array
    {
        return array_filter(['Email' => $record->email]);
    }

    protected static ?string $model = User::class;

    protected static ?string $modelLabel = 'member';

    protected static ?string $navigationLabel = 'Users';

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-users';

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with(['roles']);
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Community';
    }

    protected static ?int $navigationSort = 10;

    public static function canAccess(): bool
    {
        $user = auth()->user();

        // Check Spatie permissions OR old role column for backwards compatibility
        return $user && ($user->can('manage users') || $user->isAdmin());
    }

    public static function form(Schema $schema): Schema
    {
        return MemberFields::make($schema);
    }

    public static function siteUrl(User $member): ?string
    {
        return filled($member->username) && ! AccountCloser::isClosed($member)
            ? config('app.site_url').'/profile/'.$member->username
            : null;
    }

    /** The picture they chose, or the first letter of their name. */
    private static function face(User $member): string
    {
        if (filled($member->avatar_url)) {
            return $member->avatar_url;
        }

        $letter = e(mb_strtoupper(mb_substr((string) ($member->display_name ?: $member->username ?: '?'), 0, 1)));

        return 'data:image/svg+xml;base64,'.base64_encode(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#736D84"/>'
            .'<text x="20" y="27" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="#fff">'.$letter.'</text></svg>',
        );
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->searchPlaceholder('Find by name or e-mail')
            ->columns([
                ImageColumn::make('avatar_url')
                    ->label('')
                    ->state(fn (User $record): string => self::face($record))
                    ->checkFileExistence(false)
                    ->circular()
                    ->imageSize(40)
                    ->width('4.5rem')
                    ->extraImgAttributes(['loading' => 'lazy', 'referrerpolicy' => 'no-referrer']),

                TextColumn::make('username')
                    ->label('Member')
                    ->searchable(['username', 'display_name', 'email'])
                    ->weight(FontWeight::Medium)
                    ->grow()
                    ->description(fn (User $record): HtmlString => Words::meta([
                        filled($record->display_name) && $record->display_name !== $record->username ? e($record->display_name) : null,
                        AccountCloser::isClosed($record) ? Words::mark('Closed account') : e($record->email),
                        ! $record->email_verified_at && ! AccountCloser::isClosed($record) ? Words::mark('E-mail not confirmed') : null,
                    ])),

                // Said only of the banned. A green tick under "Banned" read as a
                // yes on every member who is not.
                TextColumn::make('is_banned')
                    ->label('')
                    ->state(fn (User $record): ?string => match (true) {
                        (bool) $record->is_banned => 'Banned',
                        $record->isCurrentlyBanned() => 'Until '.$record->banned_until->format('j M'),
                        default => null,
                    })
                    ->badge()
                    ->color('danger'),

                TextColumn::make('roles.name')
                    ->label('Role')
                    ->visibleFrom('md')
                    ->badge()
                    ->color('gray'),

                TextColumn::make('xp')
                    ->label('XP')
                    ->visibleFrom('lg')
                    ->numeric()
                    ->alignment(Alignment::End)
                    ->extraAttributes(['class' => 'tp-figure'])
                    ->sortable(),

                TextColumn::make('last_seen_at')
                    ->label('Last seen')
                    ->visibleFrom('lg')
                    ->since()
                    ->dateTimeTooltip()
                    ->placeholder('Never')
                    ->alignment(Alignment::End)
                    ->sortable(query: fn (Builder $query, string $direction): Builder => $query
                        ->orderByRaw('last_seen_at '.($direction === 'asc' ? 'ASC' : 'DESC').' NULLS LAST')),

                TextColumn::make('created_at')
                    ->label('Joined')
                    ->visibleFrom('md')
                    ->date()
                    ->alignment(Alignment::End)
                    ->sortable(),

                TextColumn::make('discord_id')
                    ->label('Discord ID')
                    ->toggleable(isToggledHiddenByDefault: true)
                    ->searchable()
                    ->copyable(),
            ])
            ->filters([
                SelectFilter::make('roles')
                    ->label('Role')
                    ->relationship('roles', 'name')
                    ->preload(),
            ])
            // No deleting from the list, one by one or by the dozen: an account
            // is closed on its own page, where it says what stays behind.
            ->recordActions([
                Action::make('onSite')
                    ->label('View profile')
                    ->tooltip('Open the profile on techplay.gg')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->color('gray')
                    ->iconButton()
                    ->url(fn (User $record): ?string => self::siteUrl($record), shouldOpenInNewTab: true)
                    ->visible(fn (User $record): bool => self::siteUrl($record) !== null),
                EditAction::make(),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListUsers::route('/'),
            'create' => Pages\CreateUser::route('/create'),
            'edit' => Pages\EditUser::route('/{record}/edit'),
        ];
    }
}
