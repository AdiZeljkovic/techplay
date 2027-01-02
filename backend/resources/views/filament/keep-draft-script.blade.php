<script>
/*
 * Keeps an unsaved text, and opens its preview.
 *
 * Every ten seconds, and when the page is put away, what is in the form is
 * compared with what was last saved and what was last kept; only a difference
 * is sent. Nothing is sent before somebody has touched the page: an editor may
 * tidy its own text while it loads.
 */
document.addEventListener('alpine:init', () => {
    Alpine.store('kept', { says: '', failed: false });

    Alpine.data('tpKeepDraft', ({ to, token, kind, piece }) => ({
        touched: false,
        sent: null,
        timer: null,

        init() {
            Alpine.store('kept').says = '';
            Alpine.store('kept').failed = false;

            const root = this.$root.closest('.fi-page') ?? document.body;
            const touch = () => { this.touched = true; };
            const hide = () => { if (document.visibilityState === 'hidden') this.look(true); };
            const leave = () => this.look(true);

            for (const event of ['input', 'keydown', 'paste', 'drop', 'click']) root.addEventListener(event, touch, true);
            document.addEventListener('visibilitychange', hide);
            window.addEventListener('pagehide', leave);
            this.timer = setInterval(() => this.look(), 10000);

            this.stop = () => {
                clearInterval(this.timer);
                for (const event of ['input', 'keydown', 'paste', 'drop', 'click']) root.removeEventListener(event, touch, true);
                document.removeEventListener('visibilitychange', hide);
                window.removeEventListener('pagehide', leave);
            };
        },

        destroy() { this.stop?.(); },

        async look(leaving = false) {
            if (! this.touched) return;

            const data = JSON.stringify(this.$wire.data);
            if (window.jsMd5(data.replace(/\\/g, '')) === this.$wire.savedDataHash) return;

            const files = JSON.stringify(this.$wire.componentFileAttachments ?? []);
            const state = `{"data":${data},"files":${files},"opened":${JSON.stringify(this.$wire.dateAtOpen ?? null)}}`;
            if (state === this.sent) return;

            const body = JSON.stringify({ token, kind, piece, state });

            try {
                const answer = await fetch(to, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content ?? '',
                    },
                    body,
                    // Outlives the page; the browser allows it only for a small one.
                    keepalive: leaving && body.length < 60000,
                });

                if (! answer.ok) throw new Error(String(answer.status));

                const { kept } = await answer.json();
                this.sent = state;
                if (kept) this.say(`Kept ${kept}`);
            } catch (error) {
                if (! leaving) this.say(['401', '419'].includes(error.message) ? 'Not kept: you are signed out' : 'Not kept, trying again', true);
            }
        },

        say(says, failed = false) {
            Alpine.store('kept').says = says;
            Alpine.store('kept').failed = failed;
        },
    }));
});

/* The window is opened by the press itself, or the browser takes it for an advertisement. */
window.tpPreview = async ($wire) => {
    const page = window.open('', 'tp-preview');

    try {
        const address = await $wire.previewAddress();
        if (page) { page.location.href = address; page.focus(); } else window.location.href = address;
    } catch (error) {
        page?.close();
    }
};
</script>
