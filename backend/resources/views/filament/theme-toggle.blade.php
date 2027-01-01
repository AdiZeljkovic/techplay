{{--
    Light and dark, both in sight. Filament keeps its switch in the avatar's
    menu; this speaks to the same store and the same localStorage key.
--}}
<div class="tp-theme" x-data role="group" aria-label="Theme">
    @foreach (['light' => 'heroicon-o-sun', 'dark' => 'heroicon-o-moon'] as $theme => $icon)
        <button
            type="button"
            class="tp-theme__way"
            aria-label="{{ ucfirst($theme) }} theme"
            title="{{ ucfirst($theme) }} theme"
            x-on:click="$dispatch('theme-changed', '{{ $theme }}')"
            x-bind:aria-pressed="$store.theme === '{{ $theme }}' ? 'true' : 'false'"
        >
            <x-filament::icon :icon="$icon" />
        </button>
    @endforeach
</div>
