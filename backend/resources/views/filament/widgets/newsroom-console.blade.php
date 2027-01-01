@php($d = $this->getData())

<div class="tp-console tp-first">
    <div class="tp-col">

        {{-- What is written and not out yet. This is what the page is for. --}}
        <section class="tp-panel">
            <div class="tp-head">
                <h2 class="tp-title">On the desk</h2>
                @if ($d['deskMore'])<span class="tp-sub">and {{ $d['deskMore'] }} more in the lists</span>@endif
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
                    <div><b>{{ $d['week'] }}</b><span>in 7 days</span></div>
                    <div><b>{{ $d['month'] }}</b><span>in 30 days</span></div>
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

        @if ($d['todo'])
            <section class="tp-panel">
                <div class="tp-head"><h2 class="tp-title">Needs attention</h2></div>
                <div class="tp-todo">
                    @foreach ($d['todo'] as $row)
                        <a href="{{ $row['url'] }}" @class(['tp-go', 'tp-go--bad' => $row['bad']])>
                            <span class="tp-go__n">{{ number_format($row['n']) }}</span>
                            <span>{{ $row['label'] }}</span>
                            <x-filament::icon icon="heroicon-m-chevron-right" />
                        </a>
                    @endforeach
                </div>
            </section>
        @endif

        @if ($d['soon'])
            <section class="tp-panel">
                <div class="tp-head">
                    <h2 class="tp-title">Coming out</h2>
                    <a class="tp-more" href="{{ $d['calendarUrl'] }}" target="_blank" rel="noopener">Calendar</a>
                </div>
                <div class="tp-todo">
                    @foreach ($d['soon'] as $game)
                        <a class="tp-go tp-go--dated" href="{{ $game['url'] }}" target="_blank" rel="noopener">
                            <span class="tp-go__day">{{ $game['day'] }}</span>
                            <span class="tp-go__name">{{ $game['name'] }}</span>
                            <span @class(['tp-state', 'tp-state--none' => ! $game['written']])>{{ $game['written'] ? 'Written about' : 'Nothing yet' }}</span>
                        </a>
                    @endforeach
                </div>
            </section>
        @endif

        @if ($d['read'])
            <section class="tp-panel">
                <div class="tp-head">
                    <h2 class="tp-title">Most read</h2>
                    <span class="tp-sub">readers in 30 days</span>
                </div>
                <div class="tp-todo">
                    @foreach ($d['read'] as $piece)
                        <a class="tp-go tp-go--read" href="{{ $piece['url'] }}" target="_blank" rel="noopener">
                            <span class="tp-go__name">{{ $piece['title'] }}</span>
                            <span class="tp-go__n">{{ number_format($piece['readers']) }}</span>
                        </a>
                    @endforeach
                </div>
            </section>
        @endif
    </div>
</div>
