<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Which game pages Google may index
    |--------------------------------------------------------------------------
    |
    | 'sought'  only the games people look for: Game::scopeSought()
    | 'all'     every game with a description: Game::scopeIndexable()
    |
    | Google's clicks fell from 95 a day to 2 on 17 and 18 August 2026, with the
    | August spam update, and stayed there. Three hundred thousand pages holding
    | little more than an imported description are the likeliest reason, so until
    | the catalogue is filled in Google is shown the part of it that is worth
    | showing. Bing, and everybody else, is still offered all of it.
    |
    | Set it to 'all' once the catalogue deserves it, then run
    | `php artisan config:cache` and `php artisan sitemap:generate`. A game page
    | follows within ten minutes, plus whatever nginx and Cloudflare hold.
    |
    */

    'google_games' => 'sought',

];
