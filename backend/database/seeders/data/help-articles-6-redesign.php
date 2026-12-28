<?php

/**
 * The help centre after the redesign.
 *
 * The forum, bounty, the WoW analyzer, the leaderboard, seasons, play sessions
 * and profile customizations are gone, and Settings has new words on its
 * buttons. `replace` changes a sentence and leaves the rest as the desk wrote
 * it; `set` is for a page where little of the old text was still true.
 *
 * Read by the migration of 28 Dec 2026.
 */
$removed = [
    'how-the-forum-works',
    'reputation-and-accepted-solutions',
    'bounty-and-what-to-spend-it-on',
    'the-wow-analyzer',
];

$categories = [
    // The slug stays: it is the address of every page under it.
    'forum-and-community' => ['name' => 'Community', 'description' => 'Comments, friends and chat, and what gets something taken down.'],
    'xp-and-levels' => ['name' => 'XP & levels', 'description' => 'What earns XP, what the daily cap does, and what the ranks mean.'],
    'tools-and-lists' => ['name' => 'Tools & lists', 'description' => 'The Backlog Advisor, and lists you can publish.'],
];

$replace = [];

$replace['register-button-is-disabled'] = [
    'Battle.net does the same.' => 'Google and Battle.net do the same.',
];

$replace['connect-your-steam-account'] = [
    'the page will say <em>Syncing</em> while it runs' => 'the page will say <em>Importing</em> while it runs',
    'Each connected account has a visibility switch. Setting it to hidden keeps the library import running while taking the platform chip off your public profile. Disconnecting removes the link entirely.' => 'Press <strong>Hide</strong> beside Steam. The library import keeps running and the platform leaves your public profile. <strong>Disconnect</strong> removes the link entirely.',
];

$replace['steam-library-is-not-syncing'] = [
    'or the connection reads <strong>Private</strong>' => 'or the connection says <strong>Your library there is private</strong>',
    'press <strong>Sync now</strong>.' => 'press <strong>Import again</strong>.',
    '<strong>Sync now</strong> is immediate' => '<strong>Import again</strong> is immediate',
];

$replace['connect-your-xbox-account'] = [
    '<li>Press <strong>Verify</strong>. We give you a short code.</li>' => '<li>Press <strong>Show it is yours</strong> under Xbox, then <strong>Give me a code</strong>.</li>',
    '<li>Come back and press <strong>Verify</strong> again.</li>' => '<li>Come back and press <strong>I added it</strong>.</li>',
];

$replace['what-we-import-from-each-platform'] = [
    'whenever you press <strong>Sync now</strong>' => 'whenever you press <strong>Import again</strong>',
];

$replace['how-xp-and-the-daily-cap-work'] = [
    "<tr><td>Reply in a forum thread</td><td>20</td></tr>\n<tr><td>Start a forum thread</td><td>15</td></tr>\n" => '',
    "<h2>Seasons</h2>\n<p>A season can carry an XP multiplier. It is applied to the action's base value first, and the result is what the daily cap then measures — so a busy season fills the day's hundred faster rather than raising it.</p>\n\n<h2>XP is not currency</h2>\n<p>This is the distinction people trip over. <strong>XP is progression</strong> — it sets your level and your rank and cannot be spent. <strong>Bounty is the currency</strong>, earned separately through deliberate things: daily streaks, quests, finishing games, publishing, reviews, accepted solutions. Earning XP does not add Bounty.</p>" => "<h2>XP is not currency</h2>\n<p>It sets your level and your rank, and that is all it does. There is nothing to spend it on and nothing to lose it to.</p>",
];

$replace['stop-getting-emails-from-techplay'] = [
    'Replies, mentions, giveaway reminders and the rest' => 'Giveaway reminders and the rest',
];

