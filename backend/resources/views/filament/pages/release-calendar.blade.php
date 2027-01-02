@php
    use App\Filament\Components\Words;
    use App\Filament\Resources\GameResource;
    use Illuminate\Support\Carbon;

    $pending = $this->pending();
    $decisions = $this->decisions();
    $staleAfterDays = 3;
    $store = fn (string $key): string => $key === 'playstation' ? 'PlayStation' : Words::from($key);
@endphp

<x-filament-panels::page>
<div class="tp-console">

    @include('filament.pulse', ['pulse' => $this->pulse($pending)])

    {{-- The queue comes first: it is the one thing done here. --}}
    <section class="tp-panel">
        <div class="tp-dup__head">
            <h2 class="tp-title">Are these the same game?</h2>
            <p class="tp-sub">Two stores brought nearly the same name. Merging keeps the first page and moves everything to it.</p>
        </div>

        @forelse ($pending as ['left' => $left, 'right' => $right])
            @php($differs = $this::compare($left, $right))

            <div class="tp-dup" wire:key="pair-{{ $left->id }}-{{ $right->id }}">
                @foreach ([$left, $right] as $game)
                    <div class="tp-dup__game">
                        @if ($game->cover_url)
                            <img src="{{ \App\Support\Shot::cut($game->cover_url, 256) }}" alt="" class="tp-dup__art" loading="lazy" referrerpolicy="no-referrer">
                        @else
                            <span class="tp-dup__art"></span>
                        @endif

                        <div class="tp-dup__facts">
                            <a href="{{ GameResource::getUrl('edit', ['record' => $game->id]) }}" target="_blank" class="tp-dup__name">{{ $game->name }}</a>
                            <p>
                                <span @class(['is-different' => $differs['date']])>{{ $game->released?->format('j M Y') ?? 'No date' }}</span>,
                                <span @class(['is-different' => $differs['publisher']])>{{ $game->publishers[0] ?? 'no publisher' }}</span>
                            </p>
                            <p>{{ $game->storeLinks->map(fn ($link) => $store($link->store))->unique()->implode(', ') }}{{ $game->platforms ? ', on '.implode(', ', array_slice($game->platforms, 0, 4)) : '' }}</p>
                        </div>
                    </div>
                @endforeach

                <div class="tp-dup__rule">
                    <p class="tp-sub">{{ $differs['says'] }}</p>
                    <div class="tp-dup__buttons">
                        <x-filament::button
                            wire:click="same({{ $left->id }}, {{ $right->id }})"
                            wire:confirm="Merge them? {{ $left->name }} stays. The page of {{ $right->name }} goes, and the shelves, lists and articles it is on move over. This cannot be undone."
                        >Same game</x-filament::button>
                        <x-filament::button color="gray" wire:click="different({{ $left->id }}, {{ $right->id }})">Two games</x-filament::button>
                    </div>
                </div>
            </div>
        @empty
            <p class="tp-clear">Nothing is waiting. Everything the stores brought was clear enough to settle.</p>
        @endforelse
    </section>

    <div class="tp-dup__below">
        @if ($decisions)
            <section class="tp-panel">
                <div class="tp-dup__head">
                    <h2 class="tp-title">Decided here</h2>
                    <p class="tp-sub">The stores are read by these from now on. Taking one back does not split games that were merged.</p>
                </div>

                <ul class="tp-rows">
                    @foreach ($decisions as $decision)
                        <li wire:key="ruling-{{ $decision->id }}">
                            <div>
                                <b>{{ $decision->left_key }}</b> {{ $decision->same_game ? 'is' : 'is not' }} <b>{{ $decision->right_key }}</b>
                                <small>{{ $decision->decidedBy?->username ?? 'Somebody no longer here' }}, {{ $decision->created_at?->diffForHumans() }}</small>
                            </div>
                            <x-filament::button size="sm" color="gray" wire:click="undo({{ $decision->id }})">Take back</x-filament::button>
                        </li>
                    @endforeach
                </ul>
            </section>
        @endif

        <section class="tp-panel">
            <div class="tp-dup__head">
                <h2 class="tp-title">Where the games come from</h2>
                <p class="tp-sub">A store that has not been read for {{ $staleAfterDays }} days is marked.</p>
            </div>

            <ul class="tp-rows">
                @foreach ($this->inventory() as $row)
                    @php($synced = $row['synced'] ? Carbon::parse($row['synced']) : null)
                    <li>
                        <div>
                            <b>{{ $store($row['store']) }}</b>
                            <small>{{ number_format($row['listed']) }} taken into the catalogue, out of {{ number_format($row['seen']) }} seen</small>
                        </div>
                        <span @class(['tp-warn' => ! $synced || $synced->diffInDays(now()) >= $staleAfterDays])>{{ $synced?->diffForHumans() ?? 'never read' }}</span>
                    </li>
                @endforeach
            </ul>
        </section>
    </div>

</div>
</x-filament-panels::page>
