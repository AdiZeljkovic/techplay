@if ($entries->isEmpty())
    <p class="tp-clear">Nobody has earned points in this giveaway yet.</p>
@else
    <div style="overflow-x: auto">
        <table class="tp-stores">
            <thead>
                <tr>
                    <th>#</th>
                    <th>Member</th>
                    <th>Email</th>
                    <th class="tp-num">Points</th>
                    <th>Chance of winning</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($entries as $index => $entry)
                    @php($chance = $totalPool > 0 ? ($entry->total_points / $totalPool) * 100 : 0)
                    <tr>
                        <td>{{ $index + 1 }}</td>
                        <td class="tp-stores__name">{{ $entry->user->username ?? 'Unknown member' }}</td>
                        <td>{{ $entry->user->email ?? 'N/A' }}</td>
                        <td class="tp-num tp-stores__listed">{{ number_format($entry->total_points) }}</td>
                        <td>
                            <span class="tp-share">
                                <span class="tp-bar tp-tone-idle"><span style="width: {{ min($chance, 100) }}%"></span></span>
                                <span class="tp-share__n">{{ number_format($chance, 2) }}%</span>
                            </span>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>

    <p class="tp-sub">More points, better chance. Pick the winner yourself or let the draw decide.</p>
@endif