$replace['delete-your-account-and-what-happens-to-your-data'] = [
    'https://techplay.gg/settings?section=account">Settings → Account</a>' => 'https://techplay.gg/settings?section=data">Settings → Your data</a>',
    '<li><strong>Your forum posts and comments stay</strong>' => '<li><strong>Your comments and reviews stay</strong>',
    '<strong>Your XP, rank and reputation stay</strong>' => '<strong>Your XP and rank stay</strong>',
    "<li><strong>Your signature on our open letter stays</strong> in the public count, with the name and address removed. Withdrawing it silently would change a number we have published.</li>\n" => '',
    '<p>There is no export button yet. If you want a copy of anything — your library, your reviews, your posts — <a href="https://techplay.gg/contact?from=help&amp;article=delete-your-account-and-what-happens-to-your-data">ask us first</a>, while the account still exists. Afterwards there is nothing left to send you.</p>' => '<p>If you want a copy of anything, take it first. <strong>Export my data</strong> is on the same page and gives you one file with your library, your reviews, your comments and the rest. Afterwards there is nothing left to export.</p>',
];

$replace['sign-in-with-discord'] = [
    "<h2>Battle.net signs you in too</h2>\n<p>There is a Battle.net button beside it and it works the same way. It is also what the WoW tools read your characters from, so if you use those, this is the one to link.</p>" => "<h2>Google and Battle.net sign you in too</h2>\n<p>Their buttons are beside it and they work the same way.</p>",
    '<p>Disconnecting Discord in Settings is safe as long as you have a password set. If Discord is the only way you have ever signed in, set a password first — otherwise you are removing your own key.</p>' => '<p>There is no button for this one. <a href="https://techplay.gg/contact?from=help&amp;article=sign-in-with-discord">Write to us</a> and we will remove the link. If Discord is the only way you have ever signed in, set a password first from <a href="https://techplay.gg/settings?section=security">Settings → Security</a>, otherwise you are giving away your own key.</p>',
];

$replace['reset-a-forgotten-password'] = [
    '<h2>If you signed up with Discord or Battle.net</h2>' => '<h2>If you signed up with Discord, Google or Battle.net</h2>',
];

$replace['change-your-password-or-details'] = [
    'This is what people see beside your posts' => 'This is what people see beside your comments',
    'The field in Settings shows it and will not let you edit it, and there is no way' => 'Settings shows it and will not let you edit it, and there is no way',
    'Not editable in Settings — the field says so.' => 'Not editable in Settings either.',
];

$replace['library-statuses-explained'] = [
    '<strong>Pays 50 Bounty and 15 XP</strong>, once per game, ever.' => '<strong>Pays 15 XP</strong>, once per game, ever.',
    'Completing a game pays 50 Bounty and 15 XP once per game, ever — a second lap is for you, not for the ledger.' => 'Completing a game pays 15 XP once per game, ever — a second lap is for you, not for the count.',
];

$replace['a-game-appeared-on-my-shelf-by-itself'] = [
    "<h2>It only adds, it never changes</h2>\n<p>A game it shelves for you arrives as unstarted. If a game is already on your shelf with a status you chose, this leaves it alone.</p>\n\n<h2>Play sessions are a separate thing</h2>\n<p>Steam playtime also produces <strong>session suggestions</strong> — \"you played this for two hours yesterday, add it to your journal?\" — which sit there until you accept or dismiss them. Nothing is written to your journal unless you say so.</p>" => "<h2>Where it puts the game</h2>\n<p>A game it shelves for you arrives as <strong>Playing</strong>, because that is what you were doing. A game you had already filed as Completed, Dropped or Wishlist stays where you put it.</p>",
];

$replace['disconnect-a-platform'] = [
    '<li>Anything you wrote — reviews, lists, journal entries</li>' => '<li>Anything you wrote — reviews, lists, notes</li>',
    '<li>XP, Bounty and achievements already earned</li>' => '<li>XP and achievements already earned</li>',
    'Each connection has a visibility switch next to it. Setting it to hidden takes the chip off your public profile while the library keeps syncing' => 'Press <strong>Hide</strong> beside the connection instead. The platform leaves your public profile while the library keeps syncing',
];

