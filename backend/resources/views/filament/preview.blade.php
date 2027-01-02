<!DOCTYPE html>
<html lang="en" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Preview{{ $title ? ': '.$title : '' }}</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}">
    <script>
        // The panel's own switch (Filament keeps it under this name).
        try {
            var way = localStorage.getItem('filament:theme:mode') || 'dark';
            if (way === 'light' || (way === 'system' && matchMedia('(prefers-color-scheme: light)').matches)) document.documentElement.classList.remove('dark');
        } catch (e) {}
    </script>
    {{ filament()->getPanel('admin')->getTheme()->getHtml() }}
</head>
<body class="fi-body tp-pv">
    <header class="tp-pv__bar">
        <p>
            <strong>{{ $title ?: 'Preview' }}</strong>
            <span>{{ $page ? $kind.', not on the site like this yet' : 'Nothing to show' }}</span>
        </p>
        @if ($page)
            <div class="tp-theme tp-pv__ways" role="group" aria-label="Screen">
                <button type="button" class="tp-pv__way" data-way="desk" aria-pressed="true">Desktop</button>
                <button type="button" class="tp-pv__way" data-way="phone" aria-pressed="false">Phone</button>
            </div>
        @endif
    </header>

    @if ($page)
        <main class="tp-pv__room"><iframe src="{{ $page }}" title="The page as a reader sees it"></iframe></main>
        <script>
            document.querySelectorAll('.tp-pv__way').forEach(function (button) {
                button.addEventListener('click', function () {
                    document.body.classList.toggle('is-phone', button.dataset.way === 'phone');
                    document.querySelectorAll('.tp-pv__way').forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)); });
                });
            });
        </script>
    @else
        <main class="tp-pv__gone">
            <p>A preview lasts an hour. Go back to the piece and press Preview again.</p>
        </main>
    @endif
</body>
</html>
