const test = require('node:test');
const assert = require('node:assert/strict');
const { Announced } = require('../dist/services/Announced');
const { violatesFilter } = require('../dist/handlers/events');
const { clip, until } = require('../dist/text');

const NOW = Date.parse('2026-12-29T12:00:00Z');
const hoursAgo = (h) => new Date(NOW - h * 3600_000).toISOString();
const piece = (id, slug, h = 1) => ({ id, slug, published_at: hoursAgo(h) });
const slugs = (items) => items.map(i => i.slug);

test('a draft older than the last article is still announced when it goes out', () => {
    const seen = new Announced(['tuesday']);
    // Drafted first, published last: the lower id is the news.
    assert.deepEqual(slugs(seen.fresh([piece(700, 'wednesday'), piece(705, 'tuesday', 20)], NOW)), ['wednesday']);
});

test('the first look at a section announces nothing', () => {
    const seen = new Announced();
    const items = [piece(2, 'b'), piece(1, 'a')];
    seen.arm(items);
    assert.deepEqual(seen.fresh(items, NOW), []);
});

test('the number the previous version saved is carried over', () => {
    const seen = new Announced(10);
    const items = [piece(11, 'published-during-the-restart'), piece(10, 'old', 3)];
    seen.arm(items);
    assert.deepEqual(slugs(seen.fresh(items, NOW)), ['published-during-the-restart']);
});

test('an old piece put back up is not news', () => {
    const seen = new Announced([]);
    assert.deepEqual(seen.fresh([piece(3, 'from-march', 24 * 200)], NOW), []);
    assert.equal(seen.has('from-march'), true);
});

test('several at once go out oldest first', () => {
    const seen = new Announced([]);
    assert.deepEqual(slugs(seen.fresh([piece(1, 'newer', 1), piece(2, 'older', 5)], NOW)), ['older', 'newer']);
});

test('one that did not post is tried again', () => {
    const seen = new Announced([]);
    seen.remember('a');
    seen.forget('a');
    assert.deepEqual(slugs(seen.fresh([piece(1, 'a')], NOW)), ['a']);
});

test('the filter leaves games and our own invite alone', () => {
    for (const fine of ['SWAT 4 still holds up', 'RollerCoaster Tycoon', 'join us https://discord.gg/wPQG9gUMXH']) {
        assert.equal(violatesFilter(fine), false, fine);
    }
    for (const bad of ['https://discord.gg/abc123', 'https://discord.com/invite/abc123', 'free nitro here',
        'discord.gg/wPQG9gUMXH and discord.gg/abc123']) {
        assert.equal(violatesFilter(bad), true, bad);
    }
});

test('text fits, and an unknown date is not printed', () => {
    assert.equal(clip('<p>one  two</p>', 20), 'one two');
    assert.equal(clip('abcdef', 4), 'abc…');
    assert.equal(clip(null, 4), '');
    assert.equal(until('2026-12-29T12:00:00Z'), '<t:1798545600:R>');
    assert.equal(until(undefined), null);
});
