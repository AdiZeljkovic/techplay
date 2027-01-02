@php
    $pulse = $this->getPulse();
    $lead = $pulse['lead'];
@endphp

{{-- One line on the red plate. Nothing in it is coloured by tone: on red, every figure is white. --}}
<section class="tp-panel tp-pulse">
    <p class="tp-pulse__lead">
        <strong>{{ trim($lead['value'].' '.($lead['unit'] ?? '')) }}</strong>
        <span>{{ $lead['label'] }}</span>
        @if (filled($pulse['note'] ?? null))
            <span class="tp-pulse__note">{{ $pulse['note'] }}</span>
        @endif
    </p>

    @if (! empty($pulse['figures']))
        <dl class="tp-pulse__figures">
            @foreach ($pulse['figures'] as $figure)
                <div>
                    <dt>{{ $figure['label'] }}</dt>
                    <dd>{{ $figure['value'] }}</dd>
                </div>
            @endforeach
        </dl>
    @endif
</section>
