<?php

/**
 * The rank role on Discord now follows the rank by itself. Read by the
 * migration of 30 Dec 2026, 11:00.
 */
return [
    'your-discord-role-is-wrong' => [
        'excerpt' => 'Run /sync. Otherwise the bot lines every role up within six hours.',
        'content' => <<<'HTML'
<p>Run <code>/sync</code> in the server. That re-reads your rank and applies the matching role straight away.</p>

<h2>When it changes by itself</h2>
<p>If you reach a new rank by talking in the server, the role changes with it. A rank you earn on the site reaches Discord within six hours, when Professor Buffy goes through everybody who has linked an account.</p>

<h2>If /sync says you are not linked</h2>
<p>Then the two accounts are not attached — see <a href="/discord/link-your-discord-account">Link your Discord account</a>.</p>

<h2>If the role is missing, or the bot may not give it</h2>
<p><code>/sync</code> says so when either happens. The role for that rank does not exist in the server, or it sits above the bot's own role, and Discord does not let a bot hand out a role above its own. Both are ours to fix: <a href="https://techplay.gg/contact?from=help&amp;article=your-discord-role-is-wrong">tell us which rank</a>, or say so in the server.</p>
HTML,
    ],
];
