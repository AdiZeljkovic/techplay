<?php

namespace App\Notifications;

use App\Models\MailTemplate;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * The password reset mail, in TechPlay's own design.
 *
 * Only the appearance is ours. The token, the single-use rule and the expiry
 * are the framework's, and the URL is still built by the closure registered in
 * AppServiceProvider so the link keeps pointing at the frontend rather than at
 * the API.
 *
 * Queued, which it was not until 23 September 2026.
 *
 * Sent inside the request, one refusal from the mail server was the end of it:
 * the exception came back out of the controller as a 500, the token stayed in
 * the table, and nothing ever tried again. It happened on 21 September at
 * 15:05 — two hours after a newsletter had used up our own Postfix quota, so
 * a member who had forgotten their password was locked out by a campaign they
 * had nothing to do with. See [[project-techplay-mail-kvota]].
 *
 * The retries are deliberately short of the token's own hour: attempts land at
 * 0, 1, 6 and 21 minutes, so the last one still carries a link that works. A
 * longer backoff would deliver a mail whose button is already dead, which is
 * worse than not delivering it.
 */
class ResetPasswordNotification extends ResetPassword implements ShouldQueue
{
    use Queueable;

    public int $tries = 4;

    /** @var array<int, int> */
    public array $backoff = [60, 300, 900];

    /**
     * Somebody is waiting for this one with the page open.
     *
     * On `default` it stood behind whatever the catalogue was doing — a library
     * sync runs for minutes, the price refresh for up to fifteen — and a new
     * member watched an empty inbox for as long. `urgent` is read by the
     * worker that carries the broadcasts, where nothing takes more than
     * seconds (deployment/supervisor-worker.conf).
     *
     * @return array<string, string>
     */
    public function viaQueues(): array
    {
        return ['mail' => 'urgent'];
    }

    public $notifiable = null;

    public function toMail($notifiable)
    {
        $this->notifiable = $notifiable;

        return parent::toMail($notifiable);
    }

    protected function buildMailMessage($url): MailMessage
    {
        $minutes = config('auth.passwords.users.expire', 60);
        $vars = ['name' => $this->notifiable?->username ?: '', 'minutes' => $minutes];

        /*
         * Editable words, untouchable link.
         *
         * $url is the signed, single-use, expiring URL the framework built. No
         * template sees it. Somebody rewriting this mail in the admin cannot
         * remove the one thing a locked-out member needs from it — and if they
         * empty every field, the fallbacks below are what goes out.
         */
        return (new MailMessage)
            ->subject(MailTemplate::value('reset-password', 'subject', 'Set a new password — TechPlay', $vars))
            // Both halves. A mail carrying only HTML reads as a mailing to a
            // filter — ours scored MIME_HTML_ONLY for it — and the text part is
            // also what reaches somebody with images off.
            ->view(['emails.auth.reset', 'emails.auth.reset-text'], [
                'url' => $url,
                'username' => $this->notifiable?->username ?: null,
                'appUrl' => rtrim(config('app.frontend_url'), '/'),
                'expiresInMinutes' => $minutes,
                'heading' => MailTemplate::value('reset-password', 'heading', 'Set a new password', $vars),
                'bodyCopy' => MailTemplate::value(
                    'reset-password',
                    'body',
                    'Somebody asked to reset the password on this account. If that was you, the button below takes you straight to a new one.',
                    $vars
                ),
                'ctaLabel' => MailTemplate::value('reset-password', 'cta_label', 'SET NEW PASSWORD', $vars),
            ]);
    }
}
