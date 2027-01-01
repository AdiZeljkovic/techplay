<?php

namespace Tests\Feature;

use App\Filament\Components\ArticleEditorFields;
use App\Services\OwnLinks;
use App\Services\SeoCheck;
use App\Support\Copy;
use Tests\TestCase;

/** What the SEO section says about a piece, tested as data. */
class SeoCheckTest extends TestCase
{
    /** A piece with nothing wrong in it. @return array<string, mixed> */
    private function piece(array $with = []): array
    {
        return [
            'title' => 'GTA 6 release date moves to March for PC players',
            'slug' => 'gta-6-release-date-moves-to-march-for-pc-players',
            'excerpt' => 'Rockstar has moved the GTA 6 release date on PC to March 2027. Console players are not affected, and preorders stay valid.',
            'content' => '<p>The GTA VI release date on PC is now March 2027.</p><h2>Why it moved</h2><p>'.str_repeat('word ', 260).'</p><h3>Detail</h3><p><a href="https://techplay.gg/games/grand-theft-auto-vi">The game</a>, <a href="https://www.rockstargames.com/newswire">Rockstar</a></p>',
            'focus_keyword' => 'gta 6 release date',
            'featured_image_url' => 'articles/a.webp',
            'featured_image_alt' => 'Lucia and Jason on a beach',
            'cover_width' => 1600,
            'rivals' => 0,
            ...$with,
        ];
    }

    /** @return array{id: string, tone: string, label: string, hint: string|null} */
    private function check(string $id, array $with): array
    {
        return collect(SeoCheck::run($this->piece($with))['checks'])->firstWhere('id', $id) ?? [];
    }

    public function test_a_piece_in_order_has_full_marks(): void
    {
        $result = SeoCheck::run($this->piece());

        $this->assertSame([], collect($result['checks'])->where('tone', '!=', 'good')->values()->all());
        $this->assertSame(100, $result['score']);
    }

    public function test_an_empty_form_has_not_started(): void
    {
        $this->assertFalse(SeoCheck::run([])['started']);
        $this->assertTrue(SeoCheck::run(['title' => 'Something'])['started']);
    }

    /** The one on the site on 1 January 2027, and what it was cut from. */
    public function test_a_search_title_cut_from_the_headline_gives_way_to_the_headline(): void
    {
        $headline = 'Johnny Depp is reportedly returning as Jack Sparrow in Pirates of the Caribbean 6';

        $this->assertSame($headline, SeoCheck::title($headline, 'Johnny Depp is reportedly returning as Jack Sparrow in'));
        $this->assertSame($headline, SeoCheck::title($headline, ''));
        $this->assertSame('Johnny Depp back for Pirates 6', SeoCheck::title($headline, 'Johnny Depp back for Pirates 6'));
        $this->assertSame('warn', $this->check('title', ['title' => $headline])['tone']);
    }

    public function test_the_standfirst_stands_in_for_a_description_that_is_missing_or_cut(): void
    {
        $whole = 'The studio used his likeness without permission for one of the supporting characters.';

        $this->assertSame($whole, SeoCheck::description($whole, null));
        $this->assertSame($whole, SeoCheck::description($whole, 'The studio used his likeness without permission for one of the supporting'));
        $this->assertSame('Another line.', SeoCheck::description($whole, 'Another line.'));
        $this->assertStringContainsString('middle of a sentence', $this->check('description', ['excerpt' => str_repeat('a word ', 15).'and then the'])['label']);
    }

    public function test_the_phrase_is_looked_for_where_it_counts(): void
    {
        $missing = ['title' => 'Rockstar moves the PC version to March of next year', 'slug' => 'rockstar-moves-pc', 'excerpt' => str_repeat('Nothing about it here. ', 6), 'content' => '<p>Nothing.</p>'];

        foreach (['phrase_title' => 'bad', 'phrase_address' => 'warn', 'phrase_description' => 'warn', 'phrase_opening' => 'warn'] as $id => $tone) {
            $this->assertSame($tone, $this->check($id, $missing)['tone'], $id);
        }

        $this->assertSame('warn', $this->check('phrase_title', ['title' => 'Rockstar confirms what everybody was afraid of this whole time: the GTA 6 release date moves'])['tone']);
        $this->assertTrue(SeoCheck::has('Grand Theft Auto VI review', 'grand theft auto 6'), 'roman numerals are digits');
        $this->assertTrue(SeoCheck::has('Alan Wake’s future', 'alan wakes'), 'an apostrophe does not split a word');
        $this->assertFalse(SeoCheck::has('Gamer rights', 'game'));
    }

