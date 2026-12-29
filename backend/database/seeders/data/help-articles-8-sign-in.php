<?php

/**
 * What changed about signing in and connecting on 29 Dec 2026: Battle.net is
 * gone, Discord can be disconnected, and an Xbox account is connected only
 * after its owner shows it is theirs. Read by the migration of 30 Dec.
 */
return [
    'connect-your-xbox-account' => [
        'excerpt' => 'Type your gamertag, put a short code in your Xbox bio, and your games start importing.',
        'content' => <<<'HTML'
<p>Open <a href="https://techplay.gg/settings?section=connections">Settings → Connections</a> and press <strong>Connect</strong> beside Xbox. It takes two steps.</p>

<h2>Show that the gamertag is yours</h2>
<p>Anyone can type any gamertag, so nothing is connected until you show that this one belongs to you.</p>
<ol>
<li>Type your gamertag and press <strong>Get the code</strong>.</li>
<li>On your console or in the Xbox app, open your profile, choose <strong>Customize profile</strong> and put the code anywhere in your <strong>bio</strong>.</li>
<li>Come back and press <strong>I added it</strong>. Once it passes, you can take the code out of your bio.</li>
</ol>
<p>The code works for 24 hours. If you close the page, type the same gamertag again and you get the same code.</p>

<h2>If we cannot find the code</h2>
<p>Wait a minute and try once more: Xbox takes a little while to show a changed bio. If it still fails, check that your bio is visible to everyone in your Xbox privacy settings. If the whole profile is private, we cannot find the gamertag at all.</p>

<h2>What gets imported</h2>
<p>The games you have played, your achievements and your gamerscore. The import starts as soon as the code is found. Xbox does not share hours.</p>

<h2>If it says "Not verified"</h2>
<p>You connected Xbox before we asked for a code. We kept the connection, but we do not import from it or show it on your profile until you press <strong>Verify</strong> and follow the steps above.</p>
HTML,
    ],

    'sign-in-with-discord' => [
        'excerpt' => 'One button instead of a password. It also connects the account, so our bot recognises you.',
        'content' => <<<'HTML'
<p>The sign-in page has a <strong>Discord</strong> button. Press it, approve on Discord's page, and you are in.</p>

<h2>What else it does</h2>
<ul>
<li>It <strong>connects</strong> your Discord account. Professor Buffy then recognises you on our server, your role there follows your rank here, and the XP you earn in chat lands on this account.</li>
<li>The first time, it <strong>adds you to our Discord server</strong>. You can leave whenever you like, and signing in again does not put you back.</li>
</ul>

<h2>If you already have an account with a password</h2>
<p>Sign in the usual way first, then connect Discord from <a href="https://techplay.gg/settings?section=connections">Settings → Connections</a>. That way Discord joins the account you already have. The other way round can leave you with two.</p>

<h2>If it did not work</h2>
<ul>
<li><strong>You cancelled.</strong> Nothing happened. Press the button again when you are ready.</li>
<li><strong>There is already an account with that address.</strong> Sign in with your password, then connect Discord in Settings.</li>
<li><strong>That Discord account is already connected.</strong> One Discord account fits one TechPlay account, so it is on another one here, usually one you made earlier. <a href="https://techplay.gg/contact?from=help&amp;article=sign-in-with-discord">Tell us the Discord username</a> and we can look.</li>
<li><strong>Discord has not confirmed your email address.</strong> Confirm it in Discord's settings, then try again.</li>
</ul>

<h2>Disconnecting</h2>
<p>Press <strong>Disconnect</strong> beside Discord in <a href="https://techplay.gg/settings?section=connections">Settings → Connections</a>. From then on you sign in with your email and password. If you never made a password, use <strong>Forgot password?</strong> on the sign-in page to set one.</p>
HTML,
    ],

    'reset-a-forgotten-password' => [
        'excerpt' => 'The link on the sign-in page works for an hour. It also sets a first password if you joined with Discord or Google.',
        'content' => <<<'HTML'
<p>Use the <strong>Forgot password?</strong> link on the sign-in page. Enter your address and we send a reset link.</p>

<h2>The link lasts an hour</h2>
<p>After that it is refused, and a refused link looks the same as a broken one. Ask for a new one rather than clicking the old email again.</p>

<h2>The page never says whether the address exists</h2>
<p>That is deliberate. Confirming which addresses are registered would let anyone test a list of email addresses against the site, so the answer is the same either way. If nothing arrives, check junk first, then consider that the address on the account may not be the one you typed.</p>

<h2>If you signed up with Discord or Google</h2>
<p>You never chose a password, so sign in the way you did before. If you would like a password as well, the same link sets one: enter the email address of your Discord or Google account.</p>

<h2>Resetting ends every session</h2>
<p>Completing a reset signs the account out <strong>everywhere</strong>, including any device still holding a session you did not know about. Then you sign in again with the new password.</p>
<p>If somebody else had got in, the reset is what puts them out. So it is worth doing even when you remember the password and only suspect that something is wrong.</p>
HTML,
    ],
];
