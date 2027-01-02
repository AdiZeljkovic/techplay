@php($d = $this->getData())

<div class="tp-console">
    {{-- What a reader meets first. The row is the front page's own five, in its order. --}}
    <section class="tp-panel">
        <div class="tp-head">
            <h2 class="tp-title">On the homepage</h2>
            <a class="tp-more" href="{{ $d['siteUrl'] }}" target="_blank" rel="noopener">Open the homepage</a>
        </div>

        @if ($d['front']->isEmpty())
            <p class="tp-clear">Nothing is pinned. Pin a story from the list below and it leads the site.</p>
        @else
            <ol class="tp-front">
                @foreach ($d['front'] as $i => $piece)
                    <li class="tp-front__item" wire:key="front-{{ $piece['id'] }}">
                        <a href="{{ $piece['url'] }}">
                            @if ($piece['image'])
                                <img class="tp-front__art" src="{{ \App\Support\Shot::cut($piece['image'], 640) }}" alt="" loading="lazy">
                            @else
                                <span class="tp-front__art"></span>
                            @endif
                            <span class="tp-front__title">{{ $piece['title'] }}</span>
                        </a>
                        <dl class="tp-facts">
                            <div><dt>Readers</dt><dd>{{ number_format($piece['readers']) }}</dd></div>
                            <div><dt>Published</dt><dd @class(['tp-tone-warn' => $piece['old']])>{{ $piece['since'] }}</dd></div>
                        </dl>
                        @if ($piece['mine'])
                            <button type="button" class="tp-off" wire:click="unpin({{ $piece['id'] }})"
                                    wire:confirm="Take this story off the homepage? It stays published." wire:loading.attr="disabled"
                                    title="Take off the homepage" aria-label="Take {{ $piece['title'] }} off the homepage">
                                <x-filament::icon icon="heroicon-m-x-mark" />
                            </button>
                        @endif
                    </li>
                @endforeach
            </ol>
        @endif
    </section>

    {{-- The four sections, each against its own habit. --}}
    <div class="tp-desks">
        @foreach ($d['desks'] as $desk)
            <section class="tp-panel tp-desk">
                <div class="tp-head">
                    <h2 class="tp-title"><a href="{{ $desk['list'] }}">{{ $desk['name'] }}</a></h2>
                    @if ($desk['create'])
                        <a class="tp-quiet" href="{{ $desk['create'] }}" aria-label="Write for {{ $desk['name'] }}">Write</a>
                    @endif
                </div>
                <strong @class(['tp-huge', 'tp-tone-bad' => $desk['lead']['tone'] === 'bad', 'tp-tone-warn' => $desk['lead']['tone'] === 'warn'])>
                    {{ $desk['lead']['value'] }}@if ($desk['lead']['unit'])<span class="tp-huge__unit">{{ $desk['lead']['unit'] }} quiet</span>@endif
                </strong>
                <span class="tp-sub">{{ $desk['note'] ?? 'No fixed rhythm yet.' }}</span>
                <dl class="tp-facts">
                    <div><dt>30-day stories</dt><dd>{{ $desk['out'] }}</dd></div>
                    <div><dt>30-day reads</dt><dd>{{ number_format($desk['reads']) }}</dd></div>
                </dl>
            </section>
        @endforeach
    </div>

    <div class="tp-first">
        <div class="tp-col">
            @livewire(\App\Filament\Widgets\RecentContent::class, ['lazy' => true])
        </div>

        <div class="tp-col">
            @if ($d['read'])
                <section class="tp-plate">
                    <div class="tp-head">
                        <h2 class="tp-title">Most read</h2>
                        <span class="tp-sub">readers in 30 days</span>
                    </div>
                    @foreach ($d['read'] as $i => $piece)
                        <a class="tp-read" href="{{ $piece['url'] }}" target="_blank" rel="noopener">
                            <span class="tp-read__n">{{ number_format($piece['readers']) }}</span>
                            <span class="tp-read__title">{{ $piece['title'] }}</span>
                            @if ($i === 0 && $piece['image'])
                                <img class="tp-read__art" src="{{ \App\Support\Shot::cut($piece['image'], 256) }}" alt="" loading="lazy">
                            @endif
                        </a>
                    @endforeach
                </section>
            @endif
        </div>
    </div>
</div>