    public function test_a_phrase_many_pieces_share_is_called_out(): void
    {
        $this->assertStringContainsString('12 other pieces', $this->check('phrase', ['rivals' => 12])['label']);
        $this->assertStringContainsString('too broad', $this->check('phrase', ['rivals' => 12, 'focus_keyword' => 'gta'])['label']);

        $main = ['title' => 'GTA 6 release date: all we know', 'linked' => false];
        $this->assertStringContainsString($main['title'], $this->check('phrase', ['rivals' => 1, 'main' => $main])['hint']);
        $this->assertSame('warn', $this->check('phrase', ['rivals' => 1, 'main' => $main])['tone']);

        // Two ways out: lead to the main piece, or be it.
        $this->assertSame('good', $this->check('phrase', ['rivals' => 1, 'main' => ['linked' => true] + $main])['tone']);
        $this->assertSame('good', $this->check('phrase', ['rivals' => 1, 'is_main' => true])['tone']);
    }

    public function test_the_other_searches_are_looked_for_in_the_text(): void
    {
        $long = '<h2>GTA 6 release date</h2><p>GTA 6 comes to PC in March. '.str_repeat('word ', 300).'</p><p>The price is not known.</p>';

        $this->assertSame('warn', $this->check('related', ['content' => $long])['tone'], 'none written down');
        $this->assertSame('good', $this->check('related', ['content' => $long, 'related_phrases' => ['gta vi pc']])['tone']);

        $check = $this->check('related', ['content' => $long, 'related_phrases' => ['gta 6 pc', 'gta 6 price']]);
        $this->assertSame('1 of 2 other searches are answered', $check['label'], 'its words are there, but never together');
        $this->assertStringContainsString('gta 6 price', $check['hint']);

        $this->assertSame([], $this->check('related', ['content' => '<p>Short.</p>']), 'a short story answers one question');
    }

    public function test_a_story_leads_to_its_source_and_a_review_needs_none(): void
    {
        $this->assertSame('bad', $this->check('sources', ['content' => '<p>According to Bloomberg it moved. <a href="/news/x">More</a></p>'])['tone']);
        $this->assertSame('warn', $this->check('sources', ['content' => '<p>We played it.</p>'])['tone']);
        $this->assertSame('good', $this->check('sources', ['content' => '<p><a href="https://www.bloomberg.com/x">Bloomberg</a></p>'])['tone']);
        $this->assertSame([], $this->check('sources', ['kind' => 'reviews', 'content' => '<p>We played it.</p>']));
    }

    public function test_a_long_text_says_what_it_answers_and_shows_something(): void
    {
        $text = fn (string $heading): string => "<h2>{$heading}</h2><p>GTA 6 release date. ".str_repeat('word ', 520).'</p>';

        $this->assertSame('warn', $this->check('headings', ['content' => $text('Final words')])['tone']);
        $this->assertSame('good', $this->check('headings', ['content' => $text('When is the release date?')])['tone']);
        $this->assertSame('warn', $this->check('pictures', ['content' => $text('x')])['tone']);
        $this->assertSame('good', $this->check('pictures', ['content' => $text('x').'<iframe src="https://www.youtube.com/embed/x"></iframe>'])['tone']);
    }

    public function test_without_a_phrase_the_rest_is_still_checked_once(): void
    {
        $result = SeoCheck::run($this->piece(['focus_keyword' => '']));

        $this->assertSame(['phrase'], collect($result['checks'])->where('tone', '!=', 'good')->pluck('id')->all());
        $this->assertLessThan(75, $result['score']);
    }

