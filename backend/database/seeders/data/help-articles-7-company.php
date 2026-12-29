<?php

/**
 * Three help answers rewritten with the company pages.
 *
 * Read by the migration of 29 Dec 2026. The prices are not repeated here: they
 * are set in the admin and shown on /support.
 */
return [
    'cookies-and-what-we-measure' => [
        'excerpt' => 'Which cookies we use, who sets them and how to change your choice.',
        'content' => <<<'HTML'
<p>TechPlay uses three kinds of cookies. The <a href="https://techplay.gg/cookies">Cookie Policy</a> lists each one with its name and how long it lasts.</p>

<table>
<thead><tr><th>Kind</th><th>What it is for</th></tr></thead>
<tbody>
<tr><td><strong>Needed</strong></td><td>Signing in, your cart, your theme and protection from attacks.</td></tr>
<tr><td><strong>Measuring</strong></td><td>Google Analytics and Microsoft Clarity show us which pages get read and where people get stuck.</td></tr>
<tr><td><strong>Advertising</strong></td><td>Google shows and measures the ads that help pay for the site.</td></tr>
</tbody>
</table>

<h2>When we ask</h2>
<p>In the European Economic Area, the United Kingdom and Switzerland, a message from Google asks for your choice first. If you say no, you will still see ads, but they will not be personalised.</p>

<h2>Changing your mind</h2>
<p>Open the <a href="https://techplay.gg/cookies">Cookie Policy</a> and press <strong>Change my cookie choice</strong>. You can also delete or block cookies in your browser.</p>

<h2>What we count ourselves</h2>
<p>We keep our own count of visits without any cookie. It uses a code that changes every day, so it cannot follow you from one day to the next. We delete those records after 90 days, and the server&rsquo;s own logs after 14.</p>
HTML,
    ],

    'what-supporting-techplay-gives-you' => [
        'excerpt' => 'What your support pays for, where to see the tiers and what support does not buy.',
        'content' => <<<'HTML'
<p>No game publisher stands behind TechPlay. Supporters help pay for hardware to review on, for the servers and for freelance writers.</p>

<h2>The tiers</h2>
<p>There are three: TechPlay Fan, Super Fan and TechPlay Legend. The <a href="https://techplay.gg/support">support page</a> shows the current price of each one and what it includes.</p>

<h2>What it does not buy</h2>
<p>Support does not buy a better score, a kinder review or moderation on your side of an argument. Where a tier includes a vote, it is a vote on what we look at next. What we conclude is up to the reviewer.</p>

<h2>Stopping</h2>
<p>See <a href="/shop-and-supporting-us/change-or-cancel-your-support">change or cancel your support</a>.</p>
HTML,
    ],

    'change-or-cancel-your-support' => [
        'excerpt' => 'A tier paid once ends by itself. A monthly payment is cancelled in PayPal.',
        'content' => <<<'HTML'
<p>A tier lasts for one month. How you stop depends on how you paid.</p>

<h2>If you paid once</h2>
<p>You do not have to do anything. Your support ends after the month you paid for, and nothing renews.</p>

<h2>If you pay every month</h2>
<p>Where the support page offers a monthly payment, PayPal runs it. To stop it, open PayPal, go to <strong>Settings &rarr; Payments &rarr; Automatic payments</strong>, find TechPlay and cancel. You keep the tier until the end of the month you paid for.</p>

<h2>Changing tier</h2>
<p>A new payment replaces your current tier from that day. If the old tier renews every month, cancel it in PayPal first so you do not pay for both.</p>

<h2>A payment you did not expect</h2>
<p><a href="https://techplay.gg/contact?from=help&amp;article=change-or-cancel-your-support">Write to us</a> with the PayPal transaction number. If it was a mistake, we will refund it.</p>
HTML,
    ],
];
