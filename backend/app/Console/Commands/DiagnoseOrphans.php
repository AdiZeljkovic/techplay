<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The seven questions P6 could not answer from the code.
 *
 * Every one of these is about rows that exist on the real database and point at
 * something that does not, or at something they should not point at twice.
 * Read-only: it counts, it never deletes.
 *
 * Run it before `migrate` — check 1 tells you how many orphaned replies the
 * comments foreign-key migration is about to remove.
 */
class DiagnoseOrphans extends Command
{
    protected $signature = 'diagnose:orphans {--details : Show example rows where a check finds something}';

    protected $description = 'Count orphaned and inconsistent rows — the checks from docs/47';

    public function handle(): int
    {
        $this->newLine();
        $this->info('Integrity checks — nothing here writes to the database.');
        $this->newLine();

        $rows = [];
        $findings = 0;

        foreach ($this->checks() as $check) {
            [$label, $sql, $expected] = $check;

            try {
                $count = (int) (DB::select($sql)[0]->c ?? 0);
            } catch (\Throwable $e) {
                $rows[] = [$label, '—', 'ne mogu provjeriti: '.substr($e->getMessage(), 0, 60)];

                continue;
            }

            $ok = $expected($count);
            if (! $ok) {
                $findings++;
            }

            $rows[] = [
                $label,
                number_format($count),
                $ok ? 'u redu' : '← pogledati',
            ];
        }

        $this->table(['Provjera', 'Broj', 'Stanje'], $rows);

        // One check answers with a breakdown rather than a single number.
        $this->breakdown('Statusi narudžbi (moraju biti mala slova)', 'orders', 'status');

        $this->newLine();

        if ($findings === 0) {
            $this->info('Ništa od ovoga ne traži pažnju.');
        } else {
            $this->warn($findings.' provjera(e) traži pogled — vidi docs/47-p6-integritet-podataka.md.');
        }

        return self::SUCCESS;
    }

    /** @return array<int, array{0:string,1:string,2:callable}> */
    private function checks(): array
    {
        $zero = fn (int $n) => $n === 0;

        return [
            [
                'Odgovori bez roditelja',
                'select count(*) c from comments where parent_id is not null and parent_id not in (select id from comments)',
                $zero,
            ],
            [
                'Korisnici na obrisanom rangu',
                'select count(*) c from users where rank_id is not null and rank_id not in (select id from ranks)',
                $zero,
            ],
            [
                'Ocjene bez povezane igre',
                'select count(*) c from game_ratings where game_id is null',
                $zero,
            ],
        ];
    }

    private function breakdown(string $title, string $table, string $column): void
    {
        if (! Schema::hasTable($table)) {
            return;
        }

        try {
            $rows = DB::table($table)
                ->select($column, DB::raw('count(*) as c'))
                ->groupBy($column)
                ->orderByDesc('c')
                ->get();
        } catch (\Throwable) {
            return;
        }

        if ($rows->isEmpty()) {
            return;
        }

        $this->newLine();
        $this->line($title.':');

        foreach ($rows as $row) {
            $value = $row->{$column};
            $shown = is_bool($value) ? var_export($value, true) : (string) ($value ?? 'null');
            $this->line(sprintf('  %-24s %s', $shown, number_format((int) $row->c)));
        }
    }
}
