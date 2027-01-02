<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Support\Shot;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * The admin's lists drew the uploads themselves, megabytes for boxes 96 pixels
 * wide. Each picture is now asked for at the size it is drawn at, and nothing
 * that is not ours is ever sent to our own resizer.
 */
class AdminPicturesAreSmallTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['app.frontend_url' => 'https://site.test']);
    }

    public function test_an_upload_goes_through_the_sites_resizer(): void
    {
        $full = 'https://api-beta.techplay.gg/storage/media/a b.jpg';

        $this->assertSame(
            'https://site.test/_next/image?url='.urlencode($full).'&w=256&q=75',
            Shot::cut($full, 256),
        );
    }

    public function test_a_path_on_the_disk_means_the_same_as_its_address(): void
    {
        $url = Storage::disk('public')->url('guides/cover.png');

        $this->assertSame(Shot::cut($url, 384), Shot::cut('guides/cover.png', 384));
        $this->assertSame(Shot::cut($url, 384), (new Media(['path' => 'guides/cover.png']))->thumb_url);
    }

    public function test_a_store_is_asked_for_a_smaller_picture(): void
    {
        $this->assertSame(
            'https://store-images.s-microsoft.com/image/apps.1?q=80&w=256',
            Shot::cut('https://store-images.s-microsoft.com/image/apps.1?w=3840', 256),
        );
        $this->assertSame(
            'https://image.api.playstation.com/vulcan/x.png?w=640',
            Shot::cut('https://image.api.playstation.com/vulcan/x.png', 640),
        );
        $this->assertStringContainsString(
            '/t_screenshot_med/',
            Shot::cut('https://images.igdb.com/igdb/image/upload/t_1080p/x.jpg', 256),
        );
    }

    public function test_everything_else_is_left_alone(): void
    {
        foreach ([
            'https://elsewhere.test/storage/x.jpg',
            'https://cdn.mobygames.com/covers/1.jpg',
            'https://api-beta.techplay.gg/storage/media/logo.svg',
        ] as $address) {
            $this->assertSame($address, Shot::cut($address, 256));
        }

        $this->assertNull(Shot::cut(null, 256));
        $this->assertNull(Shot::cut('', 256));
    }
}
