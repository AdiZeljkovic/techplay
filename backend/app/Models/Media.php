<?php

namespace App\Models;

use App\Services\ImageDimensionService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    protected $fillable = [
        'title',
        'original_name',
        'path',
        'webp_path',
        'alt_text',
        'mime_type',
        'size',
        'width',
        'height',
        'collection',
        'uploaded_by',
    ];

    protected $appends = ['url', 'webp_url', 'human_size'];

    /**
     * Get the user who uploaded this media
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function getUrlAttribute(): string
    {
        return Storage::url($this->path);
    }

    public function getWebpUrlAttribute(): ?string
    {
        return $this->webp_path
            ? Storage::url($this->webp_path)
            : null;
    }

    /**
     * Get human readable file size
     */
    public function getHumanSizeAttribute(): string
    {
        $bytes = $this->size ?? 0;
        $units = ['B', 'KB', 'MB', 'GB'];

        for ($i = 0; $bytes > 1024 && $i < count($units) - 1; $i++) {
            $bytes /= 1024;
        }

        return round($bytes, $bytes < 10 && $i > 1 ? 1 : 0).' '.$units[$i];
    }

    /**
     * The name to put in front of a person.
     *
     * In order: whatever they typed as a title, then the name the file arrived
     * with, and only then the storage name — which is a ULID and tells nobody
     * anything. Every row in the library used to fall straight through to the
     * third one, because the first two were never captured.
     */
    public function getDisplayNameAttribute(): string
    {
        foreach ([$this->title, $this->original_name] as $candidate) {
            $candidate = trim((string) $candidate);

            // A title that is just the storage name is not a title.
            if ($candidate !== '' && $candidate !== pathinfo($this->path, PATHINFO_FILENAME)) {
                return pathinfo($candidate, PATHINFO_FILENAME) ?: $candidate;
            }
        }

        return pathinfo($this->path, PATHINFO_BASENAME);
    }

    /**
     * Check if this is an image
     */
    public function isImage(): bool
    {
        return str_starts_with($this->mime_type ?? '', 'image/');
    }

    /**
     * Scope to filter by collection
     */
    public function scopeCollection($query, string $collection)
    {
        return $query->where('collection', $collection);
    }

    /**
     * Scope to only get images
     */
    public function scopeImages($query)
    {
        return $query->where('mime_type', 'like', 'image/%');
    }

    /** The smaller copy where one was made; the picture itself where not. */
    public function getThumbUrlAttribute(): string
    {
        $disk = Storage::disk('public');
        $small = pathinfo($this->path, PATHINFO_DIRNAME).'/'.pathinfo($this->path, PATHINFO_FILENAME).'_medium.webp';

        return $disk->url($disk->exists($small) ? $small : $this->path);
    }

    /**
     * The picture as a row: the name it arrived with and its size in pixels.
     *
     * Storage keeps a generated name, so the one it came with is the only one
     * anybody can search for later.
     */
    public static function keep(string $path, ?string $originalName = null, ?string $alt = null, string $collection = 'default'): self
    {
        $disk = Storage::disk('public');
        $stored = $disk->exists($path);
        $size = app(ImageDimensionService::class)->measure($path);

        return self::firstOrCreate(['path' => $path], [
            'title' => $originalName ? pathinfo($originalName, PATHINFO_FILENAME) : null,
            'original_name' => $originalName,
            'alt_text' => $alt,
            'collection' => $collection,
            'mime_type' => $stored ? ($disk->mimeType($path) ?: null) : null,
            'size' => $stored ? $disk->size($path) : null,
            'width' => $size[0] ?? null,
            'height' => $size[1] ?? null,
            'uploaded_by' => auth()->id(),
        ]);
    }

    /**
     * The pieces this picture stands in, as a cover or inside the text.
     *
     * @return Collection<int, Article|Guide>
     */
    public function usedIn(): Collection
    {
        // Stored both as a path and as a whole address, so the end is what matches.
        $path = str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $this->path);

        // The category is what tells a review from a news story in the links.
        return collect([Article::query()->with('category'), Guide::query()])->flatMap(fn ($pieces) => $pieces
            ->where(fn ($query) => $query
                ->whereRaw("featured_image_url like ? escape '\\'", ['%'.$path])
                ->orWhereRaw("content like ? escape '\\'", ['%'.$path.'%']))
            ->latest('published_at')
            ->get());
    }
}
