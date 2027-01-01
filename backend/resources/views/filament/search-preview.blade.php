{{--
    The piece as Google prints it, while it is being typed.

    Everything is read from the form in the browser, so it follows the keys
    without asking the server. The type and the widths are Google's own; the
    browser cuts the line where the results page would. The rule for a search
    title that is only a cut headline is `SeoCheck::title()`.
--}}
<div
    class="tp-serp"
    x-data="{
        words(text) { return (text ?? '').toString().trim().replace(/\s+/g, ' ') },
        pick(written, own) {
            const flat = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
            written = this.words(written)
            own = this.words(own)
            return ! written || (flat(written) !== flat(own) && flat(own).startsWith(flat(written))) ? own : written
        },
        get title() { return this.pick($wire.data?.[@js($titleField)], $wire.data?.title) },
        get description() { return this.pick($wire.data?.[@js($descriptionField)], $wire.data?.excerpt) },
    }"
>
    <p class="tp-serp__name">On Google</p>
    <div class="tp-serp__card">
        <div class="tp-serp__site">
            <img src="{{ asset('favicon.ico') }}" alt="" width="18" height="18">
            <span>TechPlay<small x-text="'techplay.gg › {{ $path }}' + (words($wire.data?.slug) ? ' › ' + words($wire.data.slug) : '')"></small></span>
        </div>
        <p class="tp-serp__title" x-text="title || 'Headline'"></p>
        <p class="tp-serp__text" x-text="description || 'The standfirst, or the meta description when there is one.'"></p>
    </div>
</div>
