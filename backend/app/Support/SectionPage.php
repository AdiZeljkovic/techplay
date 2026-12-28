<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;

/**
 * The pages of a section (news, reviews, hardware, guides).
 *
 * The first page is longer than the rest because it is laid out differently:
 * its top holds five stories and the grid under it three rows of four, while
 * an older page is the grid alone. One size for both left either an open row
 * on the first page or an extra one on all the others.
 *
 * Every number a client reads (last page, from, to) is worked out from the
 * two sizes, so nothing is skipped or shown twice where they meet.
 */
class SectionPage extends LengthAwarePaginator
{
    /** Four across, three rows: `Section.tsx` on the site draws them. */
    public const GRID = 12;

    /** The top of a section's first page. */
    public const TOP = 5;

    public static function of(Builder $query): self
    {
        $page = Paginator::resolveCurrentPage();
        $total = $query->toBase()->getCountForPagination();

        return new self(
            $query->offset(self::before($page))->limit(self::size($page))->get(),
            $total,
            self::size($page),
            $page,
            ['path' => Paginator::resolveCurrentPath()],
        );
    }

    public function __construct($items, $total, $perPage, $currentPage = null, array $options = [])
    {
        parent::__construct($items, $total, $perPage, $currentPage, $options);

        $this->lastPage = 1 + (int) ceil(max(0, $total - self::size(1)) / self::GRID);
    }

    public function firstItem()
    {
        return count($this->items) > 0 ? self::before($this->currentPage) + 1 : null;
    }

    private static function size(int $page): int
    {
        return $page === 1 ? self::TOP + self::GRID : self::GRID;
    }

    /** How many stories stand on the pages before this one. */
    private static function before(int $page): int
    {
        return $page === 1 ? 0 : self::TOP + ($page - 1) * self::GRID;
    }
}
