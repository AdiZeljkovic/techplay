<?php

namespace App\Filament\Resources\Roles;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\Roles\Pages\CreateRole;
use App\Filament\Resources\Roles\Pages\EditRole;
use App\Filament\Resources\Roles\Pages\ListRoles;
use BackedEnum;
use Filament\Actions\EditAction;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Support\HtmlString;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class RoleResource extends Resource
{
    protected static ?string $model = Role::class;

    protected static string|BackedEnum|null $navigationIcon = 'heroicon-o-shield-check';

    protected static ?string $recordTitleAttribute = 'name';

    public static function getNavigationGroup(): ?string
    {
        return 'System';
    }

    protected static ?int $navigationSort = 30;

    public static function canAccess(): bool
    {
        $user = auth()->user();

        // Check Spatie roles OR old role column
        return $user && ($user->hasRole('Super Admin') || $user->hasRole('Editor-in-Chief') || $user->isAdmin());
    }

    /*
     * The site asks for these by name: who is staff, who sees what in the
     * panel, how the team page is ordered. Renamed, a role would keep its
     * people and lose everything they were given it for.
     */
    private const NAMED_IN_CODE = [
        'Super Admin', 'Admin', 'Editor-in-Chief', 'Managing Editor', 'Editor', 'Journalist', 'Moderator',
    ];

    private const ALLOWS = [
        'view admin panel' => ['Open the admin panel', 'Without this one the others do nothing here.'],
        'manage content' => ['Write and edit', 'News, reviews, hardware, guides, pictures and games.'],
        'publish articles' => ['Publish', 'Put a piece on the site, now or at a set time.'],
        'delete articles' => ['Delete articles', 'For good.'],
        'moderate comments' => ['Moderate comments', 'Comments and the reports about them.'],
        'manage users' => ['Manage members', 'Edit, ban and close accounts.'],
    ];

    public static function isFixed(?Role $role): bool
    {
        return $role !== null && in_array($role->name, self::NAMED_IN_CODE, true);
    }

    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make('What they can do')
                ->schema([
                    CheckboxList::make('permissions')
                        ->hiddenLabel()
                        ->relationship('permissions', 'name', fn ($query) => $query->orderBy('permissions.id'))
                        ->getOptionLabelFromRecordUsing(fn (Permission $record): string => self::ALLOWS[$record->name][0] ?? Words::from($record->name))
                        ->descriptions(fn (): array => Permission::pluck('name', 'id')
                            ->map(fn (string $name): string => self::ALLOWS[$name][1] ?? '')
                            ->filter()
                            ->all()),
                ]),
        ], [
            Section::make('The role')
                ->schema([
                    TextInput::make('name')
                        ->required()
                        ->unique(ignoreRecord: true)
                        ->maxLength(255)
                        ->disabled(fn (?Role $record): bool => self::isFixed($record))
                        ->helperText(fn (?Role $record): ?string => self::isFixed($record) ? 'Fixed: the site looks for this name.' : null),
                    Placeholder::make('people')
                        ->label('Who has it')
                        ->visibleOn('edit')
                        ->content(fn (Role $record): HtmlString => new HtmlString(
                            e($record->users()->orderBy('username')->limit(20)->pluck('username')->implode(', ')) ?: 'Nobody yet.'
                        ))
                        ->helperText('A member gets a role on their own page, under Users.'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('name', 'asc')
            ->paginated(false)
            ->modifyQueryUsing(fn ($query) => $query->with('permissions'))
            ->columns([
                TextColumn::make('name')
                    ->label('Role')
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->grow()
                    ->description(fn (Role $record): string => $record->permissions->sortBy('id')
                        ->map(fn (Permission $permission): string => self::ALLOWS[$permission->name][0] ?? Words::from($permission->name))
                        ->implode(', ') ?: 'Can do nothing in the panel'),
                TextColumn::make('users_count')
                    ->counts('users')
                    ->label('People')
                    ->alignment(Alignment::End),
            ])
            ->recordActions([EditAction::make()]);
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListRoles::route('/'),
            'create' => CreateRole::route('/create'),
            'edit' => EditRole::route('/{record}/edit'),
        ];
    }
}
