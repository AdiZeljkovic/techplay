{{--
    A section or a page as Google prints it, while its wording is being typed.
    The placeholders are filled the way PageSeo::words() fills them on the site.
--}}
@php
    $record = $getRecord();
    $address = $record instanceof \App\Models\Category ? $record->seoPagePath() : $record?->page_path;
@endphp
<div
    class="tp-serp"
    x-data="{
        words(text) {
            return (text ?? '').toString().trim().replace(/\s+/g, ' ')
                .replaceAll(@js(\App\Models\PageSeo::GAMES), @js(\App\Models\PageSeo::gamesInWords()))
                .replaceAll(@js(\App\Models\PageSeo::YEAR), @js(\App\Models\PageSeo::year()))
        },
        get address() { return (@js($address) ?? this.words($wire.data?.page_path)).split('/').filter(Boolean).join(' › ') },
    }"
>
    <div class="tp-serp__card">
        <div class="tp-serp__site">
            <img src="{{ asset('favicon.ico') }}" alt="" width="18" height="18">
            <span>TechPlay<small x-text="'techplay.gg' + (address ? ' › ' + address : '')"></small></span>
        </div>
        <p class="tp-serp__title" x-text="words($wire.data?.[@js($titleField)]) || 'The title written into the page'"></p>
        <p class="tp-serp__text" x-text="words($wire.data?.[@js($descriptionField)]) || 'The description written into the page.'"></p>
    </div>
</div>