$replace['who-can-see-your-profile'] = [
    'Forum threads, comments and reviews carry your name' => 'Comments and reviews carry your name',
    '<li><strong>The leaderboard.</strong> It ranks by XP and shows the name attached to the number.</li>' => '<li><strong>The XP table in our Discord.</strong> <code>/leaderboard</code> ranks by XP and shows the name attached to the number.</li>',
];

$replace['achievements-and-your-trophy-case'] = [
    '<p>There are <strong>67 achievements</strong>. They unlock' => '<p>There are more than forty achievements. They unlock',
    'friends made, forum posts and threads, accepted solutions, reputation, reviews written, XP earned, and filling in your PC specs.' => 'friends made, reviews written, likes on your comments and XP earned.',
    '<h2>Four are hidden</h2>' => '<h2>A few are hidden</h2>',
];

$replace['ranks-and-levels'] = [
    'The badge on your profile and beside your posts' => 'The badge on your profile and beside your comments',
    "\n<li>Your place on the <a href=\"https://techplay.gg/leaderboard\">leaderboard</a></li>" => '',
    '<p>You get one when you cross a threshold. If you would rather not, turn off <strong>Email me</strong> in <a href="https://techplay.gg/settings?section=notifications">Settings → Notifications</a> — it still appears on the site.</p>' => '<p>You get one when you cross a threshold. It appears under the bell at the top of the site and is never sent to your inbox.</p>',
];

$replace['what-professor-buffy-can-do'] = [
    "<tr><td><code>/forum</code></td><td>What is being discussed</td></tr>\n" => '',
];

$replace['rating-and-reviewing-games'] = [
    '<p><strong>15 Bounty and 10 XP</strong>, once per game.' => '<p><strong>10 XP</strong>, once per game.',
    '; the Bounty already paid stays paid.' => '; the XP already paid stays paid.',
];

$replace['what-we-send-you'] = [
    '<li>Replies to your posts and comments, and mentions of your name</li>' => '<li>Replies to your comments</li>',
    "<li>Threads you are watching</li>\n" => '',
    '<li>Rank ups, achievements unlocked, quests completed, recognitions received</li>' => '<li>Rank ups, achievements unlocked, quests completed</li>',
];

$replace['release-reminders-and-the-calendar'] = [
    'There is nothing else to switch on — the wishlist is the subscription.</p>' => 'There is nothing else to switch on — the wishlist is the subscription. The bell on a game that is not out yet does the same without the wishlist.</p>',
];

$replace['what-supporting-techplay-gives-you'] = [
    'Ad-free browsing, supporter badge, the supporter forum' => 'Ad-free browsing, supporter badge',
];

$replace['change-or-cancel-your-support'] = [
    ' Anything you unlocked with Bounty is yours permanently and is not affected.' => '',
];

$replace['commenting-on-articles'] = [
    ' as everything else, and they earn no Bounty. Bounty comes from finishing things rather than from talking.</p>' => ' as everything else.</p>',
    'A reply notifies whoever you replied to, and mentioning somebody by name notifies them too — both appear in the bell at the top of the site.' => 'A reply notifies whoever you replied to, under the bell at the top of the site.',
    '<p>The same rules as the forum — <a href="/forum-and-community/what-gets-a-post-removed">what gets a post removed</a> covers them. In short: argue' => '<p><a href="/forum-and-community/what-gets-a-post-removed">What gets a comment removed</a> has the rules. In short: argue',
];

$replace['the-newsletter'] = [
    'replies, mentions, giveaway reminders. One switch' => 'giveaway reminders and the rest. One switch',
];

$set = [];

$set['library-statuses-explained'] = [];

$set['how-xp-and-the-daily-cap-work'] = [
    'seo_description' => 'What earns XP on TechPlay, the 100 XP daily cap and when it resets, and why quests are exempt.',
];

