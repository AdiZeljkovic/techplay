<?php

namespace App\Observers;

use App\Models\SiteSetting;
use App\Services\RevalidationService;
use Illuminate\Support\Facades\Cache;

class SiteSettingObserver
{
    /** The pages that print a setting in their text. Every other page carries the footer and follows when its copy runs out. */
    private const PAGES = ['/', '/about', '/contact', '/impressum', '/marketing', '/rating-system', '/privacy', '/terms', '/cookies', '/shop', '/help', '/robots.txt'];

    public function saved(SiteSetting $siteSetting): void
    {
        $this->tellTheSite();
    }

    public function deleted(SiteSetting $siteSetting): void
    {
        $this->tellTheSite();
    }

    /**
     * Our own copy goes first, or the site would fetch the old values again.
     *
     * The site is told once, after the response: the Settings page writes one
     * row per field, and a dozen calls in the middle of a save would each wait
     * for the one before.
     */
    private function tellTheSite(): void
    {
        Cache::forget('settings.all');

        defer(fn () => app(RevalidationService::class)->revalidatePaths(self::PAGES, ['settings']), 'site-settings');
    }
}
