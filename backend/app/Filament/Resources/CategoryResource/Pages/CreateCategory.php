<?php

namespace App\Filament\Resources\CategoryResource\Pages;

use App\Filament\Resources\CategoryResource;
use App\Models\Category;
use App\Models\PageSeo;
use Filament\Resources\Pages\CreateRecord;

class CreateCategory extends CreateRecord
{
    protected static string $resource = CategoryResource::class;

    /**
     * Same split as EditCategory: the SEO boxes write to `page_seo`, so they
     * are lifted out of the payload before the category is created and written
     * afterwards, once the slug and type exist to build the path from.
     *
     * @var array<string, mixed>
     */
    protected array $seo = [];

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        foreach (['title', 'description', 'canonical', 'noindex'] as $field) {
            $key = 'page_seo_'.$field;

            if (array_key_exists($key, $data)) {
                $this->seo[$field] = $data[$key];
                unset($data[$key]);
            }
        }

        // Under its section, as every other one is: the section's own list
        // gathers its categories by this.
        $data['parent_id'] = Category::where('slug', $data['type'])->value('id');

        return $data;
    }

    protected function afterCreate(): void
    {
        $path = $this->getRecord()->seoPagePath();

        // Nothing typed, no row: the page then uses the wording in the route,
        // which is what an empty row would do.
        if ($path === null || array_filter($this->seo) === []) {
            return;
        }

        PageSeo::updateOrCreate(
            ['page_path' => $path],
            [
                'page_name' => $this->getRecord()->name,
                'meta_title' => $this->seo['title'] ?? null,
                'meta_description' => $this->seo['description'] ?? null,
                'canonical_url' => $this->seo['canonical'] ?? null,
                'is_noindex' => (bool) ($this->seo['noindex'] ?? false),
            ],
        );

        PageSeo::forgetCache($path);
    }
}