$set['delete-your-account-and-what-happens-to-your-data'] = [
    'excerpt' => 'Everything that names you is removed. Your comments stay, attributed to nobody, because deleting them would tear holes in other people\'s conversations.',
];

$set['achievements-and-your-trophy-case'] = [
    'excerpt' => 'They unlock on their own, and a few of them we will not tell you about. You choose five to show.',
];

$set['what-professor-buffy-can-do'] = [
    'excerpt' => 'The useful commands read your shelf, compare it with a friend, and tell you what to play next.',
];

$set['rating-and-reviewing-games'] = [
    'excerpt' => 'Your score is yours and sits apart from ours. Writing one pays 10 XP, once per game.',
];

$set['commenting-on-articles'] = [
    'excerpt' => 'Ten XP a comment, once a minute. Argue with the argument, not the person.',
];

$set['customise-your-profile'] = [
    'excerpt' => 'Your name, your picture, and the five achievements you want people to see first.',
    'seo_description' => 'Change your display name and picture on TechPlay, choose the five achievements in your trophy case, and hide a connected platform.',
    'focus_keyword' => 'techplay profile',
    'content' => <<<'HTML'
<p>Most of a profile writes itself: your library, your level, what you are playing. These are the parts you decide.</p>

<h2>Name and picture</h2>
<p><a href="https://techplay.gg/settings?section=profile">Settings → Profile</a>. The display name can be anything up to 50 characters, spaces included; leave it empty and your username is used instead. Pictures can be JPG, PNG, WEBP or GIF, up to 2 MB, and square works best.</p>

<h2>The trophy case</h2>
<p>Five achievements of your choosing, picked on your own profile. See <a href="/your-profile/achievements-and-your-trophy-case">achievements and your trophy case</a>.</p>

<h2>Connected platforms</h2>
<p>Every platform you connect shows on your profile. Press <strong>Hide</strong> beside one in <a href="https://techplay.gg/settings?section=connections">Settings → Connections</a> to take it off while the library keeps importing.</p>

<h2>Who can see any of it</h2>
<p>Everyone, or friends only. See <a href="/your-profile/who-can-see-your-profile">who can see your profile</a>.</p>
HTML,
];

$set['daily-streak-and-quests'] = [
    'excerpt' => 'Check in once a day to keep the run going. Quests pay outside the daily XP cap.',
    'content' => <<<'HTML'
<h2>The streak</h2>
<p>Check in once a day from the Progression tab of your profile. It keeps the run going and moves the daily check-in quest, which is where its XP comes from.</p>
<p>You can also claim it from Discord with <code>/daily</code>. That pays XP directly: 50, and 5 more for each day of the run, up to 100.</p>
<p>It is one claim a day, wherever you make it.</p>
<p>Miss a day and the run resets to one. But the site counts your <strong>total active days</strong> separately from the unbroken run, so breaking a streak never takes away days you have already put in — some achievements are counted from that total rather than from the streak.</p>

<h2>Quests</h2>
<p>They run on daily and weekly cycles, and some are there until you finish them once: finish a game, write a review, keep a streak going, add to your library.</p>

<h2>Quests are outside the daily XP cap</h2>
<p>Ordinary activity is capped at 100 XP a day. Quests are not — a quest that promises 600 XP pays 600, even on a day you have already reached the ceiling.</p>
HTML,
];

$set['get-a-copy-of-your-data'] = [
    'excerpt' => 'One button in Settings gives you everything as a file. Take it before you delete the account.',
    'content' => <<<'HTML'
<p>Open <a href="https://techplay.gg/settings?section=data">Settings → Your data</a> and press <strong>Export my data</strong>. You get one JSON file with everything we hold about your account. Exporting deletes nothing.</p>

<h2>What is in it</h2>
<ul>
<li>Your account details, and what your settings are set to</li>
<li>Your library — every game, status, hours and note</li>
<li>Your lists, reviews and comments</li>
<li>XP and achievements</li>
<li>Which platforms you have linked (never the tokens themselves)</li>
</ul>

<h2>Take it before you delete</h2>
<p>This matters. Deleting the account empties it in place — after that there is nothing left to export, and no way to reconstruct it. If you want both, export first.</p>

<h2>Corrections</h2>
<p>Most things you can fix yourself in Settings. For anything you cannot — the email address, or something in a record you cannot reach — <a href="https://techplay.gg/contact?from=help&amp;article=get-a-copy-of-your-data">write to us from the address on the account</a>.</p>
HTML,
];

