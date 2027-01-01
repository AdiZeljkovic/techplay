<?php

namespace App\Filament\Pages;

use App\Filament\Components\Desk;
use App\Models\Article;
use App\Models\Guide;
use App\Services\SeoAudit;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Livewire\Attributes\Url;

/**
 * Which published piece to mend next, and what is wrong with it.
 *
 * The score beside "Publish now" looks at one piece while it is written. This
 * looks at all of them once they are out, and puts first the ones people
 * already find: a better title on a page nobody is shown gains nothing.
 */
class SeoDesk extends Page
{
    private const PER_PAGE = 25;

    protected string $view = 'filament.pages.seo';

    protected static ?string $slug = 'seo';

    protected static ?string $title = 'SEO';

    protected static ?int $navigationSort = 70;

    #[Url]
    public string $problem = '';

    #[Url]
    public string $kind = '';

    #[Url]
    public int $at = 1;

    public static function getNavigationIcon(): ?string
    {
        return 'heroicon-o-arrow-trending-up';
    }

    public static function getNavigationGroup(): ?string
    {
        return 'Content Studio';
    }

    public static function canAccess(): bool
    {
        return auth()->user()?->can('create', Article::class) ?? false;
    }

    public function pick(string $problem): void
    {
        $this->problem = isset(SeoAudit::PROBLEMS[$problem]) ? $problem : '';
        $this->at = 1;
    }

    public function file(string $kind): void
    {
        $this->kind = isset(Desk::all()[$kind]) ? $kind : '';
        $this->at = 1;
    }

    public function turn(int $to): void
    {
        $this->at = max(1, $to);
    }

    /** Read again and still right. The date readers see does not move. */
    public function stillRight(string $key): void
    {
        $piece = $this->piece($key);

        if ($piece === null || ! auth()->user()?->can('update', $piece)) {
            return;
        }

        $piece->timestamps = false;
        $piece->forceFill(['seo_checked_at' => now()])->saveQuietly();
        SeoAudit::forget();

        Notification::make()->success()->title('Noted')->body('It comes back in a year.')->send();
    }

    /** @return array<string, mixed> */
    protected function getViewData(): array
    {
        $all = collect(SeoAudit::rows())->when($this->kind !== '', fn (Collection $rows) => $rows->where('kind', $this->kind));
        $has = fn (array $row, string $problem): bool => array_intersect(array_column($row['problems'], 'id'), SeoAudit::PROBLEMS[$problem][1]) !== [];
        $rows = ($this->problem === '' ? $all->filter(fn (array $row): bool => $row['problems'] !== []) : $all->filter(fn (array $row): bool => $has($row, $this->problem)))->values();
        $pages = max(1, (int) ceil($rows->count() / self::PER_PAGE));
        $this->at = min($this->at, $pages);

        return [
            'total' => $rows->count(),
            'pages' => $pages,
            'from' => ($this->at - 1) * self::PER_PAGE + 1,
            'chips' => collect(SeoAudit::PROBLEMS)
                ->map(fn (array $problem, string $id): array => ['name' => $problem[0], 'count' => $all->filter(fn (array $row): bool => $has($row, $id))->count()])
                ->filter(fn (array $chip, string $id): bool => $chip['count'] > 0 || $id === $this->problem),
            'kinds' => ['news' => 'News', 'reviews' => 'Reviews', 'tech' => 'Hardware', 'guides' => 'Guides'],
            'rows' => $this->open($rows->slice(($this->at - 1) * self::PER_PAGE, self::PER_PAGE)),
        ];
    }

    /** @return Collection<int, array<string, mixed>> the rows with somewhere to go */
    private function open(Collection $rows): Collection
    {
        $ids = fn (string $kind) => $rows->pluck('key')->filter(fn (string $key) => str_starts_with($key, $kind))->map(fn (string $key) => (int) substr($key, strlen($kind)));
        $pieces = Article::query()->select(['id', 'slug', 'status', 'category_id', 'featured_image_url'])->with('category:id,type')->findMany($ids('article-'))->toBase()
            ->concat(Guide::query()->select(['id', 'slug', 'status', 'featured_image_url'])->findMany($ids('guide-')))
            ->keyBy(fn (Model $piece): string => ($piece instanceof Guide ? 'guide-' : 'article-').$piece->getKey());

        return $rows->filter(fn (array $row): bool => $pieces->has($row['key']))->map(fn (array $row): array => [
            ...$row,
            'name' => Desk::of($pieces[$row['key']])['name'] ?? '',
            'image' => $pieces[$row['key']]->featured_image_url,
            'edit' => Desk::editUrl($pieces[$row['key']]),
            'site' => Desk::siteUrl($pieces[$row['key']]),
        ])->values();
    }

    private function piece(string $key): ?Model
    {
        [$kind, $id] = array_pad(explode('-', $key, 2), 2, null);

        return match ($kind) {
            'article' => Article::query()->find((int) $id),
            'guide' => Guide::query()->find((int) $id),
            default => null,
        };
    }
}
