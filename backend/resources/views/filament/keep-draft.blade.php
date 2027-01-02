{{--
    Under the heading of every writing screen: what was left unsaved earlier,
    and the watcher that keeps what is being written now (KeepsTheDraft).
--}}
@php($page = \Livewire\Livewire::current())

<div
    wire:key="keep-{{ $page->keepAs }}"
    x-data="tpKeepDraft({
        to: @js(route('filament.admin.keep', absolute: false)),
        token: @js($page->keepAs),
        kind: @js($page->keepKind()),
        piece: @js($page->pieceId()),
    })"
>
    @if ($page->kept)
        <section class="tp-kept-list" aria-label="Unsaved text">
            @foreach ($page->kept as $row)
                <div class="tp-kept-row" wire:key="kept-{{ $row['token'] }}">
                    <p>
                        <strong>Unsaved text from {{ $row['when'] }}</strong>
                        @if ($page->pieceId() === null)
                            <span>{{ $row['title'] }}</span>
                        @endif
                        @if ($row['older'])
                            <span>This piece has been saved since then. Continuing puts the older text on the screen.</span>
                        @endif
                    </p>
                    <div>
                        <x-filament::button size="sm" wire:click="continueDraft('{{ $row['token'] }}')">Continue</x-filament::button>
                        <x-filament::button size="sm" color="gray" wire:click="throwDraftAway('{{ $row['token'] }}')" wire:confirm="Throw this text away? It cannot be brought back.">Throw away</x-filament::button>
                    </div>
                </div>
            @endforeach
        </section>
    @endif
</div>
