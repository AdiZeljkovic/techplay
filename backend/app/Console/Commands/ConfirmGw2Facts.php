<?php

namespace App\Console\Commands;

use App\Models\Gw2Achievement;
use App\Models\Gw2Event;
use App\Models\Gw2Guide;
use App\Models\Gw2Rule;
use App\Models\Gw2Source;
use App\Services\Gw2\WikiPages;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Record that somebody checked a Guild Wars 2 claim.
 *
 * The admin screens that used to do this went in January 2027. The checks could
 * not go with them: a boss time, a wiki link and an achievement's place in the
 * advisor all wait for a confirmation before a reader sees them, and a bare
 * `update` in tinker would confirm a wiki page that is a maintenance notice.
 *
 * Nothing is written without `--yes`. The first run says what would be confirmed
 * — for a source, what the wiki calls that page — and the second confirms it.
 */
class ConfirmGw2Facts extends Command
{
    private const MODELS = [
        'source' => Gw2Source::class,
        'guide' => Gw2Guide::class,
        'rule' => Gw2Rule::class,
        'event' => Gw2Event::class,
        'achievement' => Gw2Achievement::class,
    ];

    protected $signature = 'gw2:confirm
        {what : source, guide, rule, event or achievement}
        {ids* : The rows, by id}
        {--by= : Who answers for a guide or a rule, if nobody does yet}
        {--where= : Where an event was checked, e.g. "In game, 2027-01-04"}
        {--exclude : For achievements: reviewed, and not for the advisor}
        {--yes : Write it. Without this the command only says what it would do}';

    protected $description = 'Confirm Guild Wars 2 sources, guides, rules, events or achievements';

    public function handle(WikiPages $wiki): int
    {
        $what = (string) $this->argument('what');
        $model = self::MODELS[$what] ?? null;

        if ($model === null) {
            $this->error('Confirm what? One of: '.implode(', ', array_keys(self::MODELS)).'.');

            return self::FAILURE;
        }

        // A time nobody can trace back is the thing this field exists to prevent.
        if ($what === 'event' && blank($this->option('where'))) {
            $this->error('Say where the time was checked: --where="In game, '.now()->toDateString().'".');

            return self::FAILURE;
        }

        $ids = array_values(array_unique(array_map('intval', (array) $this->argument('ids'))));
        $rows = $model::query()->whereIn('id', $ids)->get();
        $missing = array_diff($ids, $rows->modelKeys());

        if ($missing !== []) {
            $this->error("No {$what} with id ".implode(', ', $missing).'. Nothing was changed.');

            return self::FAILURE;
        }

        $refused = match ($what) {
            'source' => $this->sources($rows, $wiki),
            'guide', 'rule' => $this->reviews($rows),
            'event' => $this->events($rows),
            'achievement' => $this->achievements($rows),
        };

        if (! $this->option('yes')) {
            $this->comment('Nothing was written. Run it again with --yes to confirm.');
        }

        return $refused === 0 ? self::SUCCESS : self::FAILURE;
    }

    /**
     * A wiki page is confirmed by the title it gives itself: a URL made from a
     * slug can land on a disambiguation page, and only the title shows it.
     */
    private function sources(Collection $rows, WikiPages $wiki): int
    {
        $refused = 0;

        foreach ($rows as $source) {
            $page = $wiki->title($source->url);

            if (! $page['ok']) {
                $refused++;
                $this->warn("{$source->id} {$source->label}: not confirmed. {$page['reason']}");

                continue;
            }

            $this->line("{$source->id} {$source->label}: the wiki calls this page \"{$page['title']}\"");

            $this->write($source, [
                'checked_at' => now(),
                'notes' => trim(($source->notes ? $source->notes."\n" : '').'Checked '.now()->toDateString().': the page is "'.$page['title'].'".'),
            ]);
        }

        return $refused;
    }

    /** Who read it, when, and against which build of the game. */
    private function reviews(Collection $rows): int
    {
        $build = DB::table('gw2_catalog_meta')->where('endpoint', 'items')->value('build_id');

        foreach ($rows as $row) {
            $unchecked = Gw2Source::query()
                ->whereIn('id', array_map('intval', (array) ($row->source_ids ?? [])))
                ->whereNull('checked_at')
                ->pluck('label');

            $this->line("{$row->id} ".$row->title.': read against '.($build ? "build {$build}" : 'an unknown build')
                .($unchecked->isEmpty() ? '' : '. Sources nobody has checked: '.$unchecked->implode('; ')));

            $this->write($row, [
                'reviewed_at' => now(),
                'game_build' => $build ? (int) $build : $row->game_build,
                'owner' => $row->owner ?: $this->option('by'),
            ]);
        }

        return 0;
    }

    /** Confirming a spawn time is what publishes it. */
    private function events(Collection $rows): int
    {
        foreach ($rows as $event) {
            $this->line("{$event->id} {$event->name}: shown to readers, checked {$this->option('where')}");

            $this->write($event, [
                'verified_at' => now(),
                'verified_source' => $this->option('where'),
                'is_published' => true,
            ]);
        }

        return 0;
    }

    private function achievements(Collection $rows): int
    {
        $eligible = ! $this->option('exclude');

        foreach ($rows as $achievement) {
            $this->line("{$achievement->id} {$achievement->name}: ".($eligible ? 'the advisor may suggest it' : 'kept out of the advisor'));
            $this->write($achievement, ['advisor_eligible' => $eligible, 'reviewed_at' => now()]);
        }

        return 0;
    }

    private function write($row, array $values): void
    {
        if ($this->option('yes')) {
            $row->update($values);
        }
    }
}
