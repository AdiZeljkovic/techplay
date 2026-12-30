<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AchievementService;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\Request;

class VerificationController extends Controller
{
    /**
     * Resend email verification link
     */
    public function resend(Request $request)
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return response()->json(['message' => 'Email already verified'], 200);
        }

        $user->sendEmailVerificationNotification();

        return response()->json(['message' => 'Verification link sent']);
    }

    /**
     * Resend by email address, for someone who cannot be signed in yet: an
     * unverified account is issued no token, so the authenticated resend was
     * unreachable by exactly the people who needed it.
     *
     * Answers the same way whether or not the address exists, so the endpoint
     * cannot be used to discover who has an account here.
     */
    public function resendPublic(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email',
        ]);

        $user = User::where('email', $validated['email'])->first();

        if ($user && ! $user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }

        return response()->json([
            'message' => 'If that address needs verifying, a new link is on its way.',
        ]);
    }

    /**
     * Verify email from signed URL
     */
    public function verify(Request $request, $id, $hash)
    {
        // Laravel mails a signed, expiring URL — but nothing here ever checked
        // the signature, so the sha1 of an email address was the entire secret.
        // Anyone could register an address they do not own and then verify it,
        // permanently locking out the real owner.
        //
        // The route's `signed` middleware refuses first, and its refusal is
        // turned into a page in bootstrap/app.php. This check stays so that the
        // method is safe on its own if the route ever loses the middleware.
        if (! $request->hasValidSignature()) {
            return $this->refused($request, 'This verification link is invalid or has expired.');
        }

        $user = User::find($id);

        if (! $user || ! hash_equals((string) $hash, sha1($user->getEmailForVerification()))) {
            return $this->refused($request, 'Invalid verification link');
        }

        /*
         * Opened a second time. Mail scanners and link previews often open a
         * link before its reader does, so for many people the second opening
         * is the first one they see, and it showed them a line of JSON on a
         * blank page (seen 30 December 2026). They get the same page as the
         * first opening; the address is confirmed either way.
         */
        if ($user->hasVerifiedEmail()) {
            return $request->expectsJson()
                ? response()->json(['message' => 'Email already verified'], 200)
                : redirect()->away(config('app.site_url').'/verify-email?verified=1');
        }

        if ($user->markEmailAsVerified()) {
            event(new Verified($user));

            // "Verified Gamer" is counted off exactly this and nothing checked
            // it here, so the one achievement every account can earn on day one
            // waited for a nightly sweep.
            try {
                app(AchievementService::class)->check($user, ['email_verified']);
            } catch (\Throwable) {
            }
        }

        // Redirect to frontend verification page with query param
        $frontendUrl = config('app.site_url');

        return redirect()->away($frontendUrl.'/verify-email?verified=1');
    }

    /**
     * A link that cannot be honoured.
     *
     * It is opened from a mail, in a browser, so the answer is the sign-in
     * page with a sentence about what to do next (frontend/lib/signin.ts).
     * Only a caller that asked for JSON gets the 403 as JSON.
     */
    private function refused(Request $request, string $why)
    {
        return $request->expectsJson()
            ? response()->json(['message' => $why], 403)
            : redirect()->away(config('app.site_url').'/login?error=verify_link');
    }

    /**
     * Check verification status
     */
    public function status(Request $request)
    {
        return response()->json([
            'verified' => $request->user()->hasVerifiedEmail(),
            'email' => $request->user()->email,
        ]);
    }
}
