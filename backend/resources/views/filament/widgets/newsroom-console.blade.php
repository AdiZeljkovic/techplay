@php($d = $this->getData())

<div class="tp-console tp-first">
    <div class="tp-col">

        {{-- What is written and not out yet. This is what the page is for. --}}
        <section class="tp-panel">
            <div class="tp-head">
                <h2 class="tp-title">On the desk</h2>
                <a class="tp-more" href="{{ $d['newsUrl'] }}">All news</a>
            </div>

            @if ($d['desk']->isEmpty())
                <p class="tp-clear">Nothing is half-written. Everything you have started is published.</p>
            @else
                <div class="tp-desk">
                    @foreach ($d['desk'] as $job)
                        <{{ $job['url'] ? 'a' : 'div' }} class="tp-job" @if ($job['url']) href="{{ $job['url'] }}" @endif>
                            @if ($job['image'])
                                <img class="tp-job__art" src="{{ $job['image'] }}" alt="" loading="lazy">
                            @else
                                <span class="tp-job__art"></span>
                            @endif
                            <span>
                                <span class="tp-job__title">{{ $job['title'] }}</span>
                                <span class="tp-sub">{{ $job['about'] }}</span>
                            </span>
                            <span @class(['tp-state', 'tp-state--review' => $job['state'] === 'ready_for_review'])>{{ $job['label'] }}</span>
                        </{{ $job['url'] ? 'a' : 'div' }}>
                    @endforeach
                </div>
            @endif
        </section>

        {{-- What went out, and how it did. Its own request, so the desk does not wait. --}}
        @livewire(\App\Filament\Widgets\RecentContent::class, ['lazy' => true])
    </div>

    <div class="tp-col">
        <section class="tp-plate">
            <div class="tp-plate__top">
                <div>
                    <span class="tp-eyebrow">Since the last article</span>
                    <strong class="tp-huge">
                        @if ($d['daysSince'] === null)
                            None yet
                        @elseif ($d['daysSince'] === 0)
                            Today
                        @else
                            {{ $d['daysSince'] }}<span class="tp-huge__unit">{{ $d['daysSince'] === 1 ? 'day' : 'days' }}</span>
                        @endif
                    </strong>
                </div>
                <div class="tp-plate__counts">
                    <div><b>{{ $d['today'] }}</b><span>today</span></div>
                    <div><b>{{ $d['week'] }}</b><span>this week</span></div>
                    <div><b>{{ $d['month'] }}</b><span>this month</span></div>
                </div>
            </div>

            <div class="tp-days" role="img"
                 aria-label="Articles published per day over the last fourteen days, {{ $d['peak'] }} at most">
                @foreach ($d['series'] as $i => $count)
                    <i @class(['is-none' => $count === 0])
                       style="height: {{ round($count / $d['peak'] * 100) }}%"
                       title="{{ now()->subDays(13 - $i)->format('j M') }}: {{ $count }}"></i>
                @endforeach
            </div>
            <div class="tp-days__ends">
                <span>{{ now()->subDays(13)->format('j M') }}</span>
                <span>today</span>
            </div>
        </section>

        <section class="tp-panel">
            <div class="tp-head"><h2 class="tp-title">Needs attention</h2></div>

            @forelse ($d['todo'] as $row)
                @if ($loop->first)<div class="tp-todo">@endif
                <a href="{{ $row['url'] }}" @class(['tp-go', 'tp-go--bad' => $row['bad']])>
                    <span class="tp-go__n">{{ number_format($row['n']) }}</span>
                    <span>{{ $row['label'] }}</span>
                    <x-filament::icon icon="heroicon-m-chevron-right" />
                </a>
                @if ($loop->last)</div>@endif
            @empty
                <p class="tp-clear">Nothing is broken and nobody is waiting.</p>
            @endforelse
        </section>
        <section class="tp-panel">
        <div class="tp-head"><h2 class="tp-title">Articles</h2></div>
        <div class="tp-metric">
            <strong class="tp-big">{{ number_format($d['views']) }}</strong>
            <span class="tp-sub">views across {{ number_format($d['articles']) }} published</span>
        </div>
        <div class="tp-row">
            <span class="tp-row__l">Views on this month's articles</span>
            <span class="tp-row__v">{{ number_format($d['monthViews']) }}</span>
        </div>
        @if ($d['best'])
            <a class="tp-row" @if ($d['best']['url']) href="{{ $d['best']['url'] }}" @endif>
                <span class="tp-row__l">Best this month: {{ $d['best']['title'] }}</span>
                <span class="tp-row__v">{{ number_format($d['best']['views']) }}</span>
            </a>
        @endif
        </section>

        <section class="tp-panel">
        <div class="tp-head">
            <h2 class="tp-title">Game database</h2>
            @if ($d['gamesUrl'])<a class="tp-more" href="{{ $d['gamesUrl'] }}">All games</a>@endif
        </div>
        <div class="tp-metric">
            <strong class="tp-big">{{ number_format($d['games']) }}</strong>
            <span class="tp-sub">games, {{ number_format($d['gamesWeek']) }} added this week</span>
        </div>
        <div class="tp-row">
            <span class="tp-row__l">Offered to Google</span>
            <span class="tp-row__v">{{ number_format($d['offered']) }}</span>
        </div>
        <div class="tp-row">
            <span class="tp-row__l">Views on game pages</span>
            <span class="tp-row__v">{{ number_format($d['gameViews']) }}</span>
        </div>
        </section>

        <section class="tp-panel">
        <div class="tp-head">
            <h2 class="tp-title">Community</h2>
            @if ($d['usersUrl'])<a class="tp-more" href="{{ $d['usersUrl'] }}">All members</a>@endif
        </div>
        <div class="tp-metric">
            <strong class="tp-big">{{ number_format($d['active']) }}</strong>
            <span class="tp-sub">active in 7 days, of {{ number_format($d['users']) }} members</span>
        </div>
        <div class="tp-row">
            <span class="tp-row__l">New this month</span>
            <span class="tp-row__v">{{ number_format($d['newUsers']) }}</span>
        </div>
        <div class="tp-row">
            <span class="tp-row__l">Comments this week</span>
            <span class="tp-row__v">{{ number_format($d['weekComments']) }}</span>
        </div>
        </section>
    </div>
</div>
