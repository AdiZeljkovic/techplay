<?php

namespace App\Filament\Resources\Redirects\Schemas;

use App\Filament\Components\Split;
use App\Models\Redirect;
use Closure;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;

class RedirectForm
{
    /** What the four codes come to. New ones are made with the first two. */
    public const CODES = [301 => 'For good', 302 => 'For now', 307 => 'For now (307)', 308 => 'For good (308)'];

    public static function configure(Schema $schema): Schema
    {
        return Split::of($schema, [
            Section::make()
                ->schema([
                    TextInput::make('source_url')
                        ->label('Old address')
                        ->placeholder('old-page')
                        ->prefix('techplay.gg/')
                        ->formatStateUsing(fn (?string $state): ?string => $state === null ? null : ltrim($state, '/'))
                        ->required()
                        // Not unique(): that compares what is typed, and the row
                        // is kept with a slash in front, so a second one for the
                        // same address passed here and failed in the database.
                        ->rule(fn (?Redirect $record) => function (string $attribute, mixed $value, Closure $fail) use ($record) {
                            if (Redirect::where('source_url', '/'.trim((string) $value, '/'))->whereKeyNot($record?->getKey())->exists()) {
                                $fail('This address is already redirected. Change that one instead.');
                            }
                        })
                        ->rule(fn () => function (string $attribute, mixed $value, Closure $fail) {
                            if (! Redirect::plain((string) $value, '/')) {
                                $fail('Only letters, numbers and / - _ . ~ % here. Anything else is read as a pattern and stops the site from building.');
                            }
                        })
                        ->rule(fn () => function (string $attribute, mixed $value, Closure $fail) {
                            if (Redirect::addressesInUse(['/'.trim((string) $value, '/')]) !== []) {
                                $fail('A published article is at this address, so this redirect would never be used.');
                            }
                        }),
                    TextInput::make('target_url')
                        ->label('Where it leads')
                        ->placeholder('/new-page')
                        ->required()
                        ->helperText('A page of ours (/new-page), or a full https:// address.')
                        ->rule(fn () => function (string $attribute, mixed $value, Closure $fail) {
                            if (! Redirect::plain('/', trim((string) $value))) {
                                $fail('A page on this site (/new-page) or a full https:// address, with none of : ( ) * + { } in it.');
                            }
                        }),
                    TextInput::make('note')
                        ->label('Why')
                        ->placeholder('So that somebody knows in a year')
                        ->maxLength(255),
                ]),
        ], [
            Section::make('When')
                ->description('The old address of an article works at once. Any other works from the next time the site is published.')
                ->schema([
                    Toggle::make('is_active')
                        ->label('In use')
                        ->default(true),
                    Select::make('status_code')
                        ->label('For how long')
                        ->options(fn (?Redirect $record): array => array_filter(
                            self::CODES,
                            fn (int $code): bool => $code < 307 || $record?->status_code === $code,
                            ARRAY_FILTER_USE_KEY,
                        ))
                        ->default(301)
                        ->native(false)
                        ->selectablePlaceholder(false)
                        ->required()
                        ->helperText('For good: Google forgets the old address and keeps what it earned.'),
                ]),
        ]);
    }
}
