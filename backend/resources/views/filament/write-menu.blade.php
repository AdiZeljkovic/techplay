@php
    $desks = array_filter(\App\Filament\Components\Desk::all(), fn ($desk) => $desk['resource']::canCreate());
@endphp

@if ($desks)
    <x-filament::dropdown placement="bottom-end" teleport class="tp-write">
        <x-slot name="trigger">
            <x-filament::button icon="heroicon-m-plus">Write</x-filament::button>
        </x-slot>

        <x-filament::dropdown.list>
            @foreach ($desks as $desk)
                <x-filament::dropdown.list.item
                    tag="a"
                    :href="$desk['resource']::getUrl('create')"
                    :icon="$desk['resource']::getNavigationIcon()"
                >
                    {{ $desk['name'] }}
                </x-filament::dropdown.list.item>
            @endforeach
        </x-filament::dropdown.list>
    </x-filament::dropdown>
@endif
