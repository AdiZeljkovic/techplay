<?php

namespace App\Filament\Resources\CommentResource\Pages;

use App\Filament\Concerns\OpensOneRecord;
use App\Filament\Resources\CommentResource;
use App\Models\Comment;
use Filament\Resources\Pages\EditRecord;

class EditComment extends EditRecord
{
    use OpensOneRecord;

    protected static string $resource = CommentResource::class;

    protected function siteUrl(): ?string
    {
        /** @var Comment $comment */
        $comment = $this->getRecord();

        return CommentResource::siteUrl($comment);
    }

    protected function loss(): string
    {
        return 'The comment goes, and the answers to it with it. Hiding it as spam takes it off the site and keeps it here.';
    }
}
