<?php

namespace App\Http\Controllers\Admin;

use App\Filament\Components\Desk;
use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Guide;
use App\Models\PieceDraft;
use App\Services\PiecePreview;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** The writing screen's two routes of its own. Both stand behind the panel's login. */
class WritingController extends Controller
{
    /** Keeps what is in the form. Called every few seconds by resources/views/filament/keep-draft.blade.php. */
    public function keep(Request $request): JsonResponse
    {
        $sent = $request->validate([
            'token' => ['required', 'string', 'size:40', 'alpha_num'],
            'kind' => ['required', Rule::in(array_keys(Desk::all()))],
            'piece' => ['nullable', 'integer'],
            'state' => ['required', 'string', 'json', 'max:6000000'],
        ]);

        $piece = isset($sent['piece']) ? (int) $sent['piece'] : null;
        $resource = Desk::all()[$sent['kind']]['resource'];
        $record = match (true) {
            $piece === null => null,
            $sent['kind'] === 'guides' => Guide::findOrFail($piece),
            default => Article::findOrFail($piece),
        };

        abort_unless($record ? $resource::canEdit($record) : $resource::canCreate(), 403);

        if (PieceDraft::isClosed($sent['token'])) {
            return response()->json(['kept' => null]);
        }

        $state = json_decode($sent['state'], true);

        if (! is_array($state['data'] ?? null) || ($record === null && ! $this->hasWords($state['data']))) {
            return response()->json(['kept' => null]);
        }

        $draft = PieceDraft::query()->firstOrNew(['token' => $sent['token']]);

        abort_if($draft->exists && $draft->user_id !== $request->user()->id, 403);

        $draft->fill([
            'user_id' => $request->user()->id,
            'kind' => $sent['kind'],
            'piece_id' => $piece,
            'title' => Str::limit(trim((string) ($state['data']['title'] ?? '')), 250, '') ?: null,
            'state' => $state,
        ]);
        // Moved even when nothing changed, so "kept at" is when it was last looked after.
        $draft->updated_at = now();
        $draft->save();

        return response()->json(['kept' => now()->format('H:i')]);
    }

    /** The real page in a frame, as wide as a screen or as a phone. */
    public function preview(string $key): View
    {
        $kept = PiecePreview::get($key);

        return view('filament.preview', [
            'page' => $kept ? config('app.site_url').'/preview/'.$key : null,
            'title' => $kept['state']['title'] ?? null,
            'kind' => $kept ? Desk::all()[$kept['kind']]['name'] : null,
        ]);
    }

    /** A screen that was only opened is not a draft. */
    private function hasWords(array $data): bool
    {
        if (filled($data['title'] ?? null) || filled($data['excerpt'] ?? null)) {
            return true;
        }

        $text = $data['content'] ?? null;

        return is_string($text)
            ? trim(strip_tags($text)) !== ''
            : (bool) preg_match('/"text":"[^"]|"type":"image"/', (string) json_encode($text));
    }
}
