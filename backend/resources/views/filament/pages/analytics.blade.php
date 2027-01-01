{{--
    The site's own traffic, counted without consent because it stores no
    identifier. See App\Filament\Pages\Analytics for why this exists at all
    and why it does not agree with Google Analytics.

    The chart is plain markup rather than a charting package: the shape here is
    bars over days, and a dependency that draws one bar chart is a dependency to
    keep alive.
--}}
<x-filament-panels::page>
    @php
        $max = max(1, $days->max('pageviews'));
        $bar = fn ($value) => max(1, (int) round(($value / $max) * 100));
        $pct = fn (?float $c) => $c === null ? null : ($c > 0 ? '+' : '') . number_format($c, 1) . '%';
    @endphp

    <div class="tp-console">
        <div class="tp-range">
            <x-filament::tabs label="Period">
                @foreach ([7 => '7 days', 30 => '30 days', 90 => '90 days'] as $length => $label)
                    <x-filament::tabs.item :active="$range === $length" wire:click="setRange({{ $length }})">
                        {{ $label }}
                    </x-filament::tabs.item>
                @endforeach
            </x-filament::tabs>

            <p class="tp-sub">
                @if ($since)
                    {{-- The range asked for more than we have. Saying so beats
                         letting two hours read as a month. --}}
                    counted since {{ $since->format('j M Y') }}
                @else
                    since {{ $from->format('j M Y') }}
                @endif
            </p>
        </div>

        <div class="tp-figures">
            @foreach ([
                ['Visitors', number_format($totals['visitors']), $change['visitors'], 'daily counts added up'],
                ['Page views', number_format($totals['pageviews']), $change['pageviews'], number_format($totals['sessions']) . ' sessions'],
                ['Average session', $totals['engagement'] . ' s', null, number_format($totals['engaged']) . ' engaged sessions'],
                ['Bots, left out', number_format($totals['bots']), null, 'in none of the other figures'],
            ] as [$label, $value, $delta, $note])
                <section class="tp-panel">
                    <span class="tp-eyebrow">{{ $label }}</span>
                    <strong class="tp-big">{{ $value }}</strong>
                    <span class="tp-sub">
                        @if ($delta !== null)
                            <b @class(['tp-tone-good' => $delta > 0, 'tp-tone-bad' => $delta < 0])>{{ $pct($delta) }}</b>
                            on the period before,
                        @endif
                        {{ $note }}
                    </span>
                </section>
            @endforeach
        </div>

        <section class="tp-panel">
            <h3 class="tp-eyebrow">Page views by day</h3>
            <div class="tp-chart">
                @foreach ($days as $day)
                    <span style="height: {{ $bar($day->pageviews) }}%"
                          title="{{ $day->day->format('j M') }}: {{ number_format($day->pageviews) }} views, {{ number_format($day->visitors) }} visitors"></span>
                @endforeach
            </div>
            <div class="tp-days__ends tp-sub">
                <span>{{ $days->first()?->day->format('j M') }}</span>
                <span>{{ $days->last()?->day->format('j M') }}</span>
            </div>
        </section>

        <div class="tp-pair-grid">
            @foreach ([
                ['Most read pages', $pages, true],
                ['Where they come from', $referrers, false],
                ['Countries', $countries, false],
                ['Devices', $devices, false],
                ['Browsers', $browsers, false],
            ] as [$title, $rows, $showLabel])
                <section class="tp-panel">
                    <h3 class="tp-eyebrow">{{ $title }}</h3>

                    @if ($rows->isEmpty())
                        <p class="tp-clear">Nothing counted in this period yet.</p>
                    @else
                        @php($top = max(1, $rows->max('visitors')))

                        @foreach ($rows as $row)
                            @php($name = $showLabel && $row->label ? $row->label : $row->value)
                            {{-- The bar is the background of its own row: a
                                 proportion read without a second column. --}}
                            <div class="tp-share-row">
                                <i style="width: {{ round(($row->visitors / $top) * 100) }}%" aria-hidden="true"></i>
                                <span title="{{ $name }}">{{ $name }}</span>
                                <span>{{ number_format($row->visitors) }}</span>
                            </div>
                        @endforeach
                    @endif
                </section>
            @endforeach
        </div>
    </div>
</x-filament-panels::page>
