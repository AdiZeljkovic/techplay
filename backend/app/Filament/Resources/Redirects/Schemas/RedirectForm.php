<?php

namespace App\Filament\Resources\Redirects\Schemas;

use App\Models\Redirect;
use Closure;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Schema;

class RedirectForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('source_url')
                    ->label('Source Path')
                    ->placeholder('/old-page')
                    ->prefix('/')
                    ->required()
                    ->unique(ignoreRecord: true)
                    ->rule(fn () => function (string $attribute, mixed $value, Closure $fail) {
                        if (Redirect::addressesInUse(['/'.trim((string) $value, '/')]) !== []) {
                            $fail('A published article is at this address, so this redirect would never be used.');
                        }
                    }),
                TextInput::make('target_url')
                    ->label('Target URL')
                    ->placeholder('/new-page or https://...')
                    ->required(),
                Select::make('status_code')
                    ->options([
                        301 => '301 - Permanent Redirect',
                        302 => '302 - Temporary Redirect',
                        307 => '307 - Temporary Redirect',
                        308 => '308 - Permanent Redirect',
                    ])
                    ->default(301)
                    ->required(),
                Toggle::make('is_active')
                    ->label('Active')
                    ->default(true),
            ]);
    }
}
