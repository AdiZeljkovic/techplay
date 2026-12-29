<?php

/*
 * What each page says about itself in a search result.
 *
 * Read by PageSeoSeeder and by the migration that put these texts on the site
 * (2026_12_29_220000), so a fresh install and the live one say the same. An
 * editor's change in the admin panel wins over this file; the migration runs
 * once.
 *
 * The rules these were written by:
 *   - the words people type stand first, the site's name last;
 *   - a title fits in 60 characters and a description in 155, because a search
 *     result cuts the rest;
 *   - nothing the site does not do. The texts before these promised thermal
 *     testing, FPS data and a hardware lab, on pages that have none of it;
 *   - no typed year and no typed count: `{year}` and `{games}` are filled in as
 *     the page is printed (PageSeo::printed()).
 */
return [
    // The front page and the lists of everything
    '/' => ['Homepage', 'TechPlay: Gaming News, Reviews and Your Game Library', 'Gaming news, reviews and release dates, plus one free library for the games you own on Steam, PlayStation, Xbox, GOG and Epic.'],
    '/latest' => ['The Feed', 'Latest Gaming News, Reviews and Guides | TechPlay', 'Everything TechPlay publishes, newest first: gaming news, game reviews, hardware stories and guides in one feed.'],
    '/games' => ['Games Database', 'Video Game Database: {games} Games | TechPlay', 'Search {games} video games by platform, genre, year and score. Release dates, screenshots, trailers, system requirements and how long each game takes.'],
    '/calendar' => ['Release Calendar', 'Game Release Dates {year}: PC, PS5, Xbox, Switch | TechPlay', 'Every upcoming video game by release date. Browse new games of {year} by month, platform and genre, and get a reminder when one comes out.'],
    '/studios' => ['Game Studios', 'Game Studios: Developers and Publishers | TechPlay', 'Look up any game developer or publisher: every game it made, when it was founded, who owns it and what comes out next.'],
    '/lists' => ['Game Lists', 'Game Tier List Maker and Top 10 Lists | TechPlay', 'Make your own video game tier list, Top 10 or Top 100, and share it. Browse the rankings other players made.'],
    '/reader-reviews' => ['Reader Reviews', 'Video Game Reviews by Players | TechPlay', 'What players think of the games they finished: the newest reviews by TechPlay members, each with a score out of ten.'],
    '/backlog-advisor' => ['What to play next', 'What Game Should I Play Next? Backlog Picker | TechPlay', 'Connect Steam, PlayStation or Xbox and get three games to play tonight, picked from your backlog and matched to the genres you finish. Free.'],
    '/shop' => ['Shop', 'TechPlay Shop: Official Merch', 'The home of official TechPlay merch. New pieces appear here first, and we announce them on our Discord.'],

    // News
    '/news' => ['News (Parent Category)', 'Gaming News: PC, PS5, Xbox and Nintendo | TechPlay', 'The latest video game news: announcements, release dates, updates and industry stories for PC, PlayStation, Xbox and Nintendo Switch.'],
    '/news/gaming' => ['News: Gaming', 'Video Game News and Announcements | TechPlay', 'New games, trailers, release dates and updates: the video game stories worth knowing about, as they happen.'],
    '/news/pc' => ['News: PC', 'PC Gaming News: Steam, Epic and GOG | TechPlay', 'PC gaming news: new releases on Steam, Epic and GOG, sales, patches and system requirements.'],
    '/news/consoles' => ['News: Consoles', 'Console News: PS5, Xbox and Nintendo Switch 2 | TechPlay', 'News for PlayStation 5, Xbox Series X|S and Nintendo Switch players: exclusives, system updates, prices and new hardware.'],
    '/news/movies-tv' => ['News: Movies & TV', 'Video Game Movies and TV Shows: News | TechPlay', 'News about films and series made from video games: casting, trailers, release dates and what the studios have planned.'],
    '/news/industry' => ['News: Industry', 'Game Industry News: Studios, Deals, Layoffs | TechPlay', 'What happens behind the games: studio closures and layoffs, acquisitions, sales figures and the business of publishers.'],
    '/news/e-sport' => ['News: E-sport', 'Esports News: Tournaments, Teams, Players | TechPlay', 'Esports news on tournaments, teams and players, from Counter-Strike and League of Legends to the Olympic Games.'],
    '/news/opinions' => ['News: Opinions', 'Gaming Opinions and Editorials | TechPlay', 'Opinion pieces from the TechPlay team on games, the people who make them and where the industry is heading.'],
    '/news/interviews' => ['News: Interviews', 'Game Developer Interviews | TechPlay', 'Conversations with the people who make games, from the creators of Scorn and Scars Above to independent studios in the Balkans.'],

    // Reviews
    '/reviews' => ['Reviews (Parent Category)', 'Game Reviews and Scores | TechPlay', 'Video game reviews with a score from 1 to 10 and the reasons behind it. Big releases and indie games on PC, PlayStation, Xbox and Switch.'],
    '/reviews/latest' => ['Reviews: Latest', 'Latest Game Reviews | TechPlay', 'Our newest video game reviews, each with a score from 1 to 10 and the reasons behind it.'],
    '/reviews/aaa-titles' => ['Reviews: AAA Titles', 'AAA Game Reviews: The Big Releases | TechPlay', 'Reviews of the biggest games of the year, from Grand Theft Auto VI to Call of Duty, with a score and the reasons behind it.'],
    '/reviews/indie-gems' => ['Reviews: Indie Gems', 'Indie Game Reviews and Hidden Gems | TechPlay', 'Reviews of indie games: small teams, strange ideas and hidden gems, with a score and an honest answer on what is worth your time.'],
    '/reviews/editors-choice' => ['Reviews: Editor\'s Choice', 'Editor\'s Choice: The Best Games We Reviewed | TechPlay', 'The games our editors would hand to a friend first. Read why each one earned Editor\'s Choice.'],
    '/reviews/retro' => ['Reviews: Retro', 'Retro Game Reviews | TechPlay', 'Classic games played again today: what still works, what has aged and which version to play.'],

    // Hardware
    '/hardware' => ['Hardware/Tech (Parent Category)', 'Tech and Hardware News and Reviews | TechPlay', 'Technology news and hardware reviews: AI, Windows, phones, graphics cards, processors, handhelds and the machines games run on.'],
    '/hardware/news' => ['Tech: Tech News', 'Tech News: AI, Windows, Phones and Hardware | TechPlay', 'Technology news in plain words: AI, Google, Apple and Microsoft, new phones, chips and graphics cards, and online security.'],
    '/hardware/reviews' => ['Tech: Reviews', 'Tech Reviews: Phones, Tablets, Monitors | TechPlay', 'Reviews of the devices we play and work on: phones, tablets, monitors and laptops, with what we liked and what we did not.'],
    '/hardware/benchmarks' => ['Tech: Benchmarks', 'GPU and CPU Benchmarks | TechPlay', 'Benchmarks of graphics cards, processors and gaming devices from the TechPlay team.'],
    '/hardware/guides' => ['Tech: Guides', 'PC Hardware and Buying Guides | TechPlay', 'Guides to choosing, building and setting up the hardware you play on.'],

    // Guides
    '/guides' => ['Gaming Guides', 'Game Guides, Walkthroughs and Tips | TechPlay', 'Video game guides sorted by game: walkthroughs, builds, tips for beginners and answers to the parts a game never explains.'],

    // Not for an index, but a shared link still shows them
    '/login' => ['Login', 'Sign In | TechPlay', 'Sign in to your TechPlay account.', true],
    '/register' => ['Register', 'Create a Free Account | TechPlay', 'Create a free TechPlay account: one library for every store, scores, lists and release reminders.', true],
];
