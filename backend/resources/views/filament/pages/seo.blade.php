@use('App\Filament\Components\SeoFields')
@use('Illuminate\Support\Carbon')

<x-filament-panels::page>
    <div class="tp-desk-seo">
        <p class="tp-desk-seo__lead">Pieces people already find come first. Mending one of those brings the most.</p>

        <div class="tp-chips" role="group" aria-label="Section">
            @foreach (['' => 'Everything', ...$kinds] as $id => $name)
                <button type="button" wire:click="file('{{ $id }}')" aria-pressed="{{ $kind === (string) $id ? 'true' : 'false' }}">{{ $name }}</button>
            @endforeach
        </div>

        <div class="tp-chips tp-chips--quiet" role="group" aria-label="Problem">
            <button type="button" wire:click="pick('')" aria-pressed="{{ $problem === '' ? 'true' : 'false' }}">All problems</button>
            @foreach ($chips as $id => $chip)
                <button type="button" wire:click="pick('{{ $id }}')" aria-pressed="{{ $problem === $id ? 'true' : 'false' }}">{{ $chip['name'] }} <small>{{ $chip['count'] }}</small></button>
            @endforeach
        </div>

        <section class="tp-panel tp-seo-rows" wire:loading.class="tp-waiting">
            @forelse ($rows as $row)
                <article class="tp-seo-row" wire:key="{{ $row['key'] }}">
                    @if ($row['image'])
                        <img src="{{ \App\Support\Shot::cut($row['image'], 256) }}" alt="" loading="lazy" decoding="async">
                    @else
                        <span class="tp-seo-row__none"></span>
                    @endif

                    <div class="tp-seo-row__text">
                        <h3>@if ($row['edit'])<a href="{{ $row['edit'] }}#seo" wire:navigate>{{ $row['title'] }}</a>@else{{ $row['title'] }}@endif</h3>
                        <p class="tp-seo-row__meta">{{ $row['name'] }}@if ($row['published']) · {{ Carbon::parse($row['published'])->format('j M Y') }}@endif</p>
                        <ul>
                            @foreach (array_slice($row['problems'], 0, 4) as $one)
                                <li><span class="tp-seo__dot tp-tone-{{ $one['tone'] }}"></span>{{ $one['label'] }}</li>
                            @endforeach
                            @if (count($row['problems']) > 4)
                                <li class="tp-seo-row__more">{{ count($row['problems']) - 4 }} more</li>
                            @endif
                        </ul>
                    </div>

                    <dl class="tp-seo-row__figures">
                        <div><dt>Score</dt><dd class="tp-tone-{{ SeoFields::tone($row['score']) }}">{{ $row['score'] }}</dd></div>
                        <div><dt>Readers, 90 days</dt><dd>{{ number_format($row['readers']) }}</dd></div>
                    </dl>

                    <div class="tp-seo-row__do">
                        @if ($row['seen'])
                            <button type="button" class="tp-quiet" wire:click="stillRight('{{ $row['key'] }}')">Still right</button>
                        @endif
                        @if ($row['site'])
                            <a class="tp-quiet" href="{{ $row['site'] }}" target="_blank" rel="noopener">View</a>
                        @endif
                        @if ($row['edit'])
                            <a class="tp-quiet" href="{{ $row['edit'] }}#seo" wire:navigate>Edit</a>
                        @endif
                    </div>
                </article>
            @empty
                <p class="tp-clear">Nothing to mend here.</p>
            @endforelse
        </section>

        @if ($pages > 1)
            <nav class="tp-turn" aria-label="Pages">
                <button type="button" class="tp-quiet" wire:click="turn({{ $at - 1 }})" @disabled($at <= 1)>Previous</button>
                <span>{{ $from }} to {{ $from + count($rows) - 1 }} of {{ number_format($total) }}</span>
                <button type="button" class="tp-quiet" wire:click="turn({{ $at + 1 }})" @disabled($at >= $pages)>Next</button>
            </nav>
        @endif
    </div>
</x-filament-panels::page>
