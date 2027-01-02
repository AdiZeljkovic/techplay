<?php

namespace App\Filament\Resources;

use App\Filament\Components\Split;
use App\Filament\Components\Words;
use App\Filament\Resources\MailTemplateResource\Pages;
use App\Models\MailTemplate;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;

class MailTemplateResource extends Resource
{
    protected static ?string $model = MailTemplate::class;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-document-text';

    protected static ?string $recordTitleAttribute = 'name';

    public static function getNavigationGroup(): ?string
    {
        return 'SEO & Marketing';
    }

    public static function getModelLabel(): string
    {
        return 'email';
    }

    public static function getPluralModelLabel(): string
    {
        return 'email wording';
    }

    public static function getNavigationLabel(): string
    {
        return 'Email Wording';
    }

    protected static ?int $navigationSort = 52;

    public static function canCreate(): bool
    {
        return false;
    }

    public static function canDelete(Model $record): bool
    {
        return false;
    }

    public static function form(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make()
                ->schema([
                    TextInput::make('subject')
                        ->label('Subject')
                        ->required()
                        ->maxLength(255),
                    TextInput::make('heading')
                        ->label('Heading')
                        ->maxLength(255),
                    Textarea::make('body')
                        ->label('Text')
                        ->helperText('Plain text. A blank line starts a new paragraph.')
                        ->rows(8)
                        ->autosize(),
                    TextInput::make('cta_label')
                        ->label('On the button')
                        ->helperText('Only the words. Where it leads is decided by the site.')
                        ->maxLength(60),
                ]),
        ], [
            Section::make('This email')
                ->description(fn (?MailTemplate $record): ?string => MailTemplate::CATALOGUE[$record?->key ?? '']['note'] ?? null)
                ->schema([
                    Toggle::make('is_active')
                        ->label('Use this wording')
                        ->helperText('Off: the site sends the same email in its own words.')
                        ->default(true),
                    Placeholder::make('words')
                        ->label('Filled in for each person')
                        ->content(fn (?MailTemplate $record): HtmlString => self::variables($record)),
                ]),
        ]);
    }

    /** The names an editor may type, listed because nobody can guess them. */
    private static function variables(?MailTemplate $record): HtmlString
    {
        $tags = array_map(
            fn (string $name): string => '<code>{{ '.e($name).' }}</code>',
            MailTemplate::CATALOGUE[$record?->key ?? '']['vars'] ?? [],
        );

        return new HtmlString($tags === []
            ? 'Nothing in this one.'
            : '<span class="tp-tags">'.implode('', $tags).'</span><small class="tp-hintline">One that is misspelt is sent as you typed it.</small>');
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('key')
            ->paginated(false)
            ->columns([
                TextColumn::make('name')
                    ->label('Email')
                    ->weight(FontWeight::Medium)
                    ->wrap()
                    ->description(fn (MailTemplate $record): HtmlString => Words::meta([
                        e($record->subject),
                        $record->is_active ? null : Words::mark('In the site\'s own words'),
                    ])),
                TextColumn::make('updated_at')
                    ->label('Changed')
                    ->since()
                    ->visibleFrom('md')
                    ->description(fn (MailTemplate $record): ?string => $record->editor ? 'by '.$record->editor->username : null),
            ])
            ->recordActions([EditAction::make()])
            ->toolbarActions([]);
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with('editor');
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListMailTemplates::route('/'),
            'edit' => Pages\EditMailTemplate::route('/{record}/edit'),
        ];
    }
}
