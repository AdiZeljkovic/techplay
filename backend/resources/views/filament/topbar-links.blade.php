@php
    $recent = \App\Filament\Components\Desk::recent();
@endphp

{{-- The ways out of the panel, and the way back to what was last worked on. On a phone they are in the avatar's menu. --}}
<div class="tp-ways">
    <a class="tp-way" href="{{ config('app.site_url') }}" target="_blank" rel="noopener">
        <x-filament::icon icon="heroicon-o-globe-alt" />
        Site
    </a>

    <a class="tp-way" href="{{ config('app.studio_url') }}" target="_blank" rel="noopener">
        <x-filament::icon icon="heroicon-o-film" />
        Studio
    </a>

    @if ($recent->isNotEmpty())
        <x-filament::dropdown placement="bottom-start" teleport width="sm">
            <x-slot name="trigger">
                <button type="button" class="tp-way">
                    <x-filament::icon icon="heroicon-o-clock" />
                    Recent
                </button>
            </x-slot>

            <x-filament::dropdown.list>
                @foreach ($recent as $piece)
                    <x-filament::dropdown.list.item tag="a" :href="$piece['url']">
                        <span class="tp-recent">
                            <span class="tp-recent__title">{{ $piece['title'] }}</span>
                            <span class="tp-recent__meta">{{ $piece['meta'] }}</span>
                        </span>
                    </x-filament::dropdown.list.item>
                @endforeach
            </x-filament::dropdown.list>
        </x-filament::dropdown>
    @endif
</div>