    public function test_text_structure_links_and_pictures(): void
    {
        $long = '<p>GTA 6 release date. '.str_repeat('word ', 400).'</p>';

        $this->assertSame('bad', $this->check('headings', ['content' => $long])['tone']);
        $this->assertSame('warn', $this->check('headings', ['content' => '<h3>Third first</h3>'.$long])['tone']);
        $this->assertSame('good', $this->check('headings', ['content' => '<p>Short.</p>'])['tone']);

        $this->assertSame('bad', $this->check('links', ['content' => $long.'<a href="https://example.com/games/x">x</a>'])['tone']);
        $this->assertSame('good', $this->check('links', ['content' => $long.'<a href="/games/x">x</a>'])['tone']);

        $this->assertStringContainsString('A picture', $this->check('pictures', ['content' => '<p>Text.</p><img src="a.jpg"><img src="b.jpg" alt="Lucia">'])['label']);
        $this->assertSame('good', $this->check('pictures', ['content' => '<p>Text.</p><img src="b.jpg" alt="Lucia">'])['tone']);
        $this->assertSame([], $this->check('pictures', ['content' => '<p>Text.</p>']));
    }

    public function test_the_cover_is_wide_enough_for_discover_and_described(): void
    {
        $this->assertSame('bad', $this->check('cover', ['featured_image_url' => null])['tone']);
        $this->assertStringContainsString('739 pixels', $this->check('cover', ['cover_width' => 739])['label']);
        $this->assertStringContainsString('alt text', $this->check('cover', ['featured_image_alt' => ''])['label']);
        // Guides keep no alt text, and a picture from elsewhere has no known size.
        $this->assertSame('good', $this->check('cover', ['featured_image_alt' => '', 'takes_alt' => false, 'cover_width' => null])['tone']);
    }

    public function test_a_hidden_page_says_so(): void
    {
        $this->assertSame('bad', $this->check('hidden', ['is_noindex' => true])['tone']);
    }

    public function test_a_link_goes_on_the_first_mention_outside_headings_and_links(): void
    {
        $html = '<h2>Sea of Stars</h2><p><a href="/x">Sea of Stars</a> is out. Sea of Stars is free.</p>';

        $this->assertSame(
            '<h2>Sea of Stars</h2><p><a href="/x">Sea of Stars</a> is out. <a href="https://techplay.gg/games/sea-of-stars">Sea of Stars</a> is free.</p>',
            OwnLinks::place($html, 'Sea of Stars', 'https://techplay.gg/games/sea-of-stars', 'Sea of Stars'),
        );

        // The sequel is another game, and an apostrophe is written two ways.
        $this->assertStringEndsWith('<p>Read more: <a href="/w">The Witcher</a></p>', OwnLinks::place('<p>The Witcher 4 is coming.</p>', 'The Witcher', '/w', 'The Witcher'));
        $this->assertSame('<p><a href="/b">Baldur’s Gate</a> again.</p>', OwnLinks::place('<p>Baldur’s Gate again.</p>', "Baldur's Gate", '/b', "Baldur's Gate"));
    }

    public function test_an_address_ends_on_a_whole_word(): void
    {
        $slug = ArticleEditorFields::slug('Johnny Depp is reportedly returning as Jack Sparrow in Pirates of the Caribbean 6, but in a smaller role');

        $this->assertLessThanOrEqual(75, strlen($slug));
        $this->assertSame('johnny-depp-is-reportedly-returning-as-jack-sparrow-in-pirates-of-the', $slug);
        $this->assertSame('a-short-one', ArticleEditorFields::slug('A short one'));
    }

    public function test_words_are_counted_across_tags_and_our_own_alphabet(): void
    {
        $this->assertSame(3, Copy::words('<p>ovo je riječ</p>'));
        $this->assertSame(5, Copy::words('<h2>Naslov</h2><p>još jedna čista rečenica</p>'));
        $this->assertSame(0, Copy::words(''));
    }
}
