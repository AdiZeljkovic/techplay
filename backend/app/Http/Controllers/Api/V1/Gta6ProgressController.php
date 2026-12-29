<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Gta6\LeonidaMap;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * What a member has found in GTA 6, kept on their account.
 *
 * The pages send only what changed and get the whole list back. A phone and a
 * computer that each ticked something while apart therefore both end up with
 * both, and neither overwrites the other.
 */
class Gta6ProgressController extends Controller
{
    use ApiResponse;

    /** The map has about 11,000 spots; the ceiling only stops a runaway client. */
    private const CEILING = 20000;

    private const SHAPE = '/^(p|vehicles|weapons):[A-Za-z0-9._:-]{1,100}$/';

    public function __construct(private readonly LeonidaMap $map) {}

    public function show(Request $request): JsonResponse
    {
        return $this->success($this->progress($request->user()->id));
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'add' => ['sometimes', 'array', 'max:12000'],
            'add.*' => ['string', 'regex:'.self::SHAPE],
            'remove' => ['sometimes', 'array', 'max:12000'],
            'remove.*' => ['string', 'regex:'.self::SHAPE],
        ]);
        $id = $request->user()->id;
        $add = array_values(array_unique($data['add'] ?? []));

        abort_if(
            DB::table('gta6_marks')->where('user_id', $id)->count() + count($add) > self::CEILING,
            422,
            'That is more than the map holds.',
        );

        DB::transaction(function () use ($id, $add, $data) {
            foreach (array_chunk($data['remove'] ?? [], 500) as $part) {
                DB::table('gta6_marks')->where('user_id', $id)->whereIn('mark', $part)->delete();
            }

            foreach (array_chunk($add, 500) as $part) {
                DB::table('gta6_marks')->insertOrIgnore(array_map(
                    fn (string $mark) => ['user_id' => $id, 'mark' => $mark, 'created_at' => now()],
                    $part,
                ));
            }
        });

        return $this->success($this->progress($id));
    }

    /**
     * The marks, and how many of each kind the map's ones are. The hub prints
     * the tally and never loads the eleven thousand spots to count them.
     *
     * @return array{done: list<string>, kinds: object}
     */
    private function progress(int $userId): array
    {
        $done = DB::table('gta6_marks')->where('user_id', $userId)->orderBy('mark')->pluck('mark')->all();
        $spots = array_filter($done, fn (string $mark) => str_starts_with($mark, 'p:'));
        $kinds = [];

        if ($spots) {
            // A spot is a row, not an object: its key, then its kind.
            $kindOf = array_column($this->map->all()['spots'], 1, 0);

            foreach ($spots as $mark) {
                if ($kind = $kindOf[substr($mark, 2)] ?? null) {
                    $kinds[$kind] = ($kinds[$kind] ?? 0) + 1;
                }
            }
        }

        return ['done' => $done, 'kinds' => (object) $kinds];
    }
}