$set['what-gets-a-post-removed'] = [
    'title' => 'What gets a comment removed',
    'seo_description' => 'What gets a comment taken down on TechPlay, how moderation works, what sanctions look like, and how to appeal one.',
    'focus_keyword' => 'techplay comment rules',
    'content' => <<<'HTML'
<p>The <a href="https://techplay.gg/terms">terms</a> are the long version. In short:</p>

<ul>
<li><strong>Be respectful.</strong> Disagree with the argument.</li>
<li><strong>No hate speech or harassment.</strong> No warning for this one.</li>
<li><strong>Keep it relevant.</strong> Talk about what the page is about.</li>
<li><strong>No spam or self-promotion.</strong> Your own work is welcome where it is part of a conversation, not where it is the conversation.</li>
<li><strong>Safe content.</strong> Nothing explicit, nothing that needs a warning label.</li>
<li><strong>No piracy or illegal activity.</strong> Including links and instructions.</li>
<li><strong>No doxxing.</strong> Somebody else's private information is not yours to post.</li>
</ul>

<h2>Report rather than reply</h2>
<p>This is the part worth internalising. Replying to a comment that breaks a rule gives it exactly the argument it was looking for, and it puts you in the middle of something you were trying to stop. Use <strong>Report</strong>. Moderators read every one.</p>

<h2>What happens then</h2>
<p>A moderator's reading of a rule is the one that stands. Sanctions run from a warning to a permanent ban, scaled to what was done and how often. Most first offences are a warning and a removed comment.</p>

<h2>If you think a decision was wrong</h2>
<p><a href="https://techplay.gg/contact?from=help&amp;article=what-gets-a-post-removed">Write to us</a> rather than arguing it under the article. Say which comment and what you think was misread. A decision made in a hurry can be reversed; the same decision argued about in public rarely is.</p>

<h2>Being banned</h2>
<p>A ban stops you posting. It does not delete your account, your library or anything you wrote before it — and it does not stop you reading.</p>
HTML,
];

$set['friends-messages-and-the-social-hub'] = [
    'title' => 'Friends and chat',
    'excerpt' => 'Both live in the chat panel at the top of the site, so you never have to leave the page you are on.',
    'content' => <<<'HTML'
<p>Friends and conversations are in the <strong>chat panel</strong> in the header. It opens over whatever you are reading. If you have <code>/friends</code> or <code>/messages</code> bookmarked, both open that panel.</p>

<h2>Friends</h2>
<p>Send a request from someone's profile; they accept or decline. You can also block, which stops contact both ways.</p>
<p>Friendship is not just a label — a profile set to <strong>friends only</strong> opens for accepted friends and for nobody else. It is the switch behind that setting.</p>

<h2>Direct and group conversations</h2>
<p>The same panel does both. Start a conversation with one person, or add more people to it later and it becomes a group. Anyone in a group can leave; leaving does not delete it for the others.</p>

<h2>Messages arrive live</h2>
<p>No refreshing. A message appears as it is sent, and you can react to one rather than replying — useful when the only honest answer is a thumbs up.</p>

<h2>Deleting a message</h2>
<p>You can delete your own. It goes for everybody in the conversation, not just your copy of it.</p>
HTML,
];

return [
    'removed' => $removed,
    'categories' => $categories,
    'replace' => $replace,
    'set' => array_filter($set),
];
