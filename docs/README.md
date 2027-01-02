# TechPlay — dokumentacija

Ovo je jedini referentni dokument projekta. Pisan je 7. septembra 2026. iz
**izmjerenog stanja** — brojke su iz produkcijske baze i logova toga dana,
verzije očitane sa servera, spiskovi izvučeni iz koda. Nijedan podatak nije
prepisan iz ranije dokumentacije, jer je upravo to bio njen problem.

Prije njega su postojala 89 dokumenata. Većina su bili jednokratni auditi i
planovi vezani za datum — zapisi odluka, ne referenca — pa su i zastarjeli
onako kako takvi dokumenti zastarijevaju: nikad nisu ni bili mišljeni da ostanu
tačni. Obrisani su iz radnog stabla; **git ih čuva**, vade se sa
`git log --diff-filter=D -- docs/`.

Ostao je `docs/incidenti/` — zapisi incidenata ne zastarijevaju.

> **Kad mijenjaš kod, mijenjaj i ovo.** Dokument koji laže gori je od nijednog,
> i to je jedina lekcija koju prethodnih 89 dokumenata zaista nose.

---

## Sadržaj

1. [Šta je TechPlay](#1-šta-je-techplay)
2. [Tri dijela i kako se drže](#2-tri-dijela-i-kako-se-drže)
3. [Gdje šta radi](#3-gdje-šta-radi)
4. [Šta se desi kad…](#4-šta-se-desi-kad)
5. [Backend](#5-backend)
6. [Frontend](#6-frontend)
7. [Admin panel](#7-admin-panel)
8. [Baza](#8-baza)
9. [Keš i revalidacija](#9-keš-i-revalidacija)
10. [Raspored poslova](#10-raspored-poslova)
11. [Vanjski servisi](#11-vanjski-servisi)
12. [SEO](#12-seo)
13. [Deploy](#13-deploy)
14. [Sigurnost i tajne](#14-sigurnost-i-tajne)
15. [Testovi](#15-testovi)
16. [Zamke](#16-zamke)
17. [Šta nije ono što izgleda](#17-šta-nije-ono-što-izgleda)
18. [Mobilna aplikacija](#18-mobilna-aplikacija)
19. [Mjerenje posjete](#19-mjerenje-posjete)
20. [Mail — šta šaljemo i odakle](#20-mail--šta-šaljemo-i-odakle)
21. [Guild Wars 2 — Progression Advisor](#21-guild-wars-2--progression-advisor)

---

## 1. Šta je TechPlay

Gaming platforma, ne blog. Živa je na **techplay.gg**.

Ono što korisnik dobija, poredano po težini:

| Dio | Šta je | Stanje |
|---|---|---|
| **Vijesti, recenzije, vodiči, hardver** | 638 članaka | živo, glavni izvor prometa |
| **Baza igara** | 333 198 igara, 57 630 studija | živo |
| **Kalendar izlazaka** | podsjetnici na izlazak | živo |
| **Profil, XP, rangovi, dostignuća** | 60 korisnika, 47 vidljivih dostignuća, 20 rangova | živo |
| **Biblioteka i police** | uvoz sa Steama, Xboxa, PlayStationa, GOG-a, Epica | živo, 2 599 unosa |
| **Komentari** | 22, prva tri po korisniku idu na odobrenje | živo |
| **Liste igara** | korisničke liste s rangiranjem | živo, 4 liste |
| **Discord bot** „Professor Buffy” | most između sajta i servera | živo |
| **GTA 6 hub** | 121 vozilo, 36 oružja, 12 likova; interaktivna mapa s 11 178 mjesta (uživo od 30. 12. 2026.) | živo |
| **Giveawayi** | 2 | živo |
| **Help centar** | 46 članaka na zasebnom hostu | živo |
| **Shop** | 0 proizvoda, PayPal u sandboxu; `/shop` najavljuje merch (`Soon.tsx`) dok se u adminu ne doda prvi aktivan proizvod | **nije pušten** |

### Adrese

| | |
|---|---|
| `techplay.gg` | sajt |
| `api-beta.techplay.gg` | API i admin panel — *„beta” je istorijski ostatak, ovo JESTE produkcija* |
| `help.techplay.gg` | help centar; isti Next proces, prepisivanje po hostu |

Nema staging okruženja. Svaki deploy ide pravo na živo.

### Dev okruženje (od 28. 12. 2026.)

Kontejner 107 `techplay-dev` na homelabu, `192.168.0.32`. Ne pali se sam. Isti Ubuntu, PHP, PostgreSQL, Redis i Node kao na serveru.

```powershell
.\deployment\dev\dev.ps1            # upali, pošalji kod, šalji izmjene dok radiš
.\deployment\dev\dev.ps1 -Octane    # isto, ali API na Octaneu kao na produkciji
.\deployment\dev\dev.ps1 -Build     # sagradi kao na produkciji i stavi na domenu
.\deployment\dev\dev.ps1 -Test      # Pint, PHPUnit, tsc i ESLint tamo
.\deployment\dev\dev.ps1 -Stop      # ugasi, vrati memoriju homelabu
.\deployment\dev\refresh-db.ps1     # svježa kopija baze, oko minute
```

Sajt je na `http://192.168.0.32:3000`, admin na `http://192.168.0.32:8000/admin`.
Kod i git ostaju na računaru; na kontejneru se ništa ne uređuje, jer ga sljedeće
slanje prepiše. `setup.sh` od praznog Ubuntua pravi isti kontejner.

- **Spolja:** `https://techplay.adizeljkovic.com`, iza jedne lozinke (korisnik
  `techplay`, `GATE_PASS` u `/root/dev-secrets` na kontejneru). Pregledač je upiše
  jednom i dobije kolačić na 30 dana, pa su sajt, API i admin (`/admin`) tu na
  istoj adresi. Nginx na kontejneru (port 8080) usput prevodi kućne adrese u tu, pa
  kod sajta o domeni ne zna ništa. Prima samo Caddy s homelaba. Obični basic auth
  preko cijelog sajta ne može: dijeli zaglavlje `Authorization` s prijavom na sajt.
- **Na domeni nginx mijenja kućnu adresu u javnu.** U stranicama to radi `public-name.js` (njs), jer React
  uz svaki dugi tekst šalje njegovu dužinu: obična zamjena je kvari i stranica padne s „Connection closed”.
  Produkcija nema tu zamjenu. Skripte iz `/_next/` idu s `no-store`, inače ih Cloudflare da na 4 sata.
- **U bazi nema ljudi.** Čisti se na produkciji, u samim SELECT-ima
  (`export-clean-db.sh`), pa lični podaci ne napuštaju server. Spisak je
  *dozvoljenih* tabela: nova tabela dolazi prazna dok je neko ne upiše. Uvoz sam
  provjeri kopiju i odbaci je ako nađe mail, token ili narudžbu, ili ako je
  prekinuta na pola.
- **Ništa ne ide van.** Mail ide u log, poslovi se izvrše u zahtjevu, scheduler ne
  postoji, a ključevi za Discord bota, IndexNow, Cloudflare i GA su prazni.
  PayPal je u sandboxu.
- **Tri ključa s produkcije su na kontejneru od 30. 12. 2026.** (vlasnikovo odobrenje; samo u `backend/.env`,
  ne u gitu ni u `setup.sh`, pa ih nov kontejner nema): OpenXBL, Steam i Discordova prijava (`DISCORD_CLIENT_ID`,
  `DISCORD_CLIENT_SECRET`, uz `DISCORD_REDIRECT_URI` na dev domenu). Uvoz biblioteke zato na devu zove pravi Xbox
  i Steam. **Token bota nije prenesen i ne smije biti:** drugi bot s istim tokenom izbacuje živog.
- **Slike** kojih nema lokalno preusmjeravaju se na živi sajt; tvoje nove ostaju u devu.
- **PHP-FPM ili Octane.** Obično radi PHP-FPM, jer izmjenu koda vidi odmah.
  `dev.ps1 -Octane` prebaci API na Octane, s istim verzijama FrankenPHP-a i PHP-a
  kao na produkciji i dva radnika. Samo se tako vide greške koje nastaju jer radnik
  pamti stanje između zahtjeva, pa to pokreni prije deploya veće izmjene na
  backendu. Izmjena u `backend/` tada sama restartuje Octane. Kad se produkcija
  nadogradi, promijeni verzije u `setup.sh` i pokreni ga opet.
- **Baza je UTF8** kao na produkciji. `createdb` bez toga naslijedi SQL_ASCII iz kontejnera, i
  tada pukne upis obavijesti s emojijem ili našim slovima.
- **Domena pokazuje sagrađenu verziju, kućna adresa razvojnu.** `techplay-build` (ili `dev.ps1 -Build`)
  sagradi `/srv/techplay-live`, a `techplay-live` je drži na portu 3001; ako je nema, nginx pada na
  `next dev`. Izmjena se na domeni vidi tek poslije gradnje. **Brzinu mjeriti samo na domeni:**
  `next dev` na svaki klik ponovo šalje oko 1,6 MB koda, pa je stranica čekala 1–2 s umjesto 0,1 s
  (mjereno 29. 12. 2026).
- **Keš pregledača je ograničen i u produkcijskom fajlu (30. 12. 2026).** Next uz stranicu šalje
  `stale-while-revalidate` od godinu dana. To slušaju i pregledači, pa bi povratnik prvo vidio staru naslovnicu.
  `$tp_page` u `nginx-site-techplay.conf` pregledaču šalje `private, max-age=0, stale-while-revalidate=60`, a `$tp_cdn`
  Nextovu izvornu vrijednost u `CDN-Cache-Control`, da Cloudflare i dalje kešira (njemu je taj header ispred
  `Cache-Control`). **Poslije instalacije provjeriti kroz Cloudflare na techplay.gg:** `cache-control` mora stići
  nepromijenjen, a `cf-cache-status` i dalje doći do `HIT`. Ako ne, izbaciti tri reda iz `location /`. Provjereno na
  techplay.gg pri objavi 30. 12. 2026: zaglavlje stiže nepromijenjeno, a `cf-cache-status` dolazi do `HIT`.
- **Prva objava redizajna (30. 12. 2026.) je išla iz repoa, ne iz `/usr/local/bin`.** Tamo je bila kopija od 10. 9. koja ne zna nove
  korake i ne ažurira samu sebe: `cd /var/www/techplay && git pull --ff-only && bash deployment/techplay-deploy.sh --no-pull`.
  Poslije toga se skripta sama drži u koraku. Ista objava briše i sedmični `techplay-index-usage`.
- **nginx `location /api/v1` je na živom serveru od objave 30. 12. 2026.** Do tada je nginx slao cijeli `/api` Laravelu, a redizajn
  ima svoje adrese pod `/api` (`games`, `search`, `calendar`, `studios`, `feed`…). Bez te izmjene bi pretraga, „Load more"
  i dani u kalendaru vraćali 404. Fajl je `deployment/nginx-site-techplay.conf`; deploy ga ne instalira, na server ide ručno.
- **Uz to i ograničenje za Nextove adrese:** `deployment/nginx-limits.conf` ide u `/etc/nginx/conf.d/techplay-limits.conf`,
  a `location /api/` i `location /og/` su u `nginx-site-techplay.conf`. Deset zahtjeva u sekundi po posjetiocu,
  80 odjednom, dalje 429. Prvo prvi fajl, pa drugi, inače `nginx -t` pada jer zona ne postoji.
- **`proxy_buffer_size 16k` u istom fajlu nije ukras.** Stranica igre u redizajnu šalje 4.285 bajta zaglavlja (CSP oko
  2 KB, `Link` 1,6 KB), a nginx podrazumijeva 4 KB. Iza živih postavki je svaka stranica igre vraćala 502
  („upstream sent too big header"). Dev to nije pokazao jer tamo stoji 64k. Našla proba objave 30. 12. 2026.
- **Admin na domeni ima svoj blok u nginxu.** Livewire potpiše podatke koje šalje, a zamjena adrese unutar njih
  ruši potpis (greška 500 na prijavi). Zato admin dobije javno ime kroz `Host`, a mijenja se samo ono što nije potpisano.
- **`techplay-next` ima `Restart=always`.** Turbopack zna pasti i izaći s kodom 0, što
  `on-failure` ne računa kao pad, pa bi sajt ostao ugašen.
- **Redizajn je objavljen 30. 12. 2026.** i `main` ga sadrži. Radno stablo `E:\Projekti\TechPlay-redizajn`
  (grana `redizajn`) je ostalo; `dev.ps1` postavlja repo iz kojeg je pokrenut.
- **Limiti su produkcijski u oba načina:** 128 MB po zahtjevu, 12 MB po fajlu i 16 MB po zahtjevu s fajlovima
  (`deployment/php-techplay.ini`). Do 30. 12. 2026. je važio PHP-ov zadani 2 MB, pa slika veća od toga nije mogla
  u admin iako forma dopušta 10 MB.

---

## 2. Tri dijela i kako se drže

```
                          ┌─────────────┐
   čitalac ──────────────▶│  Cloudflare │  WAF, bot kontrole, keš
                          └──────┬──────┘
                                 │  samo CF adrese smiju na 80/443
                          ┌──────▼──────┐
                          │    nginx    │  TLS, keš /games/, mapa 410
                          └──┬───────┬──┘
              techplay.gg    │       │   api-beta.techplay.gg
              help.techplay  │       │
                      ┌──────▼──┐ ┌──▼─────────┐
                      │  Next   │ │  Octane    │
                      │  :3000  │ │  :8000     │
                      │  (pm2)  │ │(supervisor)│
                      └────┬────┘ └──┬───┬─────┘
                           │         │   │
                           └─ SSR ──▶│   ├──▶ PostgreSQL :5432
                                     │   ├──▶ Redis :6379
                                     │   └──▶ Reverb :8080 (WebSocket)
                                     │
                      Discord bot ───┘  pm2, gađa API tokenom
```

**Ključno za razumjeti:** frontend **renderuje na serveru** i pri tome zove
backend. Ako backend padne, ne pada samo API — padaju i stranice. Zato
`lib/api.ts` zamjenjuje `localhost` sa `127.0.0.1`: Node bi inače pokušao IPv6
i čekao timeout.

**Autentikacija je klijentska.** Token stoji u `localStorage`. Server nikad ne
zna ko gleda stranicu — što je i razlog zašto nginx smije keširati `/games/`
između posjetilaca. **Nema `middleware.ts`**; svaka stranica se sama zaključava,
i ništa to ne može raditi na rubu jer token nikad ne stigne do servera.

---

## 3. Gdje šta radi

Jedna mašina, `46.224.110.57`.

| Proces | Pod čim | Kao ko | Port |
|---|---|---|---|
| nginx | systemd | root → www-data | 80, 443 |
| Octane (FrankenPHP) | supervisor `techplay-octane` | **www-data** | 8000 |
| Queue worker `default` | supervisor `techplay-worker` | www-data | — |
| Queue worker `live` i `urgent` | supervisor `techplay-worker-live` | www-data | — |
| Reverb (WebSocket) | supervisor `reverb` | www-data | 8080 |
| Next | pm2 `techplay-frontend` | **techplay** | 3000 |
| Discord bot | pm2 `techplay-bot` | techplay | — |
| PostgreSQL | systemd | postgres | 5432, samo lokalno |
| Redis | systemd | redis | 6379, samo lokalno |

**Tri reda, dva radnika.** `default` nosi težak posao (obogaćivanje, sinkronizacije
biblioteka, fan-out objave); `live` nosi samo broadcast, i ima svoj proces da
poruka u chatu ne čeka iza petominutne sinkronizacije. Događaji stižu tamo kroz
`BroadcastsOnTheLiveQueue` — dodaj ga svakom novom `ShouldBroadcast` eventu.
Isti proces čita i `urgent` (od 30. 12. 2026.): dva maila na koja neko čeka s
otvorenom stranicom, potvrdu adrese i novu lozinku. Na `default` su stajali iza
sinkronizacije biblioteke ili osvježavanja cijena, minutama.

**`stopwaitsecs`** u `deployment/supervisor-worker.conf` je 930 za `default` i 70
za `live`. Nije bio postavljen, pa je važilo deset sekundi: svaki restart je
prekidao posao u toku, a taj se vraćao dvadeset minuta kasnije (`retry_after`) s
jednim pokušajem manje. Deploy ne čeka toliko, nego traži od radnika da stanu
poslije posla koji drže (`queue:restart`).

### Vlasništvo — izvor tihih kvarova

- `backend/` je **www-data**
- `frontend/` i `discord/` su **techplay**
- korijen repoa je **root**

`git pull` kao root ostavlja root-ove fajlove u techplay stablu i sljedeći build
pada na dozvolama — **tiho**, tek pri narednom restartu. Deploy skripta vraća
vlasništvo prije nego gradi; to joj je jedini razlog postojanja.

**Scheduler radi kao `www-data`** (njegov crontab). Sve što Laravel piše —
kompajlirani viewovi, keš, `public/sitemap*.xml` — pripada www-data stablu.
Zadatak pokrenut kao root ostavi fajlove koje aplikacija poslije ne može
prepisati. Nije hipotetski: 29. 8. 2026. su svi sitemapi bili `root:root`, pa
observer nije mogao prepisati `sitemap-news.xml` pri objavi.

Isto važi i za `bootstrap/cache/config.php`. Zato deploy od 30. 12. 2026. svaku
`artisan` komandu (migracije, `config:cache`, `route:cache`, `view:cache`,
`filament:cache-components`, `env:validate`, `games:gone-map`, `queue:restart`)
pokreće kao `www-data`. Kao root ostaju `git pull`, `composer install`, build
admin teme i instalacija sistemskih fajlova (cron skripte, supervisor, logrotate,
PHP postavke).

### Verzije (živi sajt 7. 9. 2026.; paketi od objave redizajna 30. 12. 2026.)

PHP 8.4.24 · Laravel 12.62 · Octane 2.17.5 · Filament 5.6.7 · PostgreSQL 16.15 ·
Redis 7.0.15 · Node 24.20 · Next 16.3.0 · React 19.2.3

S redizajnom su paketi podignuti zbog sigurnosnih ispravki, i to je sada na živom: Laravel 12.78 · Octane 2.28 ·
Filament 5.12.7 · Livewire 4.4.14 · Next 16.5.3. `composer audit` je čist; `npm audit` javlja pet
srednjih, sve u alatu za gradnju (Sentry), nijedna ne ide čitaocu.

---

## 4. Šta se desi kad…

### …čitalac otvori članak

1. Cloudflare → nginx → Next (`app/news/[slug]/page.tsx`)
2. Next zove `GET /api/v1/news/{slug}` **na 127.0.0.1:8000**
3. Backend čita iz Redisa (`CacheService::articleShowKey`), promašaj ide u Postgres
4. Next renderuje HTML, ISR ga drži prema `revalidate`
5. `GlobalSeo` i JSON-LD idu u `<head>`; GA tag je **u headu, ne poslije hidracije**

### …urednik objavi članak

1. Filament upiše `status = published` **kroz model** — nikad query builder, bulk update ne pali evente
2. `ArticleObserver` → `RevalidationService::revalidateArticle()`
3. POST na `{FRONTEND_URL}/api/revalidate` sa `REVALIDATE_SECRET_TOKEN`
4. Next čisti **po tagu** — `revalidatePath` na dinamičkoj ruti ne radi ništa
5. `PublishArticleFanout` u red: Discord objava, notifikacije, isplata autoru
6. `SubmitIndexNow` javlja Bingu i Yandexu
7. `sitemap:generate --content` ga pokupi u sljedećih 15 minuta

> **Observeri su registrovani samo u `AppServiceProvider`.** `ArticleObserver` je
> nekad bio registrovan i u `Article::booted()`; Laravel ne deduplicira, pa je
> dva mjeseca svaka objava išla dvaput — dvije Discord poruke, dvije isplate
> autoru. Čuva `tests/Feature/PublishHappensOnceTest.php`.

### …korisnik poveže Steam

1. `POST /connected-accounts/steam/connect` vrati OpenID URL s jednokratnim `state` u kešu
2. Steam vraća na `/steam/callback`; `Cache::pull` pročita i **obriše** state, pa ponovljeni callback ne nađe ništa. State se gleda **prvi**, pa adresa na koju niko nije poslan ne natjera server da pita Steam. Čiji je nalog čita se samo iz onoga što je Steam potpisao: `claimed_id`, `identity` i `return_to` moraju biti među potpisanim poljima, a `return_to` mora biti naš callback s istim `state`. Do 30. 12. 2026. se ID čitao iz parametra koji Steam nije potpisao, pa je član mogao vezati tuđi Steam nalog. Jedan Steam nalog ide uz jednog člana (`SteamOpenIdCallbackTest`)
3. `SyncSteamLibrary` ide u red `default`
4. Igre se upisuju u `user_games`, `sources` dobija `steam`
5. Sinkronizacija **mijenja statuse**: backlog → playing/played ako je igrano, → completed ako su sva dostignuća

Za PlayStation nema OAuth-a — korisnik sam kopira `npsso`. Vidi [Zamke](#16-zamke).

### …korisnik ostavi komentar

1. Sanitizacija, provjera spama, cooldown 15 s, duplikat 5 min
2. **Prva tri komentara** svakog korisnika idu na odobrenje (`status = pending`)
3. Više od jednog linka → također `pending`
4. Odgovor nosi `status` i `message` **pored** `data`, ne unutra
5. Zadržani komentar **vidi samo njegov autor**, označen; XP i questovi čekaju odobrenje

---

## 5. Backend

Laravel 12 pod Octaneom (FrankenPHP). Sve rute su pod `/api/v1/`, kontroleri u
`app/Http/Controllers/Api/V1/` (**76 kontrolera**).

**Namjera je da svaki kontroler koristi `ApiResponse` trait** — odgovor
`{ success, message, data }`. **Stvarnost je drugačija i to je izmjereno.**

Sedam listing endpointa, 7. 9. 2026, odgovaraju u **šest oblika**:

| Endpoint | Oblik |
|---|---|
| `/news`, `/reviews` | `{ data, links, meta }` — resource kolekcija, bez `success` |
| `/guides` | goli Laravelov paginator |
| `/games` | `{ count, next, previous, results }` |
| `/studios` | `{ success, data, pagination }` — `ApiResponse::paginated` |
| `/home` | `{ success, message, data }` — `ApiResponse::success` |
| `/settings` | goli objekat, bez omotača |

Uz to, ime parametra za veličinu stranice nije isto — `per_page` radi na
`/news`, a `/studios` i `/games` ga ignorišu.

Web to nije primijetio jer je svaka stranica pisana uz svoj endpoint: stranica
koja čita jedan nikad ne sazna da se sljedeći ne slaže. **Aplikacija ne može
tako** — ona je jedan program koji čita sve, i za razliku od sajta se ne može
redeployati da se uskladi: oblik promijenjen nakon izdanja lomi kopiju koja je
već na nečijem telefonu.

Do normalizacije (koja je **prekidajuća izmjena** za web, dakle odluka a ne
commit), razliku upija `mobile/src/lib/paging.ts` — jedno mjesto, s popisom.

### Brojke

| | |
|---|---|
| modeli | 81 |
| servisi | 43 + `Chronicle/`, `Gw2/`, `Releases/`, `Socialite/` |
| poslovi (jobs) | 19 |
| observeri | 20 |
| artisan naredbe | 69 |
| Filament resursi | 24 |

### Servisi koje treba znati

| Servis | Šta radi |
|---|---|
| `CacheService` | ključevi i brisanje keša — **nikad ne piši ključ rukom** |
| `RevalidationService` | javlja Nextu da očisti; jedini put, spojen iz dva servisa 18. 8. |
| `SanitizationService` | XSS zaštita, **obavezan za svaki korisnički sadržaj** |
| `XpService` | XP za komentare, dodane i završene igre, recenzije; 100 XP/dan, 60 s cooldown |
| `OncePerMember` | šta je članu već plaćeno (`reward_marks`); isplata je vezana za **oznaku**, ne za status |
| `AchievementService` | dostignuća, provjera po tipovima |
| `QuestService` | 34 questa: dnevni, sedmični, mjesečni i trajni |
| `LevelService` | nivoi |
| `ProfileService` | sve što profil prikazuje, uključujući `collectionCounts()` |
| `TasteMatchService` | ukus korisnika i poklapanje dva člana |
| `SteamService`, `OpenXblService`, `PlayStationService`, `GogService`, `EpicService` | pet platformi |
| `PresenceService` | ko šta trenutno igra (Steam) |
| `SubmitIndexNow` (**job**, ne servis — `IndexNowService` ne postoji) | javlja Bingu/Yandexu pri objavi, vidi §13 |
| `NginxPageCache` | briše nginx keš za pojedinu igru |
| `ImageOptimizer` | GD, pravi `_thumb`/`_medium`/`_large` |
| `PayPalService` | shop i pretplate, webhook s provjerom potpisa |

### Pravila koja se ne smiju prekršiti

1. **Objava je model event.** Sve što mijenja status članka mora ići kroz
   `$article->update(...)`. Query builder `update()` ne pali evente, pa se ništa
   nizvodno ne desi. `articles:publish-scheduled` je tačno to radio do 29. 8.,
   i zakazani članci su stizali do čitalaca tek kad bi TTL liste slučajno istekao.

2. **Observeri se registruju samo u `AppServiceProvider`.**

3. **Ključevi keša se prave kroz `CacheService`.** Bili su ispisani na tri
   mjesta, verzije su se razišle, izmjene sat vremena nisu stizale do čitalaca —
   a test koji je hardkodirao ustajali ključ je prijavljivao zeleno.

4. **N+1 je zabranjen.** `Model::preventLazyLoading(!app()->isProduction())` je
   uključen; svaki novi upit mora eager-loadovati.

5. **PostgreSQL `TEXT[]` kolone** (`games.genres`, `games.platforms`) se
   pretražuju sa `@> ARRAY[?]::text[]`. PDO ih ponekad vrati kao string
   `{Action,"Role-Playing (RPG)"}` — prije `array_map` obavezno kroz `pgArray()`.
   **Pažnja:** `user_games.sources` je `json`, ne `text[]` — isti pojam, drugi tip,
   i `@>` upit koji radi nad `games` puca nad `user_games`.

### Dodano uz redizajn (28. 12. 2026.)

| Ruta | Čemu služi |
|---|---|
| `GET /users/{u}/ratings`, `/users/{u}/ratings/{slug}` | ocjene i recenzije jednog člana, i jedna po adresi |
| `GET /ratings/recent` | najnovije recenzije čitalaca iz svih igara |
| `GET /guides/{slug}/vote` | je li član već glasao |
| `PUT /game-lists/{id}/items` | cijela lista odjednom, s redoslijedom i tierovima |
| `GET /collection/reminders` | podsjetnici za izlazak igara |
| `GET /community` | broj članova i 12 članova s javnim profilom i igrama (naslovna i prijava) |

- Komentari primaju i tip `rating`, a prijave tipove `comment` i `list_comment`.
- **`throttle` bez imena dijeli jedan brojač po posjetiocu na cijelom API-ju.** Pet neuspjelih
  prijava potrošilo bi i „zaboravljena lozinka”, a lajkovi učešće u giveawayu. Zato strogi limiti
  imaju ime kao treći parametar (`throttle:3,10,contact`). Novi strogi limit dobija svoje ime.
- `PUT /user/profile`: polje poslano prazno se briše, a polje koje nije poslano ostaje.

### Čišćenje ostataka (30. 12. 2026.)

Poslije obrisanih sistema (forum, WoW Analyzer, leaderboard, Feed, Support…) ostali su dijelovi koje niko ne poziva.
Skinuto je: SEO alati za urednike i Discord webhook u API-ju, ručni „šta igram”, nasumična igra, posebni ciljevi po
članu (tri predložena ostaju), emitovanje događaja koje sajt ne sluša (komentar, vodič, zaliha), četiri jednokratne
komande, i postavke koje ništa nije čitalo (live chat, Analytics/GTM ID, ključne riječi, slogan, kontakt, stari nazivi
mreža, prekidači za indeksiranje). **Postavka ide u admin tek kad je nešto čita.**

- Uslov značke bira se iz `AchievementService::CONDITIONS`; svaki tamo mora imati granu u `resolveValue()`. Forma je
  nudila osam od dvadesetak, pa bi čuvanje značke za završene igre tražilo drugi uslov.
- Obrisani su i podaci koje više ništa ne prikazuje (`2026_12_30_130000`): `article_reads`, `users.pc_specs` i 20 značaka
  za forum, upisane nadimke i opremu računara, zajedno s dodjelama. XP koji su donijele ostaje članovima.
- Zadnje pretrage člana se više ne pamte. Stari Redis ključevi `user:{id}:searches` sami isteknu za 30 dana.

### Discord bot (29. 12. 2026.)

Bot je tanak: čita i piše isključivo kroz `/api/v1/discord/*` (tajna `DISCORD_BOT_SECRET`, provjerava je
`discord.bot` na cijeloj grupi) i javne liste. Kod je u `discord/src`, testovi su `npm test` u `discord/`.

- **Najave.** Sajt javi botu čim se nešto objavi (`DiscordAnnouncer` → `127.0.0.1:8099/publish`), a bot na 10 minuta
  provjeri i sam. Šta je već najavljeno pamti se **po slugu** (`services/Announced.ts`), ne po najvećem ID-u: ID dobije
  nacrt, pa je članak započet ranije a objavljen kasnije ostajao bez najave. Starije od 48 sati se ne najavljuje, pa ni
  članak koji je skinut pa vraćen. Vodiči javljaju isto kao članci.
- **DM obavijesti** (`/subscribe`) koriste isti spisak. Nagradna igra je `/giveaway/{slug}`, a kraj je u `timing.ends_at`.
- **Uloge po ranku.** Mijenjaju se na `/sync`, kad neko u razgovoru dobije novi rank i na svakih 6 sati za sve povezane
  članove (`POST /discord/membership/sync` vraća `ranks`). Bot dira samo uloge koje se zovu kao rankovi. Ako uloga ne
  postoji na serveru, stara se ne skida; `/admin roles` pokaže šta fali.
- **`/daily`** je isti dnevni klik kao na sajtu (`StreakService`), pa pomjera i zadatke i dane. XP (50 + 5 po danu, najviše
  100) ide kroz `XpService` izvan dnevne granice, kao i zadaci.
- **Poklon i ispravka XP-a** pomjeraju i rank (`XpService::refreshRank()`). Ko god mijenja `users.xp` mimo `awardXp()`
  mora to pozvati.
- **Profil samo za prijatelje** botu daje ime, rank i XP (`private: true`), bez police i sati.
- **`/admin event` je samo objava.** Ranije je upisivao množilac XP-a koji ništa nije čitalo.
- **Stanje na disku**, pored `src/` i van gita: `.poll-state.json`, `.subscription-state.json`, `.weekly-state.json`. Stari
  `.poll-state.json` s brojevima se pročita i prebaci sam. Brisanje samo znači da bot krene od trenutnog stanja sajta.
- **Pri objavi redizajna:** prvo pokretanje novog bota uskladi uloge svih povezanih članova na serveru.

### GTA 6 hub i mapa (29. 12. 2026.)

- **`/gta6` je hub igre koja je izašla:** velika slika, mapa s listom „Your 100%”, likovi, vozila, oružja,
  recenzija, vijesti, trejleri i kupovina. Trake s linkovima nema nigdje: na hubu su put do ostalih stranica kartice ispod
  mape, a na njima link „GTA 6 Hub” iznad naslova i iste kartice na dnu (`Parts.tsx`; ne zvati ga `Page.tsx`, na Windowsu je to
  isti fajl kao `page.tsx`).
- **Vozila i oružja** su lista s vrstama, pretragom i kvačicom (`Show.tsx`). Vrsta je `vehicle_class` / `weapon_type` iz baze;
  grupe na stranici su u `GROUPS`, pa nova vrsta traži i red tamo. „26 on the map” broji `LeonidaMap::tally()`: cijela
  riječ u imenu pina. Link `?show=vehicle&q="Jugular"` na mapi traži isto, pa broj i ono što se otvori moraju ostati jednaki.
- **`/gta6/everything-we-know` se piše rukom**, nema tabele ni admina: brojke, spisak zakrpa, PC i Online stoje u samom
  `page.tsx`. Kad se nešto promijeni, mijenja se tamo, zajedno s `CHECKED`. Što nije potvrđeno nosi oznaku (Reported, Not
  announced, Players' count), a procjene analitičara se ne pišu kao prodaja. Cijene i sadržaj izdanja su u `BUY` u `lib/gta6.ts`.
- **Slike vozila su većinom 640 px** i dio ih je iz GTA V. Zato se otvaraju u prozoru od 880 px, a ne preko cijelog ekrana.
- **`/gta6/map`** (`LeonidaMap.tsx`) je Leaflet s dva seta pločica (`public/gta6/tiles/{night,day}`) i pinovima na
  canvasu: 11 000 HTML elemenata bi zagušilo telefon. Veze: `?loc=<ključ>` otvara mjesto, `?show=card,flamingo` samo te vrste.
  Dok se nešto traži, na mapi je samo ono što je nađeno.
- **Izvor je Open GTA 6 Map** (github.com/fbritoferreira/gta6), licenca **CC BY 4.0**: komercijalna upotreba je dozvoljena uz
  vidljivo navođenje izvora i licence. **Red u dnu mape je taj uslov, ne brisati ga.** Njihovi snimci ekrana su Rockstarovi i
  nisu pod tom licencom, pa ih ne preuzimamo.
- `gta6:map-sync` čita izvor svakog ponedjeljka; `--snapshot` vraća kopiju iz repoa. Ako izvor vrati manje od 80 %
  mjesta koja imamo, ništa se ne mijenja.
- Mjesto koje je u oba njihova fajla je jedan pin i **zadržava ključ `L…`**: o njemu vise stare veze, ono što su igrači
  već označili i fotografije „u igri / uživo”.
- **Označeno prati člana** (od 29. 12. 2026): tabela `gta6_marks`, `GET`/`POST /gta6/progress` (`{add, remove}` →
  `{done, kinds}`). Pregledač i dalje čuva svoju kopiju (`techplay.gta.done`), pa gost radi kao i prije, a član ne čeka
  mrežu. Oznaka stoji u `techplay.gta.wait` dok je nalog ne potvrdi. Ono što je gost označio pridruži se nalogu na koji se
  prijavi; `techplay.gta.owner` čuva da se napredak dva člana na istom računaru ne pomiješa. Hub čita `kinds`.
- Vrste, boje i ikone su u `lib/gtaKinds.ts`; ista lista vrsta je u `LeonidaMap::KINDS`. Nova vrsta traži oba.

### Uklonjeno (28. 12. 2026, vlasnikova odluka)

Redizajn je cijela ponuda sajta, pa je sve čega u njemu nema obrisano i iz backenda, admina i bota:
**forum, WoW Analyzer, leaderboard, The Last Disc, Frontiers, `/tools`, roadmap, `/social`, Bounty i
nagrade, okviri i teme profila, sezone, dnevnik igranja, Gamer DNA, priznanja, oglasi iz admina**.
Kod i stare stranice su u gitu, u roditelju commita koji ovo uvodi.

- **Leaderboard** postoji samo kao poredak unutar giveawaya. Bot više nema `/leaderboard`, ne objavljuje
  ko se popeo na listi i ne piše mjesto u `/profile`; u nedjeljnom pregledu ostaje samo član sedmice.
- **„Save" na članku** je uklonjen, zajedno s API-jem i tabelom `article_bookmarks` (3 reda na produkciji).
  Ne pamti se ni dokle je član pročitao članak, pa čitanje više ne utiče na Backlog Advisor.
- **„What to play next"** (`/backlog-advisor`) je alat samo za članove (`Deal.tsx`). Gost na istoj adresi vidi stranicu
  koja ga objašnjava i vodi na registraciju (`Pitch.tsx`): tri prave karte dana i težine poena iz `GET /backlog/deck`
  (poznate igre s ocjenom 8+ i bar 20 glasova). Na kartama piše „?% match", jer za gosta nema police za poređenje.
  Gost sjedi za istim stolom kao član: klase `.adv` iz `advisor.css`, pa promjena karte ili špila mijenja obje strane.
  Kvalitet (18 poena) čita `games.rating` na skali **do 10**: od 6 naviše, ispod 6,4 se ne preporučuje. Do 29. 12. 2026.
  čitan je kao da je do 5, pa je skoro svaka igra dobijala svih 18.
  **Ocjena s malo glasova vrijedi manje:** `trusted()` je vuče prema prosjeku kataloga (6,9) kao da je tu još 10 glasova
  (`PRIOR_RATING`, `PRIOR_VOTES`). 9,8 od 5 glasova računa se kao 7,9. Na karti piše prava ocjena.
- **Dostignuća** foruma i reputacije su sakrivena, ne obrisana: ko ih ima, zadržava ih.
- **Članovi ocjenjuju od 1 do 10**, kao i redakcija (od 28. 12. 2026; prije 1 do 5). Vrh skale je
  `TechplayScore::TOP`, a riječi (Unplayable … Masterpiece) stoje samo u `SAY` (`frontend/lib/readers.ts`).
  Migracija `2026_12_28_130000` duplira postojeće ocjene i smije se pokrenuti samo jednom.
- **Kartica „How long will it take you? / Played it?"** na stranici igre: `Pace` (`app/games/Game.tsx`, `play.css`) i
  `Verdict` (`Verdict.tsx`, `verdict.css`). Dva niska reda na obje strane imaju iste visine (64 i 48);
  ko mijenja jednu stranu, mijenja i drugu. `.P b` je svuda bijelo, pa broj na bijeloj kartici traži svoju boju.
- **Oznaka za video** stoji uvijek na sredini slike: stranica igre, brzi pregled i članak. Video
  članka (`featured_video_url`) šalju i vijesti i hardver (`ArticleResource`) i recenzije (`ReviewResource`).
- **Migracije `2026_12_28_100000` i `_120000` idu samo naprijed** i brišu 30 tabela. Prije produkcije obavezno
  `pg_dump`. `2026_12_28_110000` ispravlja članke pomoći; rečenicu koju je neko u međuvremenu
  izmijenio ostavlja i zapiše u log.

### Statusi police (`user_games.status`)

Sedam vrijednosti, od 4. 9. 2026:

`playing` · `replaying` · `played` · `backlog` · `completed` · `wishlist` · `dropped`

- `played` postoji jer uvoz sa Steama nema pošten koš: platforma javlja samo
  ukupno vrijeme, ne i je li igra završena. Bez njega je 1 602 sata Lord of the
  Rings Onlinea sjedilo pod „nisam počeo”.
- `replaying` je Goodreads model ponovnog čitanja. **`UserGame::ACTIVE`** je
  `['playing','replaying']` i **svaki upit koji broji „trenutno igra” mora ga
  koristiti** — inače ponavljanje tiho nestane s police koja ga opisuje.
- `playthroughs` broji **završetke, ne pokušaje**; raste samo na prelazu *u*
  `completed`.

XP za završetak plaća se **jednom po igri zauvijek**, vezano za oznaku u
`reward_marks` a ne za status — inače bi petlja završi → ponovi → završi bila farma.

---

## 6. Frontend

Next.js 16, App Router, React 19, TypeScript. **Redizajn (grana `redizajn`, od 28. 12. 2026.)**:
81 stranica, čist CSS bez Tailwinda. Produkcija je na staroj verziji dok se grana ne spoji.

### Rute

```
/                       naslovna
/news /reviews /guides /hardware        [[...path]]: indeks, kategorija, /page/[n] i članak
/games                  [[...facet]]: /genre /platform /series /tag /year, ili /[slug] za igru
/studios                /[slug] /country/[iso]
/calendar               /[mjesec-godina] npr. /january-2027; svaki drugi /[slug] → trajno na /games/[slug]
/profile/[username]     /review/[game]; ekrani: overview library achievements progression timeline reviews taste
/reader-reviews         recenzije čitalaca, ?game=
/lists                  /[user]/[slug] /tag/[t]
/giveaways /giveaway/[slug]
/shop /shop/[slug] /shop/checkout /cart
/help /help/[topic]/[slug] /help/search ← help centar, služi se s help.techplay.gg
/gta6                   /characters /vehicles /weapons /map /everything-we-know
/gw2/*                  vidi §21
/backlog-advisor
/about /contact /privacy /terms /cookies /impressum /marketing /rating-system
/login /register /forgot-password /reset-password /verify-email /auth/callback
/settings               ?section=profile|connections|library|look|privacy|security|data
/welcome                prvi koraci novog člana: Steam, CSV, ručni izbor
/messages /friends      samo otvaraju karticu chata na naslovnoj (/#chats, /#friends)
```

**Nema i vraća 404:** `/forum`, `/leaderboard`, `/wow-analyzer`, `/last-disc`, `/tools`,
`/frontiers`, `/roadmap`, `/social`, `/support`. Nisu ni u sitemapu.

**Prvi koraci** (`lib/newcomer.ts`): nov je član mlađi od 14 dana s praznom policom. Poslije prijave
jednom dobije `/welcome`, a naslovna mu drži spisak koraka dok ih ne završi ili ne sakrije. Sve se čita
s naloga; pregledač pamti samo da je dobrodošlica počela. Brojke su u `php artisan analytics:funnel`.

**Podrške (donacija) nema od 29. 12. 2026:** stranica, paketi, tabele `support_tiers` i `user_supports`, pretplatni dio
PayPal webhooka i dva trofeja su obrisani; nijedan član nikad nije platio. Pomoć je na `help.techplay.gg`.

### Pravne stranice i stranice o nama (29. 12. 2026.)

- **Tekst za `/privacy`, `/terms` i `/cookies` je u `frontend/app/legal/docs.json`.** Opisuje
  ono što kod stvarno radi: koje kolačiće postavljamo, koliko dugo čuvamo podatke, kome ih
  šaljemo i šta se obriše s nalogom. Ko promijeni nešto od toga (novi servis, novi kolačić,
  drugi rok čuvanja), mijenja i taj tekst i datum na vrhu, u istom commitu. Sekcija „YouTube
  API Services" u privatnosti mora ostati.
- **„Change my cookie choice"** (`legal/Choice.tsx`) otvara Googleov prozor za pristanak. Gdje
  se on ne prikazuje, npr. na devu ili uz blokator reklama, poslije 2,5 s ispiše objašnjenje.
- **Podaci o nama se mijenjaju u adminu, System → Settings** (`app/Filament/Pages/Settings.php`): naziv sajta, rečenica u
  podnožju, četiri adrese, telefon, redakcija, izdavač i adresa, godina, broj posjeta za oglašivače, mreže, slika za dijeljenje
  i logo za Google. Na sajtu ih čita samo `lib/site.ts` (`getSite()`); stranica ne smije imati svoju kopiju. Vrijednosti u
  `app/_company/copy.ts` (`PUBLISHER`, `MAILS`…) su rezerva kad API ne odgovara, i po njima su napisani pravni tekstovi:
  `legal()` ih u `legal/docs.json` zamijeni onim iz Settings. Ako se mijenja tekst dokumenta, firma i adrese u njemu ostaju
  napisane tačno kao u `copy.ts`, inače ih zamjena ne nađe.
- **Čuvanje u Settings** briše keš i javi sajtu (`SiteSettingObserver`, oznaka `settings`), jednom po čuvanju. Kod
  Cloudflarea se odmah čiste stranice koje podatak ispisuju; podnožje na ostalima stigne za nekoliko minuta.
- `contact_form_to` (kome stižu poruke s forme) je u `SiteSetting::PRIVATE` i ne izlazi kroz javni `/settings`. Sve poruke idu
  na tu jednu adresu, bez obzira na izabranu temu.
- **Slika za dijeljenje je jedna**, u Settings. Stranica svoju (`page_seo.og_image`) ima samo ako joj zaista treba druga:
  34 stranice su do 2. 1. 2027. nosile istu narandžastu sliku starog dizajna.
- **Izdavač je Futura Digital LLC**, sajt postoji od 2021. **EIN se ne objavljuje i ne upisuje u repo.**
- **Kako recenziramo** (besplatne kopije, bez provizije, bez poklona, bez Early Accessa, bez AI tekstova) je `PRACTICE` u
  istom fajlu, na `/rating-system#practice`. To su izjave vlasnika od 29. 12. 2026; mijenjaju se samo kad ih on promijeni.
- **„About 200,000" posjeta godišnje** na `/marketing` (Settings, „Visits a year”; prazno polje skida red) je procjena iz našeg brojača: 95.145 posjeta od 8. 9. do
  29. 12. 2026. To su posjete, ne jedinstveni ljudi, i tako piše.
- **Broj igara u naslovima i opisima** piše se kao `{games}` u `page_seo`. `PageSeo::printed()` ga zamijeni živim brojem,
  zaokruženim naniže („341,000+"). Nikad ne upisivati broj rukom: tako je „140,000+" ostalo na 18 stranica.
- **Riječ uz ocjenu** („Great", „Amazing"…) daje samo `word()` u `lib/format.ts`, pa je ista na
  člancima, naslovnici i `/rating-system`.
- **Konzola i crveni znak imaju dvije slike**, `platform.webp` / `mark.webp` za tamnu i `…-light.webp` za svijetlu temu.
  Tamne su izrezane iz crne podloge, pa su im tamni dijelovi providni i na svijetloj izblijede. Nova takva slika traži
  obje verzije.
- **Kartice na ovim stranicama nemaju ikone.** Vlasnik ih je odbio 29. 12. 2026. (crvena ikona na roze pločici iznad
  naslova). Karticu otvara njen naziv; komponenta `Chip` i crteži su obrisani iz `_company/Kit.tsx`. Ne vraćati ih.
- **Kontakti i zajedničke rečenice** su u `app/_company/copy.ts`. Rok za odgovor je svuda isti:
  dva radna dana.
- **Naslovi i opisi za Google** su u tabeli `page_seo`. Tekst je na jednom mjestu, `database/data/page_seo.php`; čitaju ga i
  migracija `2026_12_29_220000` i `PageSeoSeeder`. Za kasniju izmjenu promijeni taj fajl i dodaj novu migraciju.
- **`{year}` u `page_seo`** daje tekuću godinu, a u decembru već sljedeću, jer se tad traže liste za nju. Godinu ne upisivati rukom.
- **Brisanje naloga briše i `user_integrations`** (Discord tokeni). Do 29. 12. su
  ostajali, iako je politika tvrdila suprotno.

### Ocjena recenzije (29. 12. 2026, model glavnog urednika)

- **Konačna ocjena = 50 % prosjek pet stubova + 50 % utisak autora**, na jednu decimalu, polovina naviše. Stubovi:
  gameplay, narrative, presentation, content, performance. Računa je samo `App\Services\ReviewScore`, i to
  `ArticleObserver::saving`, pa broj poslan uz recenziju ne znači ništa. Dok nešto od šest ocjena fali, ocjene nema.
- **Utisak autora se čitaocu ne prikazuje** i API ga ne šalje; na stranici su radar s pet stubova i konačna ocjena
  (`Radar` u `StoryView.tsx`).
- **Starije recenzije ostaju kakve su bile**: pet starih kategorija (gameplay, visuals, audio, narrative, replayability) i
  objavljena ocjena. Prepoznaju se po starim ključevima (`ReviewScore::isOld`). U adminu ih „Score this review again
  with the new model" prebaci na novi.
- **Ocjena nema boju po visini** (vlasnik, 30. 12. 2026.): na sajtu je uvijek na crvenom disku (`.sc`), a u adminu
  na znački u boji panela. Oznaka `hi`/`mid`/`lo`, koju nijedan stil nije čitao, i boje po ocjeni u tri admin spiska
  (recenzije, ocjene članova, igre) uklonjene su istog dana.

### Route handleri

`/api/revalidate` · `/rss` · `/feed` · `/proxy/gtag` · `/proxy/ga/[...path]` · `/og/{list,profile,studio}`
(slike za dijeljenje) · `/api/{calendar,feed,game,games,search,studios,…}` (učitavanje dalje na
listama) · `/api/img` i `/api/tone` (slika i njena boja; čitaju samo hostove iz `app/api/img/hosts.ts`).

`/proxy/*` je prvostrani relej za Google Analytics, vidi §12.

### Dohvat podataka

- **Stranica je ista za sve** i kešira se (ISR). Ono što pripada članu dohvata pregledač poslije
  `useSession()`; `for-guest` i `for-member` u CSS-u odlučuju šta se vidi do tada.
- `lib/api.ts` na serveru: `need()` za ono o čemu stranica jeste (API ne odgovara → greška, ne
  lažni 404), `api()` za dio koji smije izostati. Tag za čišćenje izvodi iz putanje.
- `lib/client.ts` u pregledaču: `send()`, `useApi()`, `say()`, i `why()`, koji pokazuje serverovu
  poruku o grešci.
- **Header je „Ostrvo"** (izbor vlasnika, 28. 12. 2026; zamijenio „Fasciklu"): zaobljena ploča široka
  kao sadržaj, a boja stranice ide iza nje. Zato stranica ne smije početi praznim prostorom iznad
  sebe, nego njen prvi blok u boji sam napravi mjesto: `padding-top: var(--hdb)` (88px, ispod
  1280px 68px), nikad broj. Stil je u `app/premiere/head.css`. Traka koja ostaje pod headerom ide
  na `top: var(--hdb)` i treba podlogu iza ostrva, kao `.fbar` na sekcijama.
- **Donja traka na telefonu i tabletu** je isto ostrvo (izbor vlasnika, 29. 12. 2026): samo ikone,
  a stranica na kojoj si je crvena, s riječju. Koliko zauzima od dna ekrana kaže `--tabs` u
  `head.css`; što se računa do dna (visina prve priče, GTA mapa, kartica na profilu) čita nju, ne 64px.
  Crvena oznaka (`.tab__on`) je jedan element koji klizi. Krene na dodir, prije nego što nova stranica stigne, a
  nova je dočeka na istom mjestu; ako stigne ranije, `view-transition-name` je nastavi odatle gdje je bila. Vlastiti
  profil se prepozna prije prvog crtanja (`data-mine` iz skripte u `layout.tsx`), inače bi oznaka na njemu trepnula. Dva
  elementa s istim `view-transition-name` tiho gase cijeli prelaz, zato su imena na `a.tab`, a ne na `.tab`.
  Zadnje dugme otvara **meni** (`components/Chrome.tsx`, „kao aplikacija"): crvena kartica s profilom
  ili pozivom gostu i pretragom, osam ikona, alati kao slike koje se listaju. Traka ostaje iznad menija,
  pa ga isto dugme i zatvara. Na tabletu je meni ploča iznad trake.
- **Raspored na telefonu (do 760 px)** ima svoja pravila, provjerena na 360 i 390 px (29. 12. 2026):
  - bijelo dugme s krugom (`.pill`) široko je koliko i njegov tekst, nikad preko cijelog ekrana; "Load more" je preko cijele širine, 48 px;
  - diskovi igara (katalog i kolekcija na profilu) stoje u tri jednake kolone, bez preklapanja;
  - red dugmadi koji ne staje lista se u stranu, a izabrano je u vidnom polju (`.fch` u `Chrome.tsx`, `.ovt` na profilu, `.st__nav`);
  - polja za unos imaju slova od 16 px, inače iPhone zumira stranicu; sve što se dodiruje visoko je bar 40 px;
  - podnožje je u dvije kolone jednake visine, a ispod njega je mjesta za donju traku (`--tabs`);
  - naslovnica i sekcije otvaraju se istim vrhom: jedna priča preko ekrana, ostale se listaju (`HeroPhone`, stilovi u `plakat.css`); širi ekran ima `HeroFrame`. Gdje se slika siječe kaže `tall`, koji puni `paint()` u `lib/section.ts`;
  - biblioteka člana na naslovnici: tri broja u jednoj ploči, dvije igre jedna pored druge; Discord i dugme pored njega su u istom redu;
  - na profilu je redoslijed: ime, dugmad, kartice, konzola; na recenziji je ploča igre niska traka, da tekst počne ranije.
- **Strane sekcije** (`/news`, `/reviews`, `/hardware`, `/guides`): prva ima 17 priča, pet u vrhu i
  tri reda po četiri u mreži, a svaka sljedeća 12, jer nema vrh. Dvije veličine drži
  `App\Support\SectionPage`; ko ih mijenja, mijenja i mrežu u `app/_section/Section.tsx`.
  Vodiči su izuzetak: stoje u fasciklama po igri, pa broj redova zavisi od broja igara.
- **`getMenus()` ili `getPremiere()`:** svaka stranica zove `getMenus()` (podaci za meni,
  zajednički i keširani). `getPremiere()` je samo za naslovnu i čita dvadesetak adresa više.
- **Sve kartice članaka su iste** (`.lte__c`, fascikle vodiča `.fd__c`), i prva u nizu. Crvena (`--field`)
  je velika recenzija na naslovnici (`.rvf__big`), ploče u članku (igra, ocjena, autor, komentari; ne sadržaj) i poleđina fascikli s jezičkom (`.fd__t`): vlasnikova
  odluka 29. 12. 2026, prije je prva kartica bila crvena.
  Kartice ne dobijaju boju iz slike; nju imaju samo vrhovi stranica (`amb`).
- **Profil** (`main.gm.pv`): konzola i ploče na svim karticama su crvene (`--amb: var(--field)`), bez obzira na
  igru na ekranu; podloga i redovi su neutralni. Boja se više ne uzima iz slike igre ni avatara.
- **Community na naslovnici** (`.hh`): sve konzole su crvene, a bijele pod mišem.
- **Kalendar** (`.dk`) i prozor cijelog dana (`.cdy`) su crveni (`--field`). Boja se više ne čita iz slike prve igre, pa je `tones.ts` obrisan, a `/api/calendar?top=` vraća samo igre.
- **Slike alata** (`public/tools/<key>.svg`) su vlasnikovi crteži na crvenoj podlozi, iste u meniju headera, na
  naslovnici i u meniju na telefonu. Adresu daje `toolArt()` u `lib/nav.ts`: pregledač i Cloudflare
  čuvaju sliku mjesec dana, pa kad se crtež promijeni, diže se broj `?v=`. GW2 crtež od 29. 12. ima kompas
  umjesto zmaja, koji je ličio na zvanični logo igre.
- **Svaki klik je novo učitavanje stranice**, namjerno: linkovi su obični `<a>`, ne `next/link`. Stilovi su
  pisani po stranici i pri zamjeni sadržaja bi se miješali, a header crta svaka stranica za sebe. Brzinu
  daju dvije stvari bez skripti: `speculationrules` u `app/layout.tsx` (pregledač dohvati stranicu
  čim miš zastane na linku; samo dohvat, nikad `prerender`, da se ne broje posjete i oglasi koje niko
  nije vidio) i `@view-transition` u `app/premiere/head.css` (stara stranica se za 0,18 s pretopi u
  novu, header i donja traka stoje). Link koji nešto mijenja na serveru mora biti `rel="nofollow"`
  ili na spisku izuzetaka u `AHEAD`, inače ga pokrene i sam prelazak mišem.
- **Tri fonta** (29. 12. 2026, vlasnikov izbor po uzoru na benchmark.rs): **Rubik** za cijeli sajt (`--head` i
  `--body`), **Barlow Condensed** za meni u headeru i sitne oznake (`--slim`), **Rasa** (serif) samo za tekst
  članka, `.sty .prose` u `app/_story/story.css`. Rasa crta sitno, pa su joj veličine 2–3 px veće nego što bi
  bile u Rubiku; tabele, naslovi i potpisi u članku ostaju u Rubiku. U GW2 alatu nema serifa.
  Tekst je poravnat s obje strane i lomi duge riječi, i na telefonu, gdje lomi i kraće (od 5 slova) da ostane manje rupa. Međunaslov (`h2`, ili
  `h3` kad članak nema `h2`) otvara linija s crvenim početkom.
- **Dvije teme, tamna i svijetla** (29. 12. 2026). Tamna je zadana. Izbor je u headeru (sunce/mjesec),
  u crvenoj kartici menija na telefonu i u `/settings?section=look`, gdje postoji i „kao uređaj".
  Čuva se u `localStorage` (`theme`), a `app/layout.tsx` postavlja `data-theme` na `<html>` prije
  prvog crtanja, da ne bljesne tamna. Logika je u `lib/theme.ts`, dugmad u `components/Theme.tsx`.
  - Sve boje su uloge u `app/theme.css`, s vrijednošću za svaku temu. **Novi CSS ne smije pisati
    `#fff` ili `rgb(255 255 255 / .1)`**: tekst je `--x-ink`, blaga ploča
    `rgb(var(--x-k) / calc(.1 * var(--x-ka)))`, obrnuta ploča (bijelo dugme) `--x-inv` s tekstom
    `--x-on`. Broj napisan rukom radi samo u jednoj temi.
  - **Ostrva** (`:where(...)` spisak u istom fajlu) ostaju tamna i u svijetloj temi: sve što stoji
    na slici, na crvenoj ili na boji iz igre. Novi element preko slike dodati na taj spisak.
  - Namjerno tamni u obje: početni ekran GW2 s mapom, Mastery insights i GTA mapa.
  - U svijetloj su kartice članaka bijele umjesto tamnih.
- **Boja iz slike** (`lib/colour.ts`): sve što se čita sa slike ide kroz `once()`, jer se slika ne
  smije keširati (megabajti), a obični `no-store` fetch u stranici tu stranicu pretvori u
  dinamičku. Ne pisati novi `fetch(slika, { cache: "no-store" })` u stranici.
- **Naše slike** idu kroz `lib/shot.ts` u veličini u kojoj se prikazuju; naslovnice igara idu
  pravo s tuđeg CDN-a.

### Meni bez grupe Discover, i bez Feeda (29. 12. 2026.)

- **News, Reviews, Hardware i Guides su svaki svoja stavka u headeru**, sa svojim menijem: „All …" i kategorije lijevo, tri
  najnovija članka desno. Vodiči nemaju kategorije, pa meni nudi nivoe koji imaju bar jedan vodič. Spisak je `PNAV` u
  `lib/premiere.ts`, a paneli su u `MenusX.tsx`.
- **Feed je obrisan cijeli:** stranica `/latest`, `/api/feed`, `lib/feed.ts`, API `/feed/latest` i `ContentFeed`. „Latest" na
  naslovnici sada čita `latest_global` iz `/home`.
- **Stara adresa vodi dalje (301):** `/latest` na `/news`, a `?type=reviews|tech|guides` na svoju sekciju (`next.config.ts`).
- **RSS nije Feed i ostaje:** `/feed` i `/rss` su izvoz za čitače vijesti.
- Zajednički stilovi listi, ranije `latest/feed.css`, su `app/_section/listing.css`.

Meni pokazuje samo kategorije u kojima ima objavljenih članaka
(`NavigationController`); prazna se vraća sama s prvim člankom. Isto pravilo
ima i `sitemap-categories.xml`, u kojem su sada i nivoi vodiča
(`/guides/beginner` i ostali) čim imaju bar jedan vodič.

### YouTube video u članku (29. 12. 2026.)

Video u tekstu je sličica s dugmetom, a plejer (oko 850 KB) dolazi tek na klik.
Pravi ga `film()` u `lib/article.ts`, a klik hvata `InText` u `_story/Bits.tsx`.
Ispod je običan link na YouTube, pa radi i bez skripte. YouTube za sličicu koju
nema vraća sivu sliku široku 120 piksela; `InText` je tada zamijeni manjom.

### Šta stranica učitava (29. 12. 2026.)

Pregledano je 38 javnih adresa i 8 za člana. Nijedan obrisan sistem (forum, leaderboard, WoW Analyzer, Social Hub) se
više ne poziva. Najveći višak bile su slike od 1920 px za kartice od 160 do 560 px.

- **Slika se traži u veličini u kojoj se crta: `shot(src, širina)`** iz `lib/shot.ts`. Naše slike (upload i `public/`) idu
  kroz `/_next/image`, a IGDB, Steam i Microsoft imaju manje verzije na svojoj adresi. MobyGames ih nema. Slike s tuđih
  servera nikad ne idu kroz naš optimizator (pad 18. 8. 2026, vidi `images` u `next.config.ts`).
- **Pozornica s više velikih slika koristi `useNear`** (`lib/near.ts`): prvo samo prikazana, pa sljedeća. `loading="lazy"`
  tu ne pomaže, jer slike stoje jedna na drugoj pa ih pregledač smatra vidljivim.
- **Chat se skida samo članovima**, 2,5 s poslije učitavanja ili na klik.
- **Rasa se ne učitava unaprijed**, jer ju je Next slao i stranicama bez teksta članka.

| Slike po stranici (računar, cijela stranica) | Prije | Poslije |
|---|---|---|
| Naslovnica | 5,8 MB | 2,0 MB |
| Studios | 4,2 MB | 1,6 MB |
| GTA 6 hub | 2,2 MB | 0,6 MB |
| About | 2,1 MB | 0,6 MB |
| Kalendar | 1,6 MB | 0,6 MB |

129.908 naslovnica se još učitava s `cdn.mobygames.com`; mijenjaju se uz čišćenje baze u januaru 2027.

### Oglasi (30. 12. 2026.)

Vlasnikov nalog: oglas na svakoj stranici koja ga smije nositi, uz najveću zaradu koja ne zatrpava stranicu. Auto ads su
isključene. Svako mjesto je postavljeno ručno, komponentama iz `components/ads/AdSense.tsx`:

| Komponenta | Šta je | Gdje smije |
|---|---|---|
| `InArticleAd` | in-article jedinica | samo između dva bloka teksta u članku |
| `DisplayAd` | responzivni baner, do 970 × 250 | između dvije sekcije |
| `DisplayAd slim` | traka: 90 px na računaru (`data-ad-format="horizontal"`), pravougaonik na telefonu | unutar stranice, između dva reda iste liste ili dva dijela istog zapisa |
| `SideAd` | 300 × 250 ili 300 × 600, veličina iz CSS-a | desna kolona članka; jedino ljepljivo mjesto na sajtu |
| `InFeedAd` | in-feed jedinica | u redizajnu se ne koristi |

Stilovi su u `components/ads/ads.css`. Okvir bez jedinice, ili s jedinicom koju Google nije popunio, ne zauzima mjesto.

**Pravila koja dolaze od Googlea, ne od ukusa:**

- **Ljepljiva jedinica smije biti široka najviše 300 px**, kretati se samo gore-dolje, jedna u vidnom polju, i samo na
  računaru. Zato `SideAd` ima ispisanu veličinu i nema `data-ad-format`: responzivna jedinica je u koloni od 360 do 440 px
  smjela donijeti 336 × 280. Na telefonu je kolona ispod teksta i jedinica se ne prikazuje.
- **Ekran ne smije imati više oglasa nego sadržaja**, i oglas ne stoji uz video, dugmad ni navigaciju.
- **Jedinica koja se ne vidi se i ne traži.** `AdSlot` puni mjesto tek kad uđe u vidno polje, pa `display: none` na
  omotaču znači da zahtjev nikad ne ode. Na tome počiva svako „na telefonu ovdje nema".
- **Oglasi se učitavaju samo na techplay.gg** (`adsAllowedHere()`). Na dev domeni se nijedan zahtjev ne šalje.
- **Pregledaču iza kojeg nema nikoga oglas se ne traži** (31. 12. 2026, `lib/robot.ts`): `navigator.webdriver`, ili desktop
  Chrome koji ne kaže na kojem je sistemu. Tog dana je 39 000 takvih za 12 sati otvorilo po jednu stranicu iz baze igara i
  tražilo oglase, a to je za AdSense nevažeći saobraćaj. Od 1. 1. 2027. i flota iz `oneOfTheFleet()`: Windows, 1920x1080,
  `en-us` i Chrome do 154, sve četvero odjednom.

**Pregled mjesta bez oglasa:** `?ads=1` na bilo kojoj adresi dev sajta crta isprekidan okvir s imenom na svakom mjestu
(`adPreviewHere()`, pamti se u `localStorage` pod `tp_ads_preview`); `?ads=0` ga gasi. Na techplay.gg ne radi ništa.

| Stranica | Mjesta |
|---|---|
| Naslovnica | traka prije Releases, pa tri banera između sekcija |
| News, Reviews, Hardware, Guides i njihove kategorije | traka poslije prvog reda kartica (kad iza nje ostaju bar tri), baner na dnu |
| Članak, recenzija, vodič | u tekstu po pravilu ispod; baner ispod autorove kartice; `SideAd` u desnoj koloni |
| Igra (samo `adWorthy`) | traka između About/Details i kartice Play; baner iza |
| Games i liste po žanru, platformi, godini | traka između svakih 48 igara; baner na dnu |
| Kalendar | baner na dnu; mjesec ima i traku prije tekstualnog spiska |
| Studios | traka prije direktorija, baner na dnu; studio ima baner samo kad je `indexable` |
| Lists | baner; lista ima traku prije komentara kad ima bar pet igara; oznaka ima baner |
| GTA 6 | hub i „Everything we know" po dvije; vozila, oružja, likovi i lik po jednu; mapa nijednu |
| Autor, Reader reviews, Backlog Advisor | baner |
| Profil | baner, samo posjetiocu, ne vlasniku profila |
| Recenzija čitaoca | traka prije odgovora, kad recenzija ima tekst |
| Giveaways | baner samo dok neki giveaway traje |
| GW2 | vidi §21, „Oglasi u GW2 alatu" |

**Bez oglasa**, jer na njima nema sadržaja izdavača ili je čitalac usred radnje: prijava, registracija i lozinka, `/welcome`,
postavke, poruke, prijatelji, shop, korpa i plaćanje, 404 i greške, GW2 indeksi, GTA mapa, pojedinačni giveaway, te Help,
About, Contact, pravne stranice, Rating System i Advertise.

**U tekstu članka** mjesta bira `slots()` u `lib/article.ts`, a puni ih `InText` (`app/_story/Bits.tsx`):

- Mjesto je samo kraj pasusa na najvišem nivou, ili kraj liste, tabele ili citata koji stoje sami. `</p>` unutar tabele
  nije mjesto.
- **Prva jedinica stoji poslije uvoda:** najranije mjesto iznad kojeg su dva bloka i 400 znakova. Tu je najviše čitalaca.
- **Priča ispod 700 znakova nema nijednu.** Poslije toga ide jedna na svakih 2.000 znakova teksta, najviše osam,
  ravnomjerno kroz ostatak.
- Između dvije jedinice je bar 1.800 znakova, a prije kraja teksta 600.
- **Nikad uz video ni ugrađenu objavu** (prst koji promaši plejer završi na oglasu). Uz sliku samo kad u blizini nema
  drugog mjesta.
- Baner poslije članka stoji **ispod autorove kartice**, ne odmah ispod teksta, da ne bude susjed zadnjoj jedinici u tekstu.

Izmjereno na dev sajtu, 2550 i 390 px, s `?ads=1`: nijedna stranica nema vodoravni pomak ni prazan okvir, a dvije
jedinice u toku stranice su svuda bar 600 px razmaknute. Izuzetak je stranica igre na računaru, gdje je traka od 90 px
oko 350 do 400 px iznad banera, s karticom Play između. **Na telefonu su obje pravougaonik**, pa tamo baner dolazi tek
poslije „On TechPlay" (`.gmf__ad--b`), a igra bez tih priča ostaje samo s trakom.

**Nije provjereno i ne može se prije objave:** kako se jedinice stvarno popunjavaju. Na dev domeni nema nijednog zahtjeva
prema AdSenseu, pa se prva prava provjera radi na techplay.gg, u AdSense panelu i u pregledaču.

### Sesija

`components/Session.tsx`: token je i dalje u `localStorage`, pa prijava sa starog sajta važi i
poslije prelaska. Nema `middleware.ts`. `LIVE` (`lib/api.ts`) je tačan samo na techplay.gg: tek
tada se učitavaju GA, Consent Mode, Clarity i oglasi.

### CSP

`next.config.ts`. PayPal mora biti u `script-src`, `connect-src` i `frame-src`, inače se dugme ne
pojavi. 3D sova traži `'wasm-unsafe-eval'` i `blob:`.

---

## 7. Admin panel

Filament 5.12.7 na `api-beta.techplay.gg/admin`, **15 resursa**, grupisani u
Content Studio i ostalo.

- **Nema theme paketa.** `viteTheme('resources/css/filament/admin/theme.css')`
  kompajlira dizajn tokene sajta na Filament. Dokumentacija je ranije tvrdila
  NeoBrutalism pa Brisk — nijedan nije instaliran.
- Plugina nema. `croustibat/filament-jobs-monitor` i `leandrocfe/filament-apex-charts` skinuti su 2. januara 2027, zajedno sa stranicom Jobs: šta u redu čekanja padne stoji u `failed_jobs` i u GlitchTipu. Tabele `queue_monitors` i `queue_monitor_failure_groups` obrisane su iste večeri, na živom ručno, a svuda drugo migracijom `2027_01_02_235000`.
- **`AuthServiceProvider` mora mapirati svaki model na politiku.** Filament
  tretira nemapirani model kao dozvoljen — izostavljen unos nije nedostajuća
  funkcija nego otvorena vrata.

**Izgled (1. 1. 2027.)** je prepisan s novog sajta: Rubik, Barlow Condensed za grupe u meniju, iste površine u obje teme, crvena samo za
„ovdje si”, brisanje i jednu ploču na početnoj. Boje su na vrhu `theme.css`; `dashboard.css`, `articles.css`, `calendar.css` i
`mobile.css` drže samo ono što je njihovo.

- **Početna** (`NewsroomConsole`): pet članaka koji su na vrhu naslovne, s križićem u uglu slike koji ih skida; News, Reviews, Hardware i Guides s danom
  zadnje objave i čitaocima u 30 dana; „Recently published”, odakle se članak stavlja na naslovnu; „Most read” u 30 dana. Vlasnik je
  uklonio zbirne brojke, „On the desk”, „Coming out”, komentare i „To fix”: **na početnoj stoji samo ono po čemu redakcija nešto uradi.**
  Prijave na čekanju su broj u meniju, uz Reports.
- **Naslovna se osvježi i kad se članak skine s vrha.** `ArticleObserver` tada briše `home:data` i javlja sajtu; ranije je to radio samo
  kad se članak stavi, pa je skinuti stajao dok ne istekne keš.
- **Čitaoci, ne `views`**: `articles.views` raste na svaki zahtjev za stranicu, i robotski (53 naspram 6 stvarnih). Početna, spiskovi
  članaka, zbir iznad njih i „Most read” na samom sajtu broje kroz `App\Services\Readers`, iz `analytics_daily_breakdowns`. Zato dnevno
  brojanje mora ostati uključeno. Ko se vrati drugi dan, broji se ponovo, a brojanje postoji od 9. 9. 2026.
- **Slike u panelu idu kroz `App\Support\Shot`**, istih pravila kao `frontend/lib/shot.ts`: naši fajlovi kroz `/_next/image` na sajtu
  (`FRONTEND_URL`), prodavnice u manjoj veličini, ostalo netaknuto. Spiskovi su ranije crtali originale: News 3,2 MB za sličice od 96 px.
  Nova kolona sa slikom: `->state(fn ($record) => Shot::cut($record->…, 256))`, a širina mora biti jedna iz `Shot::WIDTHS`.
- **Fontovi panela su naši fajlovi** (`backend/resources/fonts`, `@font-face` u `theme.css`); ranije je svaka stranica čekala fonts.bunny.net.
- **`/admin/site-settings` je uklonjen** 2. 1. 2027: sirova tabela ključeva koja je zaobilazila provjere stranice Settings.
- **Dugme koje kopira adresu pravi `CopyAddress`**, nikad ručno: dvostruki navodnik u `alpineClickHandler` prekine atribut, a `x-on:click`
  kao dodatni atribut se u meniju ne ispiše. Oba dugmeta zato nisu kopirala ništa, a jedno je javljalo da jeste (2. 1. 2027).
- **Dugmad, datumi i oznake u tabelama su na jednom mjestu**, u `AdminPanelProvider`: pregled, uređivanje, brisanje i otvaranje na sajtu su
  ikone s natpisom na hover, ostalo su mala dugmad s riječju; datum je `1 Jan 2027`, vrijeme 24 sata. Boja je samo na onome što traži
  pažnju. Vrijednost iz baze (`games_completed`) se ispisuje kroz `Words::from()`, a ćelija s rečenicom ili adresom nosi klasu `tp-wide`.
- **Pasus u editoru mora biti širok koliko i editor** (`articles.css`): Filament ga slaže kao flex, pa je kratak red stajao u sredini.
- **„Write”** je u gornjoj traci na svakoj stranici (`write-menu.blade.php`) i nudi samo ono što uloga smije praviti.
- **Gornja traka** (`topbar-links.blade.php`, `theme-toggle.blade.php`): Site, Studio i „Recent” (zadnjih šest sačuvanih tekstova,
  `Desk::recent()`), pretraga u sredini, pa svijetla i tamna tema. Na telefonu su Site, Studio i tema u meniju avatara.
- **Studio** je `STUDIO_URL` (zadano `https://studio.adizeljkovic.com`). Na objavljenom članku „Video in Studio” otvara
  `/new?url=…`; objava za mreže (`/social`) link iz adrese još ne prima.
- **Tekst Filamentovih polja se mijenja u `backend/lang/vendor/`**, koji je u `.gitignore` izuzet od pravila `vendor/`.
- **Kartice stanja** nad spiskovima članaka daje `ListsByState`, a naslov, datum i „View on site” na uređivanju `EditsAPiece`.
- **Link na članak pravi `Desk::editUrl()`, nikad ruta ručno.** News, Reviews i Hardware su isti model, ali svaki ekran pušta samo
  svoju vrstu, pa pogrešan daje 404. Početna je tako otvarala recenziju.
- **Objava je dugme** (`PublishesAPiece`): „Publish now” postavlja status i dan u trenutku klika. Datum koji niko nije dirao ne ostaje na
  trenutku otvaranja obrasca; datum u budućnosti zakazuje, osim kod vodiča, koje niko ne objavljuje po rasporedu. Kad polje fali, tekst
  ostaje nacrt. Dugme za čuvanje kaže šta će uraditi: „Save draft”, „Send for review”, „Save changes”.
- **Ekran za pisanje je jedna stranica, bez tabova.** Lijevo `tp-story` (naslov, uvod, adresa), `tp-text` (tekst) i SEO preko cijele širine;
  desno naslovna slika i `PublishFields`. Sva četiri ekrana slažu isto (`ArticleEditorFields`, `MediaPickerFields`, `SeoFields`).
- **Granice dužine su savjet, nikad `maxLength()`.** Taj atribut pregledač sprovodi ćutke: 14 naslova je odsječeno na stotom znaku a da niko
  nije znao. Brojač mijenja boju, a tvrda granica je `rule('max:N')`, koja se žali naglas.
- **SEO ocjenu računa samo `Services/SeoCheck`**: dugme „SEO 82” pored objave i spisak u odjeljku čitaju isto, pa se ne mogu razići. Ocjena je
  udio osvojenih od mogućih težina; provjera koja se na tekst ne odnosi (izvor kod recenzije, slika u kratkoj vijesti) ne ulazi u račun.
  Ponavljanje fraze nosi malo, a naslov, veze i naslovna slika mnogo. Google prikaz (`search-preview.blade.php`) čita formu u pregledaču i ne zove server.
- **Jedna glavna fraza i do pet „Also searched as”** (`related_phrases`). Google spisak ključnih riječi ne čita; polje postoji da provjera kaže
  na koju od tih pretraga tekst još ne odgovara. Odgovor znači da su sve njene riječi u istom pasusu ili podnaslovu.
- **Glavni tekst za frazu** je onaj koji je najviše čitan (`OwnLinks::rivals()`, isto pravilo u `SeoAudit`). Ostali dobiju pune bodove kad
  vode na njega.
- **Stranica SEO** (`/admin/seo`, `Services/SeoAudit`) provuče sve objave kroz isti `SeoCheck` i doda ono što jedan tekst o sebi ne zna: ko
  vodi na njega i ko dijeli frazu. Redoslijed je (koliko fali do 100) × korijen čitalaca u 90 dana. Računa se cijelo za ispod sekunde i čuva
  deset minuta u kešu, bez kolona u bazi. Recenzija i vodič stariji od godine dolaze pod „Due for a look”; „Still right” upiše
  `seo_checked_at` i ne dira datum koji čitalac vidi.
- **„Add a link to this page in”** mijenja drugi, već objavljen tekst, pa traži potvrdu i pravo na njega. Veza ide na frazu, a na golo ime
  igre nikad: to mjesto pripada stranici igre.
- **Datum izmjene je `content_updated_at`, a ne `updated_at`.** Upisuje ga `Support/TextDate` kad se u objavljenom tekstu promijeni bar osam
  riječi ili ocjena. Slika, veza, istaknuto mjesto i sitna ispravka ga ne diraju. Čitaju ga `dateModified`, „Updated” uz datum i `<lastmod>`.
  Do januara 2027. je 628 članaka tvrdilo da je mijenjano 28. 8. 2026., jer je tog dana prošla skripta. Čuva `SeoDeskTest`.
- **SEO naslov koji je samo početak naslova ne važi.** Dugmad „Fill from the headline” su ga sjekla na 60 znakova, pa je 178 od 875 objava
  Googleu slalo „…returning as Jack Sparrow in”. Isto pravilo stoji na tri mjesta i mijenja se zajedno: `SeoCheck::title()`,
  `frontend/lib/searchCopy.ts` i prikaz u panelu. Zato je popravilo stare objave bez diranja baze. Opis radi isto.
- **Veze na naše stranice nudi `Services/OwnLinks`**: stranica igre, pa ono što smo pisali o istoj igri ili frazi; „Find another page” traži
  ostalo. Klik stavlja vezu na prvi pomen u tekstu, a bez pomena dodaje „Read more” na kraj. Sajt uz to sam poveže prvi pomen igre članka
  (`gameLink` u `lib/article.ts`), osim u „Movies & TV”: film i igra istog imena nisu isto.
- **Kartice stanja dijele red s pretragom tek od 85rem.** Na užem ekranu je „Bulk actions” ležao preko „Published”.
- **Lista izbora mora primiti ono što je već u bazi.** Autor koji više nije u redakciji i žanr napisan malim slovima nisu bili na spisku,
  pa se tekst nije dao sačuvati. Autor teksta se zato uvijek doda u spisak, a žanrovi su slobodan unos koji `ReviewResource::genres()`
  svede na jedan oblik.
- **Obrazac igre ne smije dobiti skraćen red.** `GameResource::getEloquentQuery()` je vraćao samo kolone koje treba spisak, a isti upit puni i
  obrazac: opis, studiji, oznake, slike i trejleri su stajali prazni, i „Save changes” bi ih obrisao. Skraćivanje je zato u `light()`, samo
  nad tabelom. Cijeli obrazac slaže `Components/GameFields`, koji u bazu vraća samo ono što je stvarno promijenjeno. Čuva `GameScreensTest`.
- **Ispravka igre se upiše u `games.locked_fields`**, pa je sinkronizacija prodavnica ne vrati na staro. Spisak se vidi u obrascu kao
  „Corrected by us” i tamo se i otključava.
- **Zatvaranje u Filamentu prima argument po imenu.** `->query(fn (Builder $q) …)` dobije prazan upit iz kontejnera i ćutke ne radi ništa;
  mora biti `$query`. Filteri za platformu, opis i naslovnicu igre i status kod Broken Links zbog toga nikad nisu radili. Čuva
  `PanelToolingTest`.
- **Spajanje duplih igara prvo preseli ono što su članovi upisali.** `GameMerger::handOver()` nosi police, liste, ocjene, linkove, članke i
  vodiče na igru koja ostaje. Prije januara 2027. je brisanje kaskadom odnosilo i njih. Stara adresa i dalje vraća 410, bez preusmjeravanja.
- **Migracija koja ispravlja tekst članka ne smije ga čuvati običnim `save()`.** Čuvanje čisti cijeli tekst: starijim člancima skida centrirane naslove i podatke slika. Zato `2027_01_02_200000_links_in_the_text_that_led_nowhere` upiše tekst sa `saveQuietly()`, pa `touch()` javi sajtu da ga ponovo pročita, i radi van transakcije, da sajt ne pokupi stari. Čuva `DeadLinksTest`.
- **Brisanje člana ne smije ponijeti njegove tekstove.** Strani ključevi kaskadom brišu članke, vodiče i komentare. Zato i panel i sajt račun
  zatvaraju kroz `Services/AccountCloser`, nikad `$user->delete()` ni grupnim brisanjem.
- **Ono na šta vode tuđi linkovi ne mijenja adresu iz panela.** Slug nagradne igre i proizvoda upiše se samo pri otvaranju, a
  korisničko ime ostaje kakvo je. Kupljen proizvod se ne da obrisati: `Concerns/OpensOneRecord::kept()` kaže zašto.
- **Kategorija, SEO stranice i preusmjerenje mijenjaju se migracijom**, kroz model. Nova kategorija traži `parent_id` svoje sekcije, stranicu
  u `frontend/lib/categories.ts` i red u `page_seo`. Kategorija sa člancima se ne briše, jer bi ostali bez sekcije.
  Preusmjerenje prvo prođe `Redirect::plain()`. Promjenu adrese članka i dalje sam upisuje `ArticleObserver`.
- **Migracija koja mijenja prag ranka poslije toga zove `app(RankLadder::class)->reseat()`**; bez toga članovi ostaju na starom ranku do sljedećeg XP-a.
- **Uloge koje kod zove po imenu su zaključane** (Super Admin, Admin, Editor-in-Chief, Managing Editor, Editor, Journalist, Moderator), a uloga
  koju neko ima se ne briše.
- **Izvlačenje nagrade gleda `winner_announced_at`, a ne status.** Ručno zatvorena igra se zato može izvući, a izvučena se ne nudi ponovo.
- **Odluke u redu spiska nose klasu `tp-word`** i na telefonu stoje ispod reda (`screens.css`). Narudžbe i komentari se ne prave iz panela.
- **Panel na telefonu i tabletu (do 1024 px) ima svoja pravila** (`mobile.css`, `screens.css`), provjerena na 390 i 820 px u obje teme:
  - **Dolje je jedna traka.** Na spisku je to meni, a na obrascu dugmad za čuvanje; meni je tada lijevo gore, gdje je inače „Write”.
    Traka obrasca se hvata po `[id$='.form-actions']`, a ne po `.fi-sticky`, jer tu klasu Filament skida na dnu stranice i traka bi skočila.
  - **Red sa slikom (`tp-thumb`) je kartica:** slika i naslov, pa ispod kvačica, brojke i ikone. Nova tabela sa slikom to dobije sama,
    ako je naslov prva kolona iza slike. Kolona skrivena sa `visibleFrom('md')` se na kartici vidi tek kad je `screens.css` navede.
  - **Slova u poljima su 16 px.** Ispod toga iPhone uveća stranicu čim se polje dodirne. Ono što se dodiruje je visoko bar 44 px.
  Ove ekrane čuva `AdminScreensTest`.
- **Traka iznad spiska je jedan crveni red** (`filament/pulse.blade.php`), ista na svim ekranima: lijevo jedna tvrdnja, desno natpisi s brojem.
- **Media library je mreža slika.** Otprema ide više odjednom (`Media::keep()` pamti ime fajla i dimenzije), a prije brisanja piše ko sliku
  koristi (`Media::usedIn()`, naslovna i tekst). Naslovna se stavlja i skida iz svakog spiska članaka (`HomepagePin`). Čuva
  `ContentStudioTest`.
- **Save stoji uz dno ekrana**, a izlaz s nesačuvanim izmjenama pita. Filament širinu te trake upisuje na sam element, zato `!important`.
- **Tekst se čuva sam dok se piše** (`KeepsTheDraft`, `keep-draft-script.blade.php`): svakih deset sekundi i kad se stranica sakrije, ako se
  nešto promijenilo. Ide u `piece_drafts`, nikad u sam članak, pa objavljen tekst na sajtu ostaje kakav je. Na istom ekranu poslije piše
  „Unsaved text from …” s „Continue” i „Throw away”; vidi ga samo ko ga je pisao. Čuvanje članka briše red, a ostatak `PruneDerivedHistory`
  poslije 30 dana. Nastavak na objavljenom tekstu ne vraća status ni datum.
- **„Preview” je prava stranica sajta** (`/preview/{ključ}`, `noindex`, bez oglasa, komentara i mjerenja), u okviru s prekidačem Desktop i
  Phone. `PiecePreview` složi model koji se ne upisuje i odloži ga u keš na sat vremena. Izgled je isti `Story` iz `app/_story`, pa se ne mogu
  razići. CSP samo za tu adresu dozvoljava okvir s adrese panela (`policy()` u `next.config.ts`). Na živom se ona čita iz
  `NEXT_PUBLIC_STORAGE_URL`.
- **Zvonce javlja četiri stvari** (`BellObserver`): tekst čeka pregled, zakazan tekst je izašao, stigao je komentar, stigla je prijava. Ko je
  nešto uradio, za to ne dobije obavijest. Ove obavijesti (`AdminAlert`) se ne vide u zvoncetu na sajtu. Sve troje čuva `WritingIsKeptTest`.

**Pregled panela 2. 1. 2027. (brzina, stabilnost, sigurnost).** Čuva ga `AdminGuardsTest`.

- **Filament pravilo koje ne postoji čita kao dozvolu.** `ArticlePolicy` nije imala `deleteAny`, pa je i moderator mogao grupno obrisati
  članke. Sada svaka politika odgovara na svih dvanaest pitanja koja Filament postavlja, a test pada ako novi ekran nema politiku ili joj
  nešto nedostaje. `NewsPolicy` je obrisana: odnosila se na model kojeg nema i ništa je nije čitalo.
- **Ban zatvara i panel** (`User::canAccessPanel()`). Zato se ban ne nudi na vlastitom nalogu.
- **Nova lozinka data iz panela odjavljuje člana sa svih uređaja** (briše mu tokene), kao i kad je sam promijeni preko e-maila.
- **Izvlačenje nagrade**: drugi klik dobije poruku, a ne grešku (`AlreadyDrawn`). I ručni izbor ide pod istu bravu (`Giveaway::nameWinner()`).
- **`App\Support\PerRequest`** pamti odgovor dok traje jedan zahtjev. Ekran za pisanje je isto pitanje postavljao 5 do 16 puta; s njim
  ima 14 do 18 upita umjesto 42 do 104. U konzoli i u radniku reda je isključen, jer tamo isti zahtjev živi koliko i proces. Zato
  mjerenje iz skripte traži `APP_RUNNING_IN_CONSOLE=false`, inače pokazuje staro stanje.
- `localhost` adrese su u CORS-u samo izvan produkcije.
- **Panel živi samo na `api-beta.techplay.gg`.** `techplay.gg/admin` ne postoji i vraća 404 (izbor vlasnika, 2. 1. 2027.), da panel i javne stranice nemaju istu
  adresu. `SESSION_DOMAIN=.techplay.gg` mora ostati: sajt čita CSRF kolačić koji postavlja api-beta (`frontend/lib/client.ts`).
- **Broj uz „Filters” je na `$livewire->getTable()`**, ne na stranici. Filament uvijek ispiše i nulu; `theme.css` sakrije sivu značku.
- **Grupe u meniju** su zatvorene osim Content Studio, Game Database i Community. Izbor pamti pregledač.
- Tema je u `localStorage` pod `filament:theme:mode`. Čuva `AdminHomeTest`.
- **GTA 6, Guild Wars 2, pomoć, Analytics, rankovi, postignuća, questovi, kategorije, SEO stranica, preusmjerenja, poslovi u redu čekanja i tekstovi e-mailova nemaju ekran** (vlasnik, 1. i 2. 1. 2027.). Stranice, API, tabele i politike su ostale, a sadržaj
  se mijenja iz koda: kroz model (`HelpArticle`, `Gta6Vehicle`, `Gw2Guide` …), nikad query builderom, jer observeri osvježe sajt.
  Redovi se ne upisuju rukom na serveru bez traga: ili migracija ili `gw2:confirm`.

---

## 8. Baza

PostgreSQL 16, **120 tabela**, **2 031 MB** na produkciji. Na grani `redizajn` ih je **120** (testna baza, 29. 12.): 32 su
obrisane (vidi „Uklonjeno” u §5), a dodana je `reward_marks`.

### Stvarne brojke (7. 9. 2026.)

| Tabela | Redova |
|---|---|
| `games` | 333 198 |
| `studios` | 57 630 |
| `game_tombstones` | 61 034 |
| `game_store_links` | ~47 964 |
| `steam_achievements` | ~16 438 |
| `user_games` | 2 599 |
| `articles` | 638 (635 objavljenih, 3 nacrta) |
| `notifications` | 420 |
| `user_achievements` | 240 |
| `quests` | 53 |
| `help_articles` | 50 |
| `site_settings` | 34 |
| `categories` | 31 |
| `comments` | 22 |
| `ranks` | 20 |
| `connected_accounts` | 13 |
| `users` | 60 |

**73 od 120 tabela je prazno.** To nisu sve greške — dio je za funkcije koje još
nisu puštene (`products`, `orders`). Prazni ostaci bez modela (`videos`, `faq_items`, `seo_metas`,
`collection_goals`) su skinuti 30. 12. 2026.

### Konvencije

- `games.genres` i `games.platforms` su `TEXT[]`, indeksirani GIN-om
  (`games_genres_gin`, `games_platforms_gin`)
- Lista igara ima četiri indeksa, po jedan za svaki redoslijed. Zadani, „Top rated”, je
  `games_hub_weighed` (30. 12. 2026.), na izrazu iz `GameController::WEIGHED`. Vidi [Zamke](#16-zamke).
- `games.copy_of` (31. 12. 2026.) je id igre čiju stranicu ova ponavlja, ili prazno. Upisuje ga samo
  `games:mark-copies`, svake noći ispočetka. Vidi [SEO](#12-seo).
- `articles` i `guides` imaju `related_phrases` (json), `content_updated_at` i `seo_checked_at` (migracija
  `2027_01_02_090000`). Datum teksta je za stare članke uzet iz `content_versions`, gdje ga ima. Vidi §7.
- `games_name_idx`, `games_released_oldest_idx` i `games_released_newest_idx` (2. 1. 2027.) nose sortiranje spiska igara u panelu. Bez njih je
  svaki klik čitao svih 341.000 redova (1,2 s; sada 0,06 s). Za datum su potrebna dva, jer su igre bez datuma zadnje u oba smjera.
- `piece_drafts` (2. 1. 2027.) drži nesačuvane tekstove iz panela, po redakcijskom nalogu. Opisuje osobu, pa **ne ide** u čistu
  kopiju za dev; nalog je dobije u izvozu podataka, a zatvaranje računa je briše.
- `user_games.sources` je `json` — **ne** `text[]`
- Igre dolaze iz agregatora prodavnica (`Services/Releases/`), IGDB je bio
  jednokratni uvoz 20–21. 8. 2026, ne izvor. Staging tabele (`igdb_raw`, 8,16 M
  redova) obrisane 29. 8.; arhiva je na
  `/var/backups/igdb-archive/igdb-staging-2026-08-29.dump`
- `messages.receiver_id` je nullable (migracija `2026_12_28_090000`): poruka u grupi nema
  jednog primaoca, a stara kolona ju je odbijala, pa grupni chat nije mogao primiti nijednu
- API **nikad** ne proksira živi zahtjev prema prodavnici
- `reward_marks` (`user_id`, `reference`, unique zajedno): šta je članu već jednom plaćeno, npr.
  `game_completed:123`. Preuzeta iz Bounty knjige, da se poslije njenog brisanja ništa ne plati ponovo
- **`gta6_vehicles.vehicle_class` i `gta6_weapons.weapon_type`** puni migracija `2026_12_29_110000`, samo gdje je prazno. Oceanic i
  speargun su ostali prazni jer ne znamo šta su. Ista migracija skida ostatke tuđe stranice s početka teksta o Brianu Hederu.
- **`gta_map_spots`** (29. 12. 2026, migracija `2026_12_29_100000`) zamijenila je `gta_locations`. Migracija briše
  staru tabelu i odmah puni novu iz `database/data/gta6_map.json.gz`, pa mreža pri deployu ne treba. Jedan red je jedno
  mjesto na mapi: `key`, `kind`, `type`, `name`, `description`, `area`, `real_place`, `edition`, `x`, `y`.
- **`gta6_marks`** (29. 12. 2026, migracija `2026_12_29_182000`): `user_id` + `mark`, zajedno primarni ključ. Oznaka je
  `p:<ključ mjesta>`, `vehicles:<slug>` ili `weapons:<slug>`. Briše se s nalogom i ide u izvoz podataka.
- **Migracije `2026_12_29_180000` i `_181000`** upisuju izdavača, ulogu Managing Editor i `{games}`. Idu same pri deployu.
- `gw2_*` tabele su opisane u §21. Promjene šeme od 28. 10. 2026:
  - `gw2_sources.subject` (nullable, unique) — red je wiki link za raid, krilo,
    tamnicu ili world bossa, i vidi se tek s `checked_at`
  - `gw2_account_state.map_chests`, `.vault_listings`, `.trading_post` (jsonb) —
    Hero's Choice škrinje danas, kupovine u Vaultu ove sezone, TP šalter i nalozi
  - `gw2_products` (12 redova) i `gw2_changes` (45 redova) — urednički, svaki red
    s izvorom; početni podaci iz `backend/database/data/*.json`, učitani samo u
    praznu tabelu
  - `gw2_forge_recipes` — Mystic Forge recepti; koristi se samo red sa
    `source_url` i `checked_at`. Od 28. 10. puni je `ForgeDataset` iz
    gw2efficiency `custom-recipes` (GPL-3.0, commit 82343e2f, 7. 2. 2026):
    2.237 recepata, `checked_at` = datum commita, ne provjera u igri
  - `gw2_events.waypoint` proširen na 64 (sad je ime waypointa), nove
    `waypoint_chat_link` i `sources`; 15 world bossova unaprijed upisano, **neobjavljeno**
  - nove vrste u `gw2_reference`: `legendaryarmory`, `mapchests`, `dailycrafting`,
    `wizardsvault` (jedan red), `wizardsvault_listings`, `minis`, `outfits`,
    `skins`, `continent_maps`

---

## 9. Keš i revalidacija

Četiri sloja, i svaki može zadržati ustajali odgovor:

```
Cloudflare  →  nginx (proxy_cache za /games, /games/, /studios/, /calendar)  →  Next ISR  →  Redis
```

**Redis** je aplikacijski keš (`CACHE_STORE=redis`). Ključevi se prave i brišu
isključivo kroz `CacheService`.

**Liste imaju generaciju, ne registar** (30. 12. 2026.). Ključ liste je
`{tip}.index.g{N}.{varijanta}` (`CacheService::listingKey()`), a `forgetListings()`
samo poveća `listing-gen.{tip}`: ključevi stare generacije se više ne traže i
isteknu sami. Ranije se svaki upisani ključ pamtio u registru ograničenom na 500
stavki, pa je 501. varijanta izbacila pravu, i ta je stranica do isteka sata
pokazivala listu bez novog članka. Stranice puta kategorije prelaze 500 i bez
ikakvog crawlera. Šta smije u ključ i u upit određuje `listingInput()`: stranica
najviše `DEEPEST_PAGE` (500), filter do 80 znakova, pretraga do 100.

**Next-ov keš podataka** (`.next/cache/fetch-cache`) između dva deploya samo
raste: 145 245 fajlova i 918 MB šest sedmica nakon deploya (živi sajt, 30. 12.
2026.). `techplay-image-cache-cap` ga od tada drži ispod 3 GB, najstarije prvo,
kao i keš slika ispod 2 GB.

**nginx** kešira `/games/*` pod granicom od 4 GB s LRU izbacivanjem. Sigurno je
dijeliti između posjetilaca jer je autentikacija u `localStorage` — server ne
zna ko pita, pa je svaki odgovor ionako anoniman. `proxy_cache_lock` sabija
navalu na isti URL u jedan render.

**Stranice koje Next pravi na svaki zahtjev drži nginx** (30. 12. 2026.). `/games` (hub i
svi filteri) i `/calendar` (i mjeseci) čitaju `searchParams`, pa ih Next pravi svaki put i
šalje `private, no-cache, no-store`. Cloudflare to posluša (`BYPASS`), i svaki klik je išao
do servera i čekao render: mjereno na živom sajtu u pregledaču, `/games` 150–240 ms, a
`/calendar` 390–440 ms do prvog bajta, prema 5–40 ms za stranicu koja je negdje sačuvana.
To su dva od četiri dugmeta donjeg menija na telefonu (treće, `/login`, se isto pravi svaki
put i nije dirano). Nijedna od tih stranica ne čita kolačiće ni zaglavlja, pa je HTML isti
za svakog čitaoca. Od tada:

| Adresa | nginx drži | Pregledaču | Cloudflareu (`CDN-Cache-Control`) |
|---|---|---|---|
| `/games` s filterima, `/calendar…` | 5 min, pa osvježava u pozadini | `private, max-age=0, stale-while-revalidate=60` | `s-maxage=120, stale-while-revalidate=600` |
| `/games/…`, `/studios/…` | 1 h, kao i prije | isto (prije: `no-store`) | isto (prije: ništa) |

Par zaglavlja ide samo uz 200 (`$tp_made_page` i `$tp_made_cdn` u `nginx-site-techplay.conf`);
404, 410 i preusmjerenja prolaze kako ih Next pošalje. Zahtjev s `Authorization` zaobilazi
keš. `/login`, `/register` i `/settings` nisu dirani. Lista igara i kalendar zato mogu kasniti
do pet minuta za bazom. Deploy fronta i dalje prazni cijeli nginx keš.

**Next ISR** drži stranice prema `revalidate`; čisti se **po tagu** iz backenda.
`revalidatePath()` na dinamičkoj ruti **ne radi ništa** — to je bio tihi kvar
mjesecima.

**Cloudflare** ima pravilo koje kešira `/games/*` i **gazi zaglavlja s origina**:
mjereno 7. 9. 2026. servirao je 404 sa `cf-cache-status: HIT` i `Age: 265`
iako origin šalje `Cache-Control: no-store`. Znači svaka izmjena stranice igre
čeka istek edge keša ili ručno čišćenje. Pravilo i dalje postoji (30. 12. 2026:
`/games/<igra>` dolazi kao `HIT`/`EXPIRED`/`MISS` uz `no-store`), ali ne hvata `/games`
bez kose crte, `/calendar` ni `/studios/*`: oni su bili `BYPASS`.

**Redoslijed pri deployu je obavezan:** prvo zagrij stranice koje si mijenjao,
pa **tek onda** očisti Cloudflare. Obrnuto zakešira ustajali ISR odgovor.

### Lanac revalidacije

```
izmjena modela → Observer → RevalidationService::revalidate*()
   → POST {FRONTEND_URL}/api/revalidate
   → Bearer REVALIDATE_SECRET_TOKEN   (ne REVALIDATION_SECRET — endpoint čita oba)
   → Next čisti po tagu
```

---

## 10. Raspored poslova

Scheduler je u `routes/console.php`, radi kao `www-data`. Svaki unos ima
`onFailure` koji u log upiše `Scheduled task failed: <ime>`, a odatle red ide i u GlitchTip
(§14, „Log kanali"). Do 30. 12. 2026. je išao na Telegram, kojeg više nema.

| Kad | Šta |
|---|---|
| svake minute | `articles:publish-scheduled` |
| svake 2 min | `PollSteamPresence` |
| svakih 5 min | `FlushViewCounters`, `EnrichSteamBatch` (25 igara po grupi) |
| svakih 10 min | `analytics:rollup` |
| svakih 15 min | `sitemap:generate --content` |
| svakih 30 min | `RefreshRecentSteamPlaytime` |
| svakih 6 sati | `SendGiveawayReminders` |
| 00:05 UTC | `gw2:daily-fractals` |
| 01:30 | `games:enrich-steam` (traži nove kandidate za Steam) |
| 02:10–02:40 | čišćenje: `sanctum:prune-expired`, `queue:prune-failed`, `prune:derived-history` |
| 03:10 | `gw2:catalogue` |
| 03:20–03:28 | `users:prune-unverified`, `gw2:prices`, `gw2:curate-achievements`, `gw2:pick-indexable` |
| 03:25 | `games:mark-copies` (koja stranica igre ponavlja drugu) |
| 03:30 | `sitemap:generate` (puni), `gw2:sync-accounts` |
| 03:40 | `analytics:prune` |
| 04:15 | `achievements:sync` |
| 04:40 | `RefreshShelfPrices` |
| 04:45 | `chronicle:rebuild --stale` |
| 05:00 | `games:sync-steam-achievements` |
| 05:30 | `games:enrich-opencritic` |
| 06:00 | `games:enrich-trailers` |
| 07:30 | `games:announce` (nove igre Bingu) |
| 09:00 | `wishlist:check-releases` |
| 10:00 | `giveaways:unfinished` |
| 23:30 UTC, pon 07:00 UTC | `gw2:sync-accounts --quick` (pred reset igre) |
| ponedjeljak | `releases:sync` (03:00), `gta6:map-sync` (04:10), `releases:merge` (05:30), `games:sync-series` (06:30) |
| srijeda 04:00 | `platforms:resync` |
| petak 16:00 | `profile:send-weekly-digest` |
| nedjelja 03:00 | `seo:scan-links`: svaki link u objavljenim člancima; vodiče ne čita. Mrtav je tek kad i pravo otvaranje (GET) vrati grešku, jer guildwars2.com, arena.net i bsky.app na kratki upit (HEAD) kažu 404 za stranice koje rade. Pita po osam odjednom, a adresu iz više članaka samo jednom. Ručno se pokreće iz Broken Links (`ScanLinks`, u redu čekanja). Adresa se prije upita prevodi iz HTML-a (`&amp;` u `&`), a kod ubačene objave zalijepljen kao tekst se preskače |

**Izvan Laravela**, u `/etc/cron.d/` i systemd timerima na serveru. Skripte su u
`deployment/` i deploy ih drži u koraku:

| Kad (UTC) | Šta |
|---|---|
| svakih 5 min | `techplay-healthcheck`: procesi, sajt, backup, raspored, pali servisi, pristanak (`/consent` mora reći `denied` čitaocu iz Njemačke i `granted` čitaocu iz Bosne), disk preko 85 %, red koji stoji (preko 1000 poslova na `default` ili 200 na `live`). Javlja u privatni Mattermost kanal `techplay-updates` (adresa je u `/etc/techplay-health.env`, root 600; proba: `techplay-healthcheck --proba`), a novi pad prvo provjeri dvaput. Ako je chat ugašen, poruka čeka u `unsent.json`. Pad cijele mašine ne može javiti. Kad provjera padne ili se vrati, upiše red s vremenom u `/var/log/techplay-health.log` (`PAO    sajt — …`, `RADI   sajt — opet radi`) i izađe s 1 dok išta ne radi. Promjena koju nije uspio zapisati ne pamti se kao zapisana, pa je proba zapisati opet za pet minuta. Stanje sada: pokrenuti ga ručno |
| 02:30 | `techplay-backup` (systemd timer) |
| 04:40 | `techplay-image-cache-cap`: keš slika do 2 GB i Next-ov keš podataka do 3 GB |
| 06:20 | `techplay-googlebot-watch`: dva dana zaredom ispod 40 stranica upiše u isti `/var/log/techplay-health.log` |
| ponedjeljak 03:05 | `techplay-cf-ranges`: Cloudflare opsezi za nginx i ufw. Red koji nije mreža, ili je mreža šira od /12, odbija cijelu listu |

**Prodavnice (30. 12. 2026.).** Xboxov `sitemap.xml` vraća 403, a njihov
`robots.txt` i dalje vodi na njega, pa nove Xbox igre ne stižu. PlayStation Store
više ne šalje spisak u stranici; čita se istim upitom kojim ga traži pregledač
(`PlaystationCatalog`), a datumi i dalje sa stranice proizvoda. Upit se zove po
heš-u: ako ga Sony promijeni, `releases:sync` javi grešku s imenom prodavnice.
Sva izdanja iste igre (Deluxe, Premium…) dijele broj naslova i ulaze kao jedna
igra, s datumom običnog izdanja. Spisak ima stotinjak stavki, pa se čita cijeli
svake sedmice i tako se primijeti odgađanje. Igra koja je već izašla drugdje
zadržava svoj datum, a PS5 verzija je zaseban unos.

**Testovi rade samo na SQLite u memoriji** i odbijaju svaku drugu bazu
(`tests/TestCase.php`). `php artisan test --env=…` preskače čišćenje `.env` i 30. 12.
2026. je tako obrisao testnu bazu na dev serveru.

**Nije zakazano, pokreće se ručno:** `games:purge-adult`, `games:purge-clutter`.

---

## 11. Vanjski servisi

| Servis | Za šta | Ključ u `.env` |
|---|---|---|
| **Steam** | biblioteka, prisutnost, dostignuća, cijene | `STEAM_KEY` |
| **OpenXBL** | Xbox biblioteka po gamertagu, i bio profila za dokaz da je gamertag njihov | `OPENXBL_API_KEY` |
| **PlayStation** | trofeji preko `npsso` | `PSN_ENABLED` |
| **GOG** | biblioteka preko koda | `GOG_ENABLED` |
| **Epic** | biblioteka preko koda | `EPIC_ENABLED` |
| **Google** | prijava „Sign in with Google" | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` |
| **Discord** | OAuth prijava, bot, objave | `DISCORD_*` |
| **PayPal** | shop | `PAYPAL_*` (**sandbox**) |
| **Cloudflare Turnstile** | zaštita registracije | `TURNSTILE_*` |
| **OpenCritic** | ocjene igara | `OPENCRITIC_KEY` |
| **YouTube** | trejleri | `YOUTUBE_KEY` |
| **IndexNow** | javljanje Bingu/Yandexu | **admin → SEO → IndexNow key**, ne `INDEXNOW_KEY` |
| **Resend / Postmark / SES** | mail | `RESEND_KEY` … |
| **Slack** | obavijesti | `SLACK_*` |

**PayPal ključevi u živom `.env` više ne vrijede** (30. 12. 2026: i sandbox i živi PayPal na njih odgovaraju
`invalid_client`). Prije otvaranja shopa trebaju novi iz PayPal developer naloga, i `NEXT_PUBLIC_PAYPAL_CLIENT_ID`
na frontendu, kojeg nema: bez njega sajt PayPal nigdje ne nudi.

Jedan ključ nije vanjski servis nego dogovor između naša dva procesa:
`ANALYTICS_INGEST_TOKEN` mora biti **isti** u `backend/.env` i
`frontend/.env.local`. Frontendov GA relej njime potpisuje kopiju svakog
pogotka koju šalje backendu (vidi §19). Ako nije postavljen, prijem je ugašen —
endpoint vraća 404, a ne otvorena vrata.

`php artisan env:validate` provjerava da je sve što aplikacija stvarno traži
zaista postavljeno. Izlaz 1 znači „sajt ovako ne može raditi” i prekida deploy;
nedostajuća integracija je upozorenje i ne prekida ništa.

---

## 12. SEO

### Pravila za svaku stranicu (29. 12. 2026.)

- **Naslov do 60 znakova, opis do oko 155.** Prvo ono što ljudi upisuju u pretragu, bez praznih fraza i bez tvrdnji koje
  stranica ne ispunjava. Naslov iz `page_seo` je konačan; naslov iz koda dobije `| TechPlay`.
- **Jedan vidljiv H1 koji kaže šta je stranica.** Gdje je dizajn kratak („Release Calendar"), ostatak je u `.sr`.
- **Podaci za pretraživače** idu kroz `components/Ld.tsx`: `trail()` je putanja, `listing()` lista. Recenzija je `Review`
  čiji je predmet `VideoGame`. Prosjek ocjena se ne navodi gdje ga nema.
- **Članak bez svog naslova za Google** pretvara „Ime - review" u „Ime Review" (`_story/meta.ts`).

### Liste igara

- **„Best …" se slaže po ocjeni s težinom glasova**: `(glasovi × ocjena + 25 × 6,9) / (glasovi + 25)`
  (`GameController`, `TRUST` i `AVERAGE`). Goli prosjek je na vrh stavljao igre s pet glasova.
- **U indeks idu samo stranice s vlastitim tekstom** u `app/games/facets.ts`. Svaka druga riječ u adresi radi za čitaoca, ali je
  `noindex`. PS5 i Switch imaju svoje; `/playstation-5` i `/nintendo-switch` vode na njih (301).
- **`?page=N` je prava stranica**, s vlastitom kanonskom adresom. „Load more games" je običan link koji skripta dopuni; do 40.
  strane je u indeksu. Link ima `data-stay`, pa ga pravila za učitavanje unaprijed preskaču.
- **Naslov igre** kaže samo ono što stranica zaista ima (vrijeme prelaska, zahtjevi, trailer): `aboutGame()` i `fit()`.

### Mjeseci u kalendaru

`/calendar/january-2027` je stranica za „games coming out in January 2027". Otvara isti kalendar na tom mjesecu, a ispod je lista
po danima, koje na `/calendar` nema. Mjesec s manje od tri dana s igrama je `noindex`. Stara adresa `?month=2027-01` i dalje radi, a
kanonska joj je nova. Imena mjeseci su u `lib/months.ts`; ne uvoziti ih iz `lib/calendar.ts`, jer on povlači serverski kod.

### Sitemapi

`sitemap.xml` je ono što vidi Google. `sitemap-all.xml` je isti indeks plus sve igre, u 7 fajlova po 50 000: **303 146 adresa**
(29. 12. 2026.). `Game::indexable()` namjerno izostavlja igre s opisom kraćim od 50 znakova nakon skidanja tagova.

- **`sitemap-games-sought.xml`** (oko 14 700) su igre koje ljudi zaista traže, po pravilu `Game::scopeSought()`. Piše se noću.
- **`sitemap-all.xml` nije u robots.txt**, jer taj red čitaju svi. Prijavljuje se ručno u Bing Webmaster Tools.
- **`<lastmod>` samo kad je tačan.** Stranica bez pravog datuma izmjene ga nema. Google prestane vjerovati cijeloj mapi čiji su
  datumi uvijek „danas".
- **Nema `noindex` adresa u mapi.** Liste žanrova u `SitemapController::GENRES` i `facets.ts` mijenjaju se zajedno.
- **Lista obrisanog naloga** ostaje čitljiva, ali je `noindex` i nije u mapi.
- **Slovo van ASCII-ja u adresi igre se kodira** (`metal-gear-solid-%CE%B4-snake-eater`), u mapi i u canonicalu. Ima ih 225.
- **Testovi na devu prepišu `public/sitemap*.xml` probnim podacima.** Poslije njih pokreni `php artisan sitemap:generate`.

`games:announce` svako jutro u 07:30 javi Bingu i ostalima (IndexNow) nove i najavljene igre, jednim zahtjevom.

### Google vidi samo dio igara

Klikovi s Googlea su sa 95 (16. 8. 2026.) pali na 2 (18. 8.) i nisu se vratili; prosječno mjesto je palo s 32. na 67. Ručne kazne u
Search Consoleu nema, a 18. 8. je krenulo Googleovo ažuriranje protiv spama. Uzrok nije potvrđen; najsumnjivije je 300 000 stranica
igara koje imaju malo više od preuzetog opisa. Zato od 29. 12. 2026. Google smije u indeks staviti samo tražene igre.

- **Prekidač je `config/seo.php`, `google_games`:** `sought` ili `all`. Kad se baza popuni, stavi `all`, pa `config:cache` i
  `sitemap:generate`.
- **Tražena igra** (`Game::scopeSought()`) je ona o kojoj smo pisali, s 50+ glasova, među 3% najpopularnijih, ili nova (90 dana i sve
  najavljene) s popunjenim podacima: opis od 200 znakova, naslovnica, slike, studio i platforma.
- **Ostale nose `<meta name="googlebot" content="noindex, follow">`.** Opšti `robots` je i dalje `index`, pa Bing zadržava sve.
  API to kaže poljem `for_google`; mapa i stranica pitaju isto pravilo.
- **Od dvije stranice iste igre Google dobije jednu** (31. 12. 2026.). Ista igra je u bazi dva puta kad je donesu i avgustovski
  uvoz i prodavnica (`caaahr` i `caaahr-2`), a `releases:merge` takve parove ne vidi. `games:mark-copies` upiše u `copy_of` koja
  stranica ostaje; druga izlazi iz mape i dobija `noindex` za Google. Ništa se ne spaja i ne briše.
  - Kopija je kad je **opis isti i jedno ime počinje drugim**, ili kad su **ime i studio isti**, dani unutar godine, a bar jednu je
    donijela prodavnica. Sam opis nije dovoljan (Pokémon Winds i Waves ga dijele), a ni samo ime (dvije igre se zovu Rogue Reels).
  - Ostaje ona o kojoj smo pisali, pa ona s kraćim imenom (igra prije prologa), pa uvezena, pa popularnija.
  - U fajlovima svih igara (`sitemap-all.xml`) kopije preskače PHP, ne upit: uslov kojeg nema u `games_indexable_slug_idx`
    digne svaku hiljadu redova s 0,6 na 900 ms.
  - Ako bi ispalo više od desetine stranica, naredba ne upiše ništa i javi grešku. `--dry-run` samo ispiše parove.
- **`popularity` ide od 0 do 10 000** (stoti dio procenta), ne od 0 do 100.
- **Posjete s Googlea brojati u Search Consoleu, ne po refereru u nginxu**: tamo su i prijave preko Googlea i skeneri koji se lažno
  predstavljaju kao google.com.

### robots.txt

Piše ga `SitemapController::ROBOTS`. Zabranjeni su `/api/`, `/admin`, `/proxy/`, `/consent` i `?_rsc=` (Googlebot je za dvije
sedmice 258 puta čitao `/consent`). `meta-externalagent` i `Amazonbot` su zabranjeni svuda.

- **Bot kojeg imenuje posebna grupa ne čita grupu `*`.** Zato se Googlebot i Bingbot ne imenuju: ranije su tako smjeli i ono što
  je svima ostalima bilo zabranjeno.
- **`/login` i `/register` se ne zabranjuju**, jer su `noindex`, a to bot vidi samo ako smije otvoriti stranicu.

### Obrisane igre vraćaju 410

Next **nema `gone()`** — postoje samo `notFound()`, `forbidden()` i
`unauthorized()` — pa stranica ne može vratiti 410 ni na koji način. Zato to radi
nginx:

```
php artisan games:gone-map            piše mapu u storage/app/nginx/
deployment/sync_gone_games.sh         instalira je i reloaduje, uz nginx -t
```

Mapa nosi ~60 900 slugova; `location ^~ /games/` provjerava `$tp_game_gone` i
vraća 410. Deploy je regeneriše. `GameObserver::deleted()` piše nadgrobnu ploču
pri svakom brisanju — ranije su ih pisale **samo dvije purge naredbe**, pa je
svaki drugi put brisanja ostavljao URL koji zauvijek vraća 404.

### Google Analytics

Prvostrani relej: biblioteka se servira sa `/proxy/gtag`, a mjerenja idu na
`/proxy/ga/g/collect` (`transport_url`) pa ih server prosljeđuje Googleu kroz
`after()`. Bez toga svaki ozbiljni blocker odbija beacon. `_uip`/`_uipv6` se
dodaju serverski, inače bi cijeli svijet pao pod jedan datacentar u Njemačkoj.

**Consent Mode v2**: zadano stanje servira nginx na `/consent`, po zemlji čitaoca, a mijenja ga Googleov CMP (§19).
Rečenica koja je ovdje stajala, da GA broji samo one koji su kliknuli na naš banner, važila je do 20. 9. 2026.

**Redizajn mjeri isto što i stari sajt** (upoređeno 30. 12. 2026, `main` prema `redizajn`): isto mjerenje
(`G-0J974Y0X23`), isti redoslijed u `<head>` (`consentBootstrapScript()`, `/consent`, `gtag('config')` s
`transport_url`, `/proxy/gtag`, Clarity samo na techplay.gg) i istih 16 hostova u CSP-u. Dvije stvari su falile i vraćene su:

- **Događaji prvih koraka idu i u GA**, kategorija `activation_funnel` (`mark()` u `lib/newcomer.ts`), ne samo u naš
  brojač.
- **`d1_return`** se šalje jednom, kad se član vrati dan ili dva poslije registracije (`cameBack()`, zove ga
  `components/Session.tsx`).

Dva događaja starog čarobnjaka, `wizard_xbox_submitted` i `wizard_pick_started`, nemaju više korak koji bi ih poslao.

### Stanje u pretrazi (7. 9. 2026.)

| | |
|---|---|
| indeksirano | 56 355 |
| nije indeksirano | 338 358 |
| klikova dnevno | 1–2 (bilo ~100 do 17. 8.) |
| Googlebot | ~290 zahtjeva dnevno, od toga 77 stranica igara |
| stranica igara s ičim **našim** | **1 967 od 295 023** (0,7 %) |

17. 8. 2026. je Cloudflare počeo servirati 403 „Just a moment…” izazov i Google
je oslijepio na oko dvije i po sedmice. Danas je tehnički čisto — `index, follow`,
bez `X-Robots-Tag`, vatrozid propušta sve CF opsege — ali indeks se nije vratio.
Pri 77 stranica dnevno jedan prolaz kroz katalog traje deset godina.

---

### Novi autor

Uloge su Spatie, ne kolona `users.role` (ona je zaobilazila dozvole i ugašena je
28.08.2026). Pet uloga; tri pišu:

| Uloga | admin panel | piše | objavljuje |
|---|---|---|---|
| Journalist | da | da | da |
| Editor | da | da | da |
| Editor-in-Chief | da | da | da |

> **Journalist objavljuje sam** (vlasnikova odluka, 30. 12. 2026.). Dozvola
> `publish articles` i `ArticlePolicy::publish()` postoje, ali ih forma ne pita:
> polje Status nudi „Published” svakome ko smije uređivati članak. Tako je
> namjerno; ko to promijeni, mijenja kako redakcija radi.

Uz njih postoji **Managing Editor** (od 29. 12. 2026): titula bez ijedne dozvole, daje se pored prave uloge. Zbog nje na
stranicama o nama uz Adija piše „Managing Editor", a „Editor-in-Chief" samo uz Nenada.

**Počni od Journalista.** Od Editora ga dijeli samo dozvola koju forma ne pita;
Editor-in-Chief uz to nosi `delete articles` i `manage users`.

Tri polja se lako pomiješaju:

- `display_name` — **potpis ispod teksta** („Adi Zeljković")
- `name` — nadimak/handle („Chroniclus"), ne ide u potpis
- `author_slug` — **URL stranice autora**, `/author/adi-zeljkovic`; jedinstven,
  slugifikovano `display_name`. Mijenjati ga poslije znači mijenjati URL.

`User` nema observer ni `booted()` kuke — kreiranje ne okida ni dobrodošlicu ni
Discord ni XP.

**Lozinku ne postavljati ručno.** Napravi nalog s nasumičnom lozinkom koja se
nigdje ne ispisuje, pa pošalji link:

```php
$u = new User();
$u->name = 'Emir'; $u->username = 'emir';
$u->display_name = 'Emir Muhamedagić'; $u->author_slug = 'emir-muhamedagic';
$u->email = 'emir@techplay.gg';
$u->password = Hash::make(Str::random(48));
$u->email_verified_at = now();   // vlasnik pravi nalog kolegi, nema šta da potvrđuje
$u->save();
$u->assignRole('Journalist');

Password::sendResetLink(['email' => $u->email]);   // vrati passwords.sent
```

Mail ide kroz vanjski SMTP (`mail.thefutura.llc`), pa na ovoj mašini nema
`mail.log` — `passwords.sent` znači da ga je SMTP prihvatio, ne da je mailbox
primio. Postoji li `emir@techplay.gg` kao sanduče je stvar mail servera.

## 13. Deploy

```bash
techplay-deploy.sh              # sve
techplay-deploy.sh frontend     # samo jedan dio
techplay-deploy.sh --no-pull    # kad je već povučeno
```

Sa Windowsa: `./deployment/push_and_deploy.ps1`.

### `globals.css: Missed semicolon` nije CSS greška — nego `.static-archive`

**Ovo je ispravka ranijeg zapisa.** 29.09. je ovdje pisalo da build pada zbog
memorije. To je bilo pogrešno: jedan od pokušaja jeste pao na OOM, pa je to
izgledalo kao uzrok, a swap je „popravio" stvar slučajno.

Pravi uzrok, dokazan 02.10.:

```
CssSyntaxError: tailwindcss: app/globals.css:1:1: app/globals.css:2:53664: Missed semicolon
```

`globals.css` je ispravan. Pozicija je u **proširenom** izlazu, iza Tailwindovih
vlastitih fajlova (27.442 + 17.453 + 8.382 ≈ 53.277 bajta).

**Lanac:**

1. `deploy_frontend.sh` arhivira `.next/static` u `frontend/.static-archive/`
   da otvorene kartice prežive deploy (bez toga `ChunkLoadError`).
2. Ta arhiva **nije bila u `.gitignore`**.
3. **Tailwind v4 skener preskače ono što `.gitignore` preskače** — tako nikad i
   ne čita `.next`. Arhiva je bila jedini build artefakt koji je smio čitati.
4. U njoj su stari minifikovani CSS chunkovi i `woff2` fontovi. Skener iz njih
   vadi kandidate za imena klasa:
   `.rounded-[var(--radius-<U+FFFD><0x01>A)]` i još dvadeset šest sličnih.
5. Tailwind ih ispiše kao pravila. **Dvadeset sedam kontrolnih bajtova u CSS-u.**
6. Tek u **produkciji** Tailwind pusti izlaz kroz **Lightning CSS**, koji
   kontrolni bajt u selektoru odbija:
   `Unexpected token Delim('\u{1}')`.

**Zato se ne vidi lokalno ni u `npm run dev`** — nijedno ne optimizuje. Isti
izvor, isti paketi, ista verzija: lokalno zeleno, na serveru pad.

**Popravka je jedan red** u `frontend/.gitignore`: `.static-archive/`.

**Kako se prepoznaje.** Ako `next build` padne na CSS-u a fajl je očigledno
ispravan, reprodukuj van builda — i obavezno s `NODE_ENV=production`, jer bez
njega prolazi:

```bash
cd frontend
cat > d.mjs <<'EOF'
import postcss from "postcss";
import tw from "@tailwindcss/postcss";
import fs from "node:fs";
try {
  const r = await postcss([tw({})]).process(fs.readFileSync("app/globals.css","utf8"), { from: "app/globals.css" });
  console.log("OK", r.css.length);
} catch (e) { console.log("GRESKA", e.reason, e.column); }
EOF
sudo -u techplay env NODE_ENV=production node d.mjs
```

Pa onda pusti izlaz kroz `lightningcss` — on imenuje tačan bajt i liniju, dok
postcss samo kaže „Missed semicolon" na mjestu koje ne znači ništa.

**Pravilo koje iz ovoga slijedi:** svaki build artefakt koji ostaje u
`frontend/` mora biti u `.gitignore`, inače ga Tailwind čita. To važi i za
privremene kopije — zato `.next.*` stoji uz njega.

### Snimak `.next` prije builda — od 28. 10. ga pravi skripta

`next build` **briše `.next` u mjestu** prije nego išta kompajlira, dok živi
server i dalje servira iz njega. Pad na pola ostavlja živi build bez
`.next/static` i bez `BUILD_ID`: stranice se i dalje vraćaju (proces ih drži u
memoriji), ali **svaki CSS i JS odgovara 500**, a restart procesa u tom stanju se
ne bi ni podigao. Tačno to se desilo 28. 10. — vidi
`docs/incidenti/2026-10-28-build-obrisao-css.md`.

`deploy_frontend.sh` sada, prije `npm run build`:

1. napravi hardlink snimak živog `.next` u
   `/var/www/.techplay-build-snapshots/next.prev` — **izvan `frontend/`**, jer sve
   što ostane u projektu Tailwind čita (vidi gore). Bez `cache` foldera (njega
   build ne dira) i **samo ako postoji `BUILD_ID`**: pokvaren `.next` ne smije
   pregaziti zadnji dobar snimak;
2. ako build padne na **`ENOTEMPTY`** — sudar sa živim serverom koji upisuje ISR
   osvježenje u `.next` dok ga build briše — pokuša **još jednom**;
3. ako build padne i drugi put, ili na bilo čemu drugom, **vrati cijeli snimak**
   (dva preimenovanja, keš ostaje), **ne restartuje pm2** i izađe s greškom.
   Živi sajt ostaje na prethodnom buildu, kompletan.

Ručno vraćanje, ako ikad zatreba:

```bash
cd /var/www/techplay/frontend
rm -rf .next && cp -al /var/www/.techplay-build-snapshots/next.prev .next
chown -R techplay:techplay .next
```

A ako fali samo `.next/static` (CSS/JS daju 500), dovoljno je:
`sudo -u techplay cp -rn .static-archive/. .next/static/`.

Skripta radi, redom: `git pull` kao root → **sama sebe zamijeni novom verzijom**
ako se promijenila → **vraćanje vlasništva** → `composer install` i build admin
teme → migracije, `config:cache`, `route:cache`, `view:cache`, `env:validate` i
**mapa obrisanih igara**, sve kao `www-data` → logrotate, cron skripte, PHP
postavke, supervisor → restart Octanea i `queue:restart` → build fronta →
restart procesa → čišćenje nginx keša za `/games/` → čišćenje Cloudflarea →
provjera da stranice vraćaju 200.

Od 30. 12. 2026:

- **Jedan deploy u isto vrijeme** (`flock`). Drugi, iz drugog terminala, ne počne.
- **Nepoznat cilj staje s greškom.** Ranije je `techplay-deploy.sh fronted`
  značio „ne uradi ništa i javi da je sve zdravo”.
- **`/var/log/techplay-deploys.log`** ima red po deployu: kad, šta, s kojeg commita
  na koji, i kako je završio (`OK`, `NEZDRAV`, `PAO-na-redu-N`). Bez toga se
  poslije lošeg deploya ne zna na šta se vraća.
- **Build fronta koji se ne digne za 60 sekundi vraća prethodni** iz snimka i kaže
  da li se vratio. Ranije je sajt ostajao bez builda dok neko ne vidi.
- **`.env` koji je link zaustavlja deploy.** `chown` i `chmod` idu za linkom, pa
  bi provaljena aplikacija mogla sebi pokloniti tuđi fajl.
- **Mapa obrisanih igara i lista Cloudflare opsega se čitaju red po red** prije
  nego ih nginx pročita kao root (`sync_gone_games.sh`, `cf-ranges.sh`).
  `nginx -t` provjerava da li se fajl parsira, ne šta radi.
- **nginx konfiguracije deploy ne instalira.** `deployment/nginx-*.conf` se na
  server stavljaju ručno, `nginx-limits.conf` prvi, jer ostale traže njegove zone.
  `nginx-site-techplay.conf` traži i `snippets/techplay-consent-js.conf` i mapu u
  `conf.d/zz-techplay-consent.conf` (§19); oba su već na serveru, a u repozitoriju su
  `nginx-consent-js.conf` i `nginx-consent-map.conf`.
- **Skripta je na živom serveru prošla sva tri dijela 30. 12. 2026.**, pri objavi redizajna
  (`backend`, `frontend`, `discord`, svaki uz `--no-pull`). Dva koraka su pri tome pala i
  ispravljena su; vidi „Objava redizajna".

Frontend polovina ide kroz `deployment/deploy_frontend.sh`, koja nosi arhivu
chunkova (da otvoreni tabovi ne dobiju `ChunkLoadError`), brisanje `fetch-cache`
(bez toga izmjene iz admina ne stižu na sajt), čišćenje nginx i Cloudflare keša,
i provjeru da stranice traže samo ono što postoji.

**`deploy.sh` je penzionisan** (29. 8. 2026.) i samo ispisuje gdje da se ide:
gradio je kao onaj ko ga pokrene — preko SSH-a root — pa je ostavljao root-ov
`.next` u techplay stablu i reloadovao rootov prazan pm2.

**Izmjena `.env` traži i `route:cache`** — bez toga pada admin panel, jer
Livewire ruta ovisi o `APP_DEBUG`.

**Octane se restartuje sa `supervisorctl restart`, ne `octane:reload`** —
reload curi konekcije na bazu (197 zombija u avgustu 2026).

---

### Proba objave redizajna (30. 12. 2026.)

Rađena na dev kutiji, s kopijom žive baze bez ličnih podataka u zasebnoj bazi (`techplay_proba`).
Baza dev sajta nije dirana, a produkcija je samo čitana.

**Šta je prošlo**

- **Migracije:** 21 na čekanju, sve prošle za 3 s (najduža 1 s). 149 tabela → 109: 43 obrisane,
  3 nove (`gta6_marks`, `gta_map_spots`, `reward_marks`).
- **Ono što mora ostati je ostalo isto**, po otisku prije i poslije: 872 članka (tekst, adrese,
  status, autori, vrijeme objave), 42 ocjene recenzija, 341.030 igara, vodiči, 57.630 studija,
  korisnici, biblioteke, liste, mediji.
- **Promijenjeno namjerno:** ocjene članova ×2 (skala do 10), značke 67 → 45, kategorije 31 → 20
  (forum), preusmjerenja 22 → 20 (dva koja su skrivala članke), postavke 44 → 25.
- **Uslovi koji postoje samo na živoj bazi**, provjereni brojanjem: čuvari migracije
  `2026_12_30_100000` su svi 0, nijedan strani ključ ne odbija brisanje, `reward_marks` dobija 441 red.
- **Paketi:** `composer.lock` mijenja 101 verziju (Laravel 12.62 → 12.78, Filament 5.6 → 5.12,
  Octane 2.17 → 2.28). Ne traži se nova PHP ekstenzija, a PHP na živom (8.4.27) je dovoljan.
- **Okruženje:** redizajn ne čita nijedno ime iz `.env` koje sadašnji sajt već ne čita.
  Sva obavezna imena su na živom popunjena.
- **API iz migrirane kopije:** 83 od 83 javne GET rute zdrave pod Octaneom 2.28 na FrankenPHP 1.13.3
  (isti kao živi), 400 zahtjeva po 20 odjednom bez greške.
- **nginx:** živo stablo s dva fajla iz repoa prolazi `nginx -t` (isti nginx 1.24.0) i radi ispred
  redizajna: `/api/v1` → Laravel, ostali `/api` → Next, `/consent` po državi, obrisana igra 410,
  ograničenje vraća 429.

**Šta je proba našla.** Oboje je ispravljeno u `nginx-site-techplay.conf`: 502 na svakoj stranici igre
(premali bafer za zaglavlja) i ograničenje keša pregledača, koje nije bilo u produkcijskom fajlu.

**Šta proba ne pokriva**

- `techplay-deploy.sh` od početka do kraja na živom rasporedu (vlasništvo, pm2, supervisor).
- Redove članova: kopija je bez ličnih podataka, pa su te staze provjerene brojanjem i pravilima
  stranih ključeva, ne izvršavanjem.
- Build fronta na živoj mašini (gradi se na devu, ista glavna verzija Nodea).
- Cloudflare na zoni techplay.gg i nova zaglavlja.
- Bota prema pravom Discordu.

**Redoslijed na dan objave**

1. `pg_dump -Fc` žive baze. Obrisane tabele se drugačije ne vraćaju. Sačuvati i dva stara nginx fajla.
2. nginx, dok je još stari sajt: `nginx-limits.conf` → `/etc/nginx/conf.d/techplay-limits.conf`, pa
   `nginx-site-techplay.conf` → `/etc/nginx/sites-available/techplay`, `nginx -t`, reload. Stari sajt pod
   `/api` koristi samo `/api/v1` i `/api/revalidate`, pa mu izmjena ne smeta. Provjeriti `/consent` i
   zaglavlja kroz Cloudflare.
3. `main` na `redizajn` (fast-forward), push, na serveru `git pull --ff-only`.
4. `bash deployment/techplay-deploy.sh backend --no-pull`, zatim `sudo -u www-data php artisan cache:clear`,
   zatim `frontend --no-pull`, zatim `discord --no-pull`. `cache:clear` prazni samo Redis bazu 1 (keš
   aplikacije); sesije i redovi poslova su u bazi 0. Dok se front gradi, nekoliko minuta stari front radi
   na novom backendu.
5. Poslije: `gw2:catalogue --force`, sitemap u Search Console i Bing, GA Realtime, popunjenost oglasa.

**Povratak:** zaustaviti Octane i radnike, vratiti dump, vratiti kod na `3e66430a`, objaviti, vratiti stare
nginx fajlove. Gubi se sve što je upisano poslije dumpa.

### Objava redizajna (30. 12. 2026.)

Objavljeno oko 11 h po našem vremenu, commit `e290e84b`, redoslijedom iz probe. Od backupa do novog sajta
12 minuta; sama izmjena baze nekoliko sekundi.

- **Backup prije svega** je u `/var/backups/techplay-golive/` na živom serveru:
  `techplay-pre-redizajn-2026-12-30.dump` (301 MB, 149 tabela, provjeren čitanjem), stari nginx fajl,
  `etc-before.tgz` (nginx, supervisor, cron, logrotate, php postavke, stare skripte) i `commit.before`.
  Povratak ide odatle. Ne brisati dok se ne isproba povrat iz redovnog backupa.
- **Stanje poslije:** 109 tabela, 0 migracija na čekanju, 872 članka, 341.030 igara, 842 korisnika. Svi
  sitemapi 200, 50 nasumičnih adresa iz njih 200, bot je registrovao 18 komandi, `techplay-healthcheck` sve OK.
- **Nekoliko sekundi grešaka** između migracije i restarta Octanea (stari kod traži `threads`). Očekivano.
- **Server je restartovan isti dan** zbog zakrpa koje su čekale (kernel 6.8.0-147 → 155, `libc6`, `dbus`).
  Vratio se za 41 sekundu i svi servisi su se sami podigli: nginx, PostgreSQL, Redis, supervisor (Octane,
  Reverb, dva radnika), pm2 (`pm2-techplay`, front i bot) i GlitchTip u Dockeru. Prethodni restart je bio 25. 10.
- **Poslije restarta je nadzor javljao da backup „još nijednom nije završio".** systemd poslije restarta
  više ne zna kad je `techplay-backup.service` zadnji put završio (`ExecMainExitTimestamp` je prazan do
  sljedećeg noćnog pokretanja), a provjera je čitala samo to. Backup od te noći je uredno otišao na Storage
  Box u 02:36 UTC. Provjera u tom slučaju sada pita journal, koji preživi restart
  (`last_job_in_journal()` u `deployment/healthcheck.sh`).
- **Telegram je odbijao token za obavijesti** (`401 Unauthorized` na `getMe`, provjereno 30. 12. 2026.), pa
  na telefon nije stizalo ništa: ni kvar iz nadzora, ni greške aplikacije. Od kada, ne zna se. Vlasnik je
  isti dan odlučio da se Telegram više ne koristi, i **uklonjen je iz koda**: log kanal `telegram` i njegove
  dvije klase, `services.telegram`, provjera u `env:validate`, te slanje iz `healthcheck.sh`,
  `googlebot-watch.py` i `backup.sh`. Šta je ostalo umjesto njega piše u §14, „Log kanali".
  Isti dan je backend povezan s GlitchTipom, koji do tada od njega nije primio ništa.
  **Na serveru je isti dan sklonjeno** (ručno, nije u deployu; objava `3a60ffe0`): `LOG_STACK=daily,telegram`
  → `daily` i `TELEGRAM_ALERT_*` iz `backend/.env`, fajl `/root/.telegram_alerts`, `TELEGRAM_*` iz
  `/etc/techplay-backup.conf`, `storage/logs/telegram-dedup.log`, a u
  `/etc/netdata/health_alarm_notify.conf` je tada ugašen Telegram (Netdata je uklonjena 2. 1. 2027). Stari fajlovi su u
  `/root/2026-12-30-telegram-speed/` na serveru. `App\Support\LogStack` ime `telegram` izbacuje iz
  `LOG_STACK` i kad ga `.env` još navodi, jer bi inače svaki upis u log pao s „Log [telegram] is not
  defined". Samog bota kod Telegrama može obrisati samo vlasnik (BotFather).

**Šta je zapelo, a proba nije mogla pokazati**

1. **Composer i git kopija u `vendor`.** `vendor/nette/utils` je na živom bio instaliran iz izvora (git),
   u vlasništvu `www-data`. Composer ide kao root, git odbije tuđi repozitorij („dubious ownership") i cijela
   instalacija se vrati. Ispis je bio samo spisak opcija, jer je skripta uzimala `tail -2`. Proba to nije
   vidjela jer je pravila svjež `vendor`. Kopija je sklonjena u `/root/golive/`, paket je sada iz arhive, a
   skripta gitu daje dozvolu za taj jedan proces i kod pada ispisuje ono što composer zaista kaže.
2. **Front i `rm -rf .next/cache/fetch-cache` dok server piše u njega.** Keš aplikacije je bio upravo
   ispražnjen, stari sajt je sve ponovo dohvatao, i brisanje je palo s „Directory not empty". Drugi pokušaj
   je prošao. Skripta sada folder prvo preimenuje, pa briše.

U oba slučaja je stari sajt radio dalje.

**Šta je provjera poslije objave našla**

- **CSP je odbijao dio oglasa.** AdSense neke oglase traži kroz `fetch()` i crta ih u SafeFrameu na
  `<hash>.safeframe.googlesyndication.com`. `connect-src` nije imao `googleads.g.doubleclick.net`, a
  `frame-src` nije imao taj host, pa su pri jednom otvaranju naslovnice tri banera odbijena, dok su se na
  sljedećem popunila. Isto je važilo i za stari sajt. Ispravljeno u `next.config.ts` i objavljeno isti dan
  (`4e0c7acc`); u tri svježa otvaranja naslovnice poslije toga nema odbijenih zahtjeva.

**Ostalo poslije objave:** sitemap prijaviti u Search Console i Bing, GA Realtime i popunjenost oglasa
pogledati u panelima (vlasnik); nadzor izvana, koji jedini može nekoga probuditi (vlasnik); probni povrat
iz backupa, pa tek onda brisanje `/root/golive` i `/var/backups/techplay-golive`.

**Brzina klika (30. 12. 2026.).** Vlasnik je poslije objave primijetio da klik na vijest ili na donji meni
„malo zastane". Mjereno na živom sajtu, origin je brz (ISR stranica 5–25 ms), a čekalo se na dva mjesta:

1. **`/consent` na svakoj stranici.** To je sinhrona skripta u `<head>`, išla je s `private, no-store`, pa je
   svaki prikaz stranice čekao put do servera i nazad prije prvog crtanja: 60–150 ms. Na stranici koju
   pregledač već ima (dokument 5–6 ms) to su bile dvije trećine čekanja. Sada je `private, max-age=1800`:
   pregledač je pita jednom u pola sata, a Cloudflare je i dalje ne čuva (§19).
2. **`/games` i `/calendar` su se pravili na svaki zahtjev** i zaobilazili Cloudflare (§9).

U probi na dev serveru (drugi nginx sa živim stablom i ova dva fajla): `/consent` i dalje odgovara po
državi, a devet adresa je prvi put `MISS` (32–258 ms), drugi put `HIT` (3–5 ms). **Oba fajla se
instaliraju ručno** (`nginx-site-techplay.conf` i `nginx-consent-js.conf`).

**Instalirano na živom serveru isti dan (14:00 UTC), mjereno poslije na techplay.gg** u istom pregledaču
(Firefox bez prozora, 390×844, brza veza):

| | Prije | Poslije |
|---|---|---|
| `/games`, prvi put: do prvog bajta / do prvog crtanja | 150–237 ms / 267–523 ms | 34 ms / 147 ms |
| `/calendar`, prvi put: do prvog bajta / do prvog crtanja | 386–443 ms / 510–633 ms | 30 ms / 128 ms |
| Stranica koju pregledač već ima: do prvog crtanja | 108–143 ms | 73–91 ms |
| Članak koji Cloudflare nema: do prvog bajta / do prvog crtanja | 108–122 ms / 221–260 ms | 181–195 ms / 284–295 ms |

Zadnji red nije diran i razlika je put od Cloudflarea do servera tog trenutka: članak je na Cloudflareu 300 s
(Nextov `revalidate`), pa prvi klik poslije toga ide do servera. To je ono što je od čekanja ostalo. Duže
čuvanje na Cloudflareu traži da se adresa članka tamo čisti pri izmjeni, što danas radi samo deploy.

Kroz Cloudflare: `/consent` je `BYPASS` s `private, max-age=1800`; `/games`, `/calendar` i `/studios/…`
dolaze do `HIT`. `/games/<igra>` je još neko vrijeme stizala sa starim `no-store`, jer Cloudflareovo pravilo
za `/games/*` drži svoju kopiju (viđena starost 19 min). Stari nginx fajlovi su u
`/root/2026-12-30-telegram-speed/`; povratak je kopiranje ta dva fajla nazad i `systemctl reload nginx`.

**Očišćeno 30. 12.:** mrtav Redis red `moby-enrich` (183.254 posla; Redis 174 MB → 63 MB), log GlitchTip
radnika u Dockeru (4,4 GB; Docker logovi nemaju ograničenje veličine, pa će opet rasti) i dva stara fajla
u `frontend/` koja nisu u repozitoriju: prazan `children` i `ecosystem.config.js` iz aprila. Taj drugi je
bio čitljiv svim lokalnim korisnicima i u njemu su stajali stari Cloudflare token (nije onaj koji se danas
koristi) i `REVALIDATE` tajna koja jeste današnja.

**Pregled servera 2. 1. 2027.** RAM je zdrav: najmanje slobodno za upotrebu u sedam dana bilo je 1,9 GB od 7,7, bez ijednog
OOM-a. Najviše procesora, baze i diska nije trošio sajt nego nadzor.

- **Netdata je uklonjena istog dana** (izbor vlasnika: „to neću da koristim"). Mjerila je sve svake sekunde, čuvala 2,2 GB
  historije koju niko ne gleda, a njen modul za PostgreSQL je od 29. 8. potrošio oko devet sati rada baze. Skinuti su
  paketi, repozitorij, korisnik, uloga `netdata` u PostgreSQL-u i nginx `stub_status` na 8081. Server nadzire
  `techplay-healthcheck` (svakih 5 min), a historiju procesora i RAM-a čuva `sysstat` (`sar -r`, `sar -u`).
- **Docker logovi imaju granicu** od 2 × 10 MB po kontejneru (`deployment/glitchtip/docker-compose.override.yml`,
  na serveru u `/opt/glitchtip/`). Ne čitati `docker logs` na fajlu koji je ručno skraćen: dockerd zavrti
  cijelo jezgro i čitanje ne završi, a proces ostane i kad se SSH prekine.
- **Obrisano:** npm i pip keš roota, apt keš, slika `postgres:16-alpine` koju ništa ne koristi, ostaci
  postavki 20 starih kernela. Disk s 22 na 17,5 GB, zajedno s Netdatom.
- **`VACUUM (ANALYZE)`** na velikim tabelama; šest ih nije imalo statistiku.
- **`games.views`** je u indeksima `games_views_idx` i `games_hub_popularity`, pa nijedan upis pregleda ne može biti
  HOT: 11,5 miliona izmjena od augusta, svaka prepisuje svih 26 indeksa. Košta oko 40 s baze dnevno, pa nije
  hitno; riješiti uz čišćenje kataloga.
- **Ažuriranje i restart iste večeri** (20:40 UTC, sajt nedostupan oko 30 s): 95 paketa, kernel 6.8.0-155 → 163,
  FrankenPHP 1.13.3 → 1.14.3, PHP za Octane 8.4.29, za radnike 8.4.28, Node 24.24. Prvo je sve prošlo na dev serveru (testovi,
  Octane pod opterećenjem), pa na živom; PHP ekstenzije su prije i poslije iste. Swap je poslije restarta prazan.
- **Obrisano uz to:** PHP 8.3, `/root/frankenphp-migration` i fajlovi skinutih dodataka u `backend/public`.
- **PPA `ondrej/php` je označen kao „deprecated"** i `apt-get update` ga zbog toga odbija. PHP za radnike i `artisan`
  (`php8.4`) otuda više ne dobija zakrpe dok se izvor ne zamijeni. Octane nije pogođen: njegov PHP je iz drugog izvora.
  **Zamijenjen je iste večeri** s `packages.sury.org` (isti održavalac), prvo na devu pa na živom: PHP 8.4.29, moduli isti.
  Poslije svake nadogradnje PHP-a restartovati i Reverb: deploy restartuje Octane i radnike, a njega ne, pa drži stari PHP.
  Stari izvor i spisak paketa su na serveru u `/root/php-source-2027-01-02/`.
- **`games:enrich-trailers` je svako jutro stao prije kraja**, a razlog se nije vidio: bio je zapisan kao upozorenje, a živi
  server čuva samo greške (`LOG_LEVEL=error`). Sada je greška i nosi YouTubeov naziv razloga, npr. `quotaExceeded`.
- Stare postavke, stari PHP i FrankenPHP (`php-zts-frankenphp-1.13.3.tgz`), kopija dvije obrisane tabele i spisak paketa
  prije ažuriranja su na serveru u `/root/server-2027-01-02/`.

## 14. Sigurnost i tajne

- **Sanctum bearer tokeni**, token u `localStorage`. Nema server-side sesije za API.
- **Token nikad ne ide u adresu.** Poslije Googlea i Discorda adresa nosi kod koji važi
  jednom i dvije minute (`SignInHandover`), a stranica ga mijenja za token na `POST /auth/exchange`.
  Adrese s `token`, `code`, `email` ili `signature` ne idu u Analytics ni Clarity, a te stranice šalju
  `Referrer-Policy: strict-origin`.
- **Vanjsku prijavu završava samo pregledač koji ju je počeo.** `OauthHandshake` ostavi kolačić `tp_oauth`
  (HttpOnly, 10 minuta); povratak bez njega ide na `/login?error=oauth_expired`.
- **Greška vanjske prijave je u adresi samo kod** (`oauth_cancelled`, `oauth_email_taken`…, i `with=discord|google`), a
  rečenice su u `frontend/lib/signin.ts`. Nikad ne ispisivati tekst iz adrese: stranica za prijavu traži lozinku.
  Član koji je već prijavljen vraća se u Postavke, jer ga `/login` odmah šalje dalje i poruka se izgubi.
- **Discord** ubacuje člana na server samo pri prvom povezivanju, ne pri svakoj prijavi. Skida se na `DELETE /auth/discord`
  (Postavke, Connections). Battle.net prijava je obrisana 29. 12. 2026; niko je nije koristio.
- **Xbox se veže tek kad je dokazan.** `xbox/connect` samo vrati kod i čeka u kešu 24 sata, a red u `connected_accounts`
  nastane kad `xbox/verify/confirm` pročita kod iz biografije profila. Stari redovi bez `metadata.verified_at` ostaju, ali
  se ne uvoze i ne vide na profilu (`ConnectedAccount::proven()`); pravi vlasnik takav red preuzima.
- **Javno se vidi `display_name`, inače `username`.** Kolona `name` drži ime s Googlea ili Discorda i ne izlazi
  uz komentar, ocjenu ni prema botu. Urednici ispod članaka su izuzetak.
- **Novac se provjerava kod nas:** webhook
  zatvara narudžbu samo kad se iznos i valuta slažu, najviše tri otvorene narudžbe s plaćanjem pouzećem.
- **Slike:** najviše 8192 px po strani; zamijenjena slika profila ili liste briše se s diska. `ImageOptimizer` ne otvara
  sliku veću od 12 megapiksela: GD drži oko 4 bajta po pikselu, a radnik ima 128 MB. Takva slika ostaje kakva je
  stigla, uz red u logu.
- **Ko je osoblje odlučuje samo admin** (30. 12. 2026.). Polje Roles vidi samo admin, a `UserManagementPolicy` ne da
  nikome ispod admina da mijenja ili briše adminov nalog. Ranije je Editor-in-Chief (`manage users`) mogao sebi
  označiti Super Admin ili vlasniku postaviti lozinku. Čuva `StaffAccountsTest`.
- **Ban iz admina se stvarno upisuje.** Tri kolone bana namjerno nisu `fillable`, a ekran je snimao masovnom
  dodjelom: prekidač se mogao uključiti i snimiti bez greške, a član je nastavljao. `EditUser` ih piše kroz `forceFill`.
- **Obrisan nalog ne čuva lozinku.** Red ostaje da tekstovi zadrže autora; hash prave lozinke zamijenjen je
  nasumičnim, a adresa više nije potvrđena.
- **`/system/health` svima kaže samo `ok` ili `degraded`.** Dužinu reda, broj neuspjelih poslova i tekst izuzetka
  vidi samo ko pošalje `X-Internal-Token`.
- **Adresa za povratak poslije prijave ide kroz `lib/inside.ts`**, kao i link u obavijesti i povratak s Googlea i
  Discorda. Vidi [Zamke](#16-zamke).
- **`/_next/image` čita samo `/storage/` s našeg hosta** (`next.config.ts`, `lib/shot.ts`) i samo kvalitet 75.
  Ranije su na spisku bili i Discordov CDN, Gravatar, `ui-avatars` i svaka putanja na našem hostu, pa se preko nas
  mogla tražiti obrada slike s bilo kojeg od njih. Tuđe slike idu direktno, s `unoptimized`.
- **Preusmjerenje je obična adresa ili se ne snima** (`Redirect::plain()`). Next svaki aktivni red ugradi u ruter,
  koji `:`, `(`, `*`, `+` i `{` čita kao obrazac; jedan koji ne može parsirati ruši cijeli build. `next.config.ts`
  preskače red koji je stigao drugim putem i to ispiše.
- **Pretraga je doslovna.** `%` i `_` su u LIKE-u džokeri i svaka pretraga ih je propuštala kako su ukucani: sam `%`
  je tražio svaki red, 258 ms na tabeli igara. Gasi ih `SanitizationService::like()`, u deset kontrolera.
- **Tekst koji se ispisuje kao HTML čisti se na ulazu,** kao tijelo članka: opisi koraka vodiča (`GuideObserver`),
  opis giveawaya i tijelo GW2 vodiča.
- **Ograničenja brzine:** chat (nova prepiska 20/min, poruka 60/min, reakcija 120/min), potvrda plaćanja 10 u 10
  minuta, PayPal webhook 120/min. U nginxu `/_next/image` 15/s po adresi (`techplay_img`) i `/proxy/ga` 5/s
  (`techplay_hits`); zone su u `deployment/nginx-limits.conf` i **na živom serveru još nisu instalirane**.
- **CI** (`.github/workflows/ci.yml`) uz testove pokreće `pint --test`, `composer audit` i
  `npm audit --omit=dev --audit-level=high`. Radi na `main`; deploy ga ne čeka.
- **Vlasnikove odluke poslije pregleda 30. 12. 2026:** admin panel za sada ostaje bez drugog faktora; Journalist smije
  objaviti (vidi [Novi autor](#novi-autor)); povrat iz backupa se isprobava kad redizajn bude na produkciji; vanjski
  nadzor dostupnosti uvodi vlasnik. `deployment/server_import_db.sh`, koji je iza jednog pritiska tipke brisao živu
  bazu i preko nje učitavao dump s laptopa, obrisan je.
- **Još otvoreno:** backup na Storage Boxu nije šifrovan; CSP dopušta `unsafe-inline`; `/admin` se otvara i preko
  `techplay.gg`.
- **Turnstile** štiti registraciju; ako fali `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
  dugme ostaje sivo i korisnik nema kako napraviti nalog. `env:validate` sada
  poredi obje polovine ključa.
- **Samo Cloudflare smije na 80 i 443** (ufw, 22 opsega). Lista se poredi sa
  `cloudflare.com/ips-v4` i `ips-v6`.
- **DNS, SPF, DKIM, DMARC i MX za techplay.gg se ne diraju** — ni kroz plugin, ni
  kroz Cloudflare, ni „da se poboljša isporuka”. Isto važi za SMTP postavke.
  Za sve što dodiruje DNS ili SMTP — pitati prije nego uraditi.
- **Tajne se pišu direktno na server**, ne kroz chat.
- `game_tombstones` i `MailSuppression` su podaci koji se ne brišu bez razloga.

### Log kanali

Produkcija radi na `LOG_LEVEL=error`, pa se sve ispod toga **baca**. Zato
postoji kanal **`connections`** (dnevni, `debug`, 14 dana) za dijagnostiku
povezivanja platformi — globalni nivo ga ne može ugasiti. Bez njega su dvije
istrage PlayStation kvara otvorile prazan fajl.

**Greške idu u fajl i u GlitchTip, i nikome na telefon** (30. 12. 2026.). Kanal `telegram` je uklonjen
s botom, a `LOG_STACK` treba biti `daily`. Šta gdje ostaje:

- **Greške backenda:** `storage/logs/laravel-<datum>.log` i **GlitchTip, projekat „Backend"**. Kanal `stack`
  piše i u kanal `sentry` (Sentry SDK, nivo `error`) svuda gdje postoji `SENTRY_LARAVEL_DSN`; to odlučuje
  `App\Support\LogStack`, ne `.env`. Tako stižu neuhvaćeni izuzeci (Laravelov handler ih upiše u log s
  izuzetkom u kontekstu), uhvaćeni koje neko upiše s `'exception' => $e`, i obični `Log::error()` redovi
  (pali zakazani posao, giveaway koji nije izvučen). **`bootstrap/app.php` namjerno ne zove
  `Integration::handles()`**: zajedno s kanalom bi svaki neuhvaćeni izuzetak stigao dvaput. Čuva
  `tests/Feature/ErrorsReachTheTrackerTest.php`.
- **Do tog dana GlitchTip od backenda nije primio ništa**, iako su SDK i DSN bili tu i komentar u
  `LoggingService` tvrdio da stiže: projekat „Backend" je imao 0 zapisa, „Frontend" 2.826. Ništa SDK-u nije
  predavalo greške, a niko nije primijetio jer se vjerovalo Telegramu, koji je odbijao token.
- **Ako GlitchTip ne odgovara,** upis u log se vrati bez izuzetka (odbijena veza: 12 ms na dev serveru).
  Događaj se šalje u istom zahtjevu, pa navala grešaka znači i navalu zahtjeva prema GlitchTipu na istoj mašini.
- **Greške frontenda:** GlitchTip, projekat „Frontend".
- **Kvar servisa, backupa, rasporeda, diska:** Mattermost kanal `techplay-updates` i `/var/log/techplay-health.log` (§10), godinu unazad.
- **Giveaway koji je istekao a nije izvučen:** red u logu jednom dnevno (pa i u GlitchTipu) i značka u admin meniju.

Ništa od toga nikoga ne budi. To može samo nadzor izvana, ili obavijesti koje se podese u samom GlitchTipu.

---

## 15. Testovi

```bash
php artisan test                        # sve
php artisan test --filter TestName
vendor/bin/pint                         # formatiranje
```

**1 144 testa prolaze**, 2 preskočena (30. 12. 2026, grana `redizajn`). PHPUnit, SQLite u memoriji.

Frontend nema test alat — provjera je `npx tsc --noEmit`, `npx eslint` i
`npm run build`. **`npm run build` lokalno pada** na `ECONNREFUSED` prema
127.0.0.1:443 jer prerender traži backend; to je ograničenje lokalnog okruženja,
ne kvar.

Testovi koji čuvaju skupo naučene stvari:

| Test | Šta brani |
|---|---|
| `PublishHappensOnceTest` | dupli fan-out pri objavi |
| `ConnectingFitsInsideTheRequestTest` | budžet povezivanja ispod Octaneovog stropa |
| `PlayStationLinkingActuallyWorksTest` | Sonyjev stvarni oblik odgovora |
| `MembersScoreOutOfTenTest` | skala članova je 1 do 10 i prosjek se više ne duplira |
| `HeldCommentSaysSoTest` | zadržani komentar kaže da je zadržan i ne curi |
| `CommentPayloadTest` | tačan spisak polja koja komentar šalje |
| `ReplayingAGameTest` | ponavljanje se broji i ne može se farmati |
| `DeletedGamesAnswerGoneTest` | nadgrobne ploče i nginx mapa |
| `CollectionCountsPayloadTest` | svaki izračunat broj stvarno stigne do klijenta |
| `AboutPageTellsTheTruthTest` | brojke na /about se broje, ne pamte |
| `Gw2ConnectionTest` | GW2 ključ ne izađe u odgovoru; brzi prolaz ne prebriše puni; nepoznat ključ nije „ArenaNet ne odgovara" |
| `Gw2AdvisorTest` | `access` nije istina o ekspanzijama; alati za branje nisu ascended slotovi |
| `UserDataExportTest` | nijedan kredencijal ne izađe u preuzetoj datoteci |
| `Gw2MasteryArithmeticTest` | potrošene mastery tačke se slažu sa onim što nalog prijavljuje |
| `Gw2RecipeTreeTest` | zaliha se oduzme tačno jednom, ma kroz koliko grana materijal stigao |
| `Gw2SessionPlanTest` | zadati budžet se ne prekoračuje; pravilo bez procjene nije besplatno |
| `SignInHandoverTest` | kod za prijavu važi jednom, dvije minute, i token nikad nije u adresi |
| `OauthHandshakeTest` | tuđi povratni link ne prijavi nikoga |
| `XboxOwnershipVerificationTest` | upisan gamertag ne veže ništa dok kod nije u biografiji; pravi vlasnik preuzima |
| `DiscordSignInTest` | odustajanje nije greška, povratnik se ne vraća na server, veza se može skinuti |
| `ReviewScoreTest` | primjer iz specifikacije daje 9,1; stara recenzija ne gubi ništa kad se otvori i snimi |
| `Gta6ProgressTest` | dva uređaja pune jednu listu; niko ne čita ni ne mijenja tuđu; briše se s nalogom |
| `PageSeoCountsTheGamesTest` | broj igara u opisima je živ, i nijedan ukucan nije ostao |
| `Gw2PublicPagesTest` | sitemap navodi tačno ono do čega indeks dolazi; javno ne traži nalog |
| `SteamOpenIdCallbackTest` | Steam ID se čita samo iz onoga što je Steam potpisao, i samo za naš callback |
| `StaffAccountsTest` | Editor-in-Chief ne dodjeljuje uloge i ne dira adminov nalog; ban se upiše, vidi i skine |
| `ClosedDoorsTest` | po jedan test za svaka vrata zatvorena u pregledu 30. 12. 2026: health, obrisan nalog, odgovor na komentar, preusmjerenja, prevelika slika, indeks za „Top rated” |
| `ArticleCacheInvalidationTest` | izmjena članka briše njegov ključ i povlači sve liste sekcije |
| `AuthorizationHolesTest` | nepotpisan ili istekao link ne potvrđuje adresu; u pregledaču on i link otvoren dvaput vode na stranicu, ne na JSON |

### Probe s pravim nalozima (30. 12. 2026.)

Rađene na devu, vlasnikovim nalozima i bez vlasnika. Živi sajt je samo čitan.

| Šta | Kako | Ishod |
|---|---|---|
| **GW2 ključ** | kroz pravu formu, pa puno čitanje i svih 19 stranica alata | prolazi; nađena poruka za nepoznat ključ (§21, Nalog) |
| **Xbox** | nepoznat gamertag, izdavanje koda, potvrda dok koda nema u biografiji | prolazi do koraka koji traži vlasnika (upis koda u Xbox bio); prije dokaza se ništa ne veže |
| **Uvoz Xbox i Steam biblioteke** | u prazan nalog i preko postojećeg | 110 igara s Xboxa kao na živom, 193 sa Steama (živi 194); ponovljen uvoz ništa ne duplira |
| **Discord prijava** | pravi ključevi i pravi profil kroz naš callback, u transakciji koja se poništi | prvi dolazak, povratak, zauzet nalog, veza iz postavki, odustajanje i skidanje veze prolaze |
| **Turnstile** | Cloudflareovi testni ključevi, prijava i registracija kroz widget | prolazi; s ključem koji uvijek odbija forma to kaže i crta novu provjeru |
| **Mail za potvrdu** | red `urgent`; link otvoren ispravan, dvaput, istekao i oštećen | prolazi; nađen JSON na drugom otvaranju (§20) |

**Nije isprobano, jer traži vlasnika:** Discord, Google i Steam prijava u pravom pregledaču (njihova lozinka; za
Discord i povratna adresa dev domene u Discordovom portalu), Xbox kod u biografiji, ponovno vezivanje PlayStationa,
GOG-a i Epica (proba bi mogla potrošiti žive tokene) i PayPal (ključevi ne vrijede, §11).

Turnstile se na devu pali s `TURNSTILE_ENABLED=true` i Cloudflareovim testnim ključevima u `backend/.env`
(`1x00000000000000000000AA` za stranicu; tajni `1x0000000000000000000000000000000AA` uvijek prolazi, a
`2x0000000000000000000000000000000AA` uvijek odbija), te `NEXT_PUBLIC_TURNSTILE_ENABLED=true` i
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` u `frontend/.env.local`, pa `techplay-build`. Poslije probe se vraća na `false`.
---

## 16. Zamke

Stvari koje se ne vide iz koda i koje su plaćene greškama. Ovo je najkorisniji
dio dokumenta.

### Živi `vendor` nije onaj koji proba napravi

Proba objave pravi svjež `vendor`, a živi nosi istoriju. Na objavi redizajna 30. 12. 2026. composer je stao
na `vendor/nette/utils`, koji je nekad instaliran iz izvora: git kopija u vlasništvu `www-data`, koju git
odbije kad composer ide kao root. Prije velike nadogradnje paketa pogledaj `find vendor -maxdepth 3 -name .git`
na živom serveru. Isto važi za sve što proba kopira čisto, a živi server ima od ranije.

### Adresa slike ne smije zavisiti od toga ko pita

`asset('storage/...')` uzima host iz trenutnog zahtjeva, a odgovor se kešira.
Jedan upit API-ju preko `127.0.0.1:8000` je tako 29. 12. 2026. upisao u keš
naslovnice adrese koje nijedan pregledač ne može otvoriti, i četiri kartice u
„Latest” su ostale bez slike. Adrese uploada zato pravi `App\Support\UploadUrl`
iz `APP_URL`, a `PictureAddressTest` to čuva. Na dev kutiji API pitaj preko
`http://192.168.0.32:8000`.

### „Počinje s `/`” ne znači da ostaje na sajtu

Pregledač `\` čita kao `/`, a tab i novi red u adresi izbaci. Zato su
`/\evil.example` i `/<tab>/evil.example` za njega `//evil.example`, drugi sajt,
iako oba počinju jednom kosom crtom. Adresa za povratak se zato provjerava tako
što je `new URL(adresa, naš host)` ostavi na našem hostu (`lib/inside.ts`),
nikad regexom.

### supervisor ubija poslije deset sekundi ako mu se ne kaže drugačije

`stopwaitsecs` nije bio postavljen, pa je `supervisorctl restart` svakom radniku
davao deset sekundi. Posao od pet minuta je prekidan na svakom deployu i vraćao
se poslije `retry_after` s jednim pokušajem manje. Vrijednost mora biti duža od
najdužeg posla tog reda.

### `*.log` u logrotateu hvata i Laravelove dnevne fajlove

`laravel-2026-12-30.log` već rotira Laravel. logrotate ga je s `*.log` rotirao
još jednom, i na živom serveru je ostalo 185 fajlova `…-YYYY-MM-DD.log.1` koje
niko ne briše. Obrazac je sada `*[a-z].log`: samo fajlovi bez datuma u imenu.

### Next predaje slug onako kako ga adresa piše

`params` nosi slug **već kodiran**. `encodeURIComponent(slug)` ga je kodirao drugi put, API je dobio ime koje ne postoji, i 225
igara sa slovom van ASCII-ja („Metal Gear Solid Δ", „Wer weiß denn sowas") je vraćalo 404, iako su neke bile i u sitemapu.
Popravljeno 31. 12. 2026. u `record()` (`lib/game.ts`): prvo dekodiraj, pa kodiraj. Isto rade `/lists` i `_section`.

### Indeks na izrazu radi samo ako je izraz isti do razmaka

„Top rated” je zadani redoslijed liste igara i nije imao indeks: paralelni prolaz
kroz svih 341 000 redova i sortiranje, 310 ms po nekeširanoj stranici. S
`games_hub_weighed` je 0,4 ms (dev kutija, 30. 12. 2026.). Izraz u indeksu je
`GameController::WEIGHED`, slovo po slovo, i u upitu ne smije imati vezane
parametre. `ClosedDoorsTest` poredi dva stringa, jer indeks koji se razlikuje za
jedan razmak jednostavno nije korišten i ništa to ne javi.

### Cloudflareove liste opsega nemaju zadnji novi red

`ips-v4` i `ips-v6` se ne završavaju novim redom, pa su spojene davale red
`131.0.72.0/222400:cb00::/32`, koji ufw odbije. `cf-ranges.sh` svakoj dodaje
novi red, i odbija cijelu listu ako ijedan red nije mreža.

### `email_verified_at` se ne može postaviti kroz `create()`

Kolona **nije u `$fillable`**, i to namjerno: ona odlučuje je li adresa
dokazana, pa je nijedno tijelo zahtjeva ne smije postaviti. Posljedica je da
`User::create(['email_verified_at' => now()])` **ne pukne — tiho je odbaci**.

Tri toka prijave su radila tačno to, jedan od njih s komentarom
`// Verified via Discord` pored linije koja ništa nije radila. Rezultat: **2 od
6 naloga** koji su došli kroz Discord nemaju potvrđenu adresu, a iz koda se
činilo da je imaju. Nađeno 10. 9. 2026. dok se pisala Google prijava.

Piše se **poslije** stvaranja i eksplicitno:

```php
$user->forceFill(['email_verified_at' => now()])->save();
```

Isto vrijedi za `update()`. Ako dodaješ kolonu koja nosi lični podatak, vidi i
`AccountDeletionErasesEverythingTest` — on upiše probni podatak u svaku
tekstualnu kolonu i traži da nijedan ne preživi brisanje naloga. Uhvatio je
`google_id` i `google_avatar` isti dan kad su nastali.

### Octane ubija zahtjev na 30 sekundi

Nema `config/octane.php`, pa vrijedi Octaneov default:
`config('octane.max_execution_time', 30)`. Radnik se **ubija**, ne vraća grešku —
veza pukne, nginx upiše **502 bez tijela**, a naša poruka nikad ne bude
napisana. U logu izgleda kao pad servera.

Svaki zahtjev koji zove tuđi API mora stati ispod toga **zbrojem svih poziva**.
I `retry(2, …)` su **tri** pokušaja, ne dva.

| | Prije | Sada |
|---|---|---|
| PlayStation | 50 s | 22 s |
| Epic | 63 s | 8 s |
| GOG | 78 s | 14 s |
| Xbox | 94 s | 10 s |

Sinkronizacije zadržavaju duge budžete — one su u queueu gdje strop ne postoji.

### Octane radnik ima 128 MB — i badge u meniju se računa na svakoj admin stranici

Od 1. 11. 2026. svaka admin stranica poslije prijave vraćala je 500. U
`storage/logs/octane.log` je stajalo `Allowed memory size of 134217728 bytes
exhausted`, a u `laravel.log` ništa, jer je to fatal koji Laravel ne stigne
zapisati. Badge „Duplicate games" (do 29.12.2026. „Release Calendar") pita `GameMerger::candidates()` za parove
koje treba presuditi. Ta funkcija je hidrirala **svaku** igru s `match_key`
zajedno s linkovima prodavnica: 8.377 igara i 8.635 linkova, 187 MB. Keš od
15 minuta nije pomogao, jer računanje pukne prije nego što se išta upiše.

Popravka (2. 11.): parovi se traže nad id-jem, ključem i imenima prodavnica
(`DB::table`), a modeli postaju samo igre koje uđu u par. Mjereno na
produkciji: 0,3 s i 62 MB, prije 3,3 s i 187 MB. Čuva je
`GameMergerTest::test_candidates_carry_only_what_a_verdict_reads`.

Pravilo: sve što se crta na svakoj admin stranici (navigation badge, render
hook, widget na dashboardu) ne smije učitavati tabelu koja raste. Ako mora
brojati nešto skupo, broji se u SQL-u ili u scheduleru, ne u PHP-u.

### `createFromFormat('Y-m')` uzme današnji dan

Bez uzvičnika Carbon dan popuni današnjim. Od 29. do 31. u mjesecu kraći mjesec
tako preskoči u sljedeći: `/calendar?month=2027-02` je 29. 12. 2026. vraćao mart.
Mjesec se zato čita sa `'!Y-m'`, u kalendaru i u `releases:sync --from/--to`.
Čuva ga `CalendarTest::test_a_short_month_is_reachable_from_the_end_of_a_long_one`.

### Cloudflare pojede tijelo 502 i 504

Zamjenjuje ih svojom stranicom. Poruka poslana s tim statusom **nikad ne stigne
do browsera**. Zato greške tipa „nismo uspjeli pročitati tvoj nalog” idu kao
**503**, koji prolazi — i iskreniji je, jer nije bad gateway.

Isto tako Cloudflare **kešira 404** na `/games/*` uprkos `no-store` s origina.

### PlayStation: `me` nije putanja koju Sony prihvata

Sonyjev token je JWT i **nema `sub`** — id naloga je claim **`account_id`**.
Puni set claimova: `account_id, account_uuid, age, authz_c, client_id, dcim_id,
env_iss_id, exp, grant_type, iat, is_child, iss, jti, legal_country, locale,
user_device_ip, ver`.

Profil se traži na `/userProfile/v1/internal/users/{accountId}/profiles` —
`me` na toj putanji vraća **400**. Zbog te dvije greške povezivanje PlayStationa
nije radilo **nijednom** do 4. 9. 2026.

### `actingAs` traje do kraja testa

Poslije njega običan `getJson` je i dalje prijavljen kao taj korisnik. Test koji
provjerava da nešto ne curi „odjavljenom čitaocu” tako prolazi iz pogrešnog
razloga. Rješenje: `$this->app->get('auth')->forgetGuards()`.

### `Http::fake()` se dodaje, ne zamjenjuje

Drugi poziv ne gazi prvi — **prvi registrovani stub pobjeđuje**. Za dva različita
odgovora na isti URL koristi `Http::sequence()`.

### `revalidatePath()` na dinamičkoj ruti ne radi ništa

Radi samo brisanje po tagu.

### Prepisivanje po hostu i `usePathname()`

Na `help.techplay.gg` prepisivanje je serversko, pa je `pathname` uvijek `/`,
nikad `/help`. Za prepoznavanje sekcije koristi `useSelectedLayoutSegment()`.
Prva verzija je isporučila zaglavlje sajta na subdomen s linkovima koji tamo
vraćaju 404.

### `libpcap` i IPv6

`tcp[tcpflags]` u tcpdump filteru hvata **samo IPv4**. `www.google-analytics.com`
se na ovom serveru razrješava na IPv6, pa je mjerenje s tim filterom pokazalo
nulu prometa koji je zapravo tekao. Koristi `ip6 and tcp port 443`.

### Dvije Tailwind klase za isto svojstvo

Imaju istu specifičnost, pa odlučuje redoslijed u stylesheetu. Sastavljaj iz
zajedničkih dijelova, nikad ne dodaji „override” na kraj.

### Ista klasa u dvije komponente

Meni „Add to library" i panel GTA mape su se oba zvala `.lm__p`. Produkcijski build spoji stilove, pa su pravila menija
razvukla dugme „Only" preko cijele liste na mapi, ali samo na dodir. Meni se sada zove `.bmenu`. Prije nove kratke
klase pretraži `app/**/*.css`.

### Element koji se vidi tek nakon hidracije

Cookie banner je isporučivan sa `opacity: 0` i pojavljivao se tek kad framer-motion
odradi animaciju — dakle poslije hidracije. Ko ode u prve dvije sekunde, nikad ga
ne vidi. Isto je jednom bilo i sa samim GA tagom. **Ako element odlučuje o nečemu
mjerljivom, mora biti vidljiv iz HTML-a.**

### `$get` u Filament formi se ne smije tipizirati

Filament v5 ubacuje `Filament\Schemas\Components\Utilities\Get`.
**`Filament\Forms\Get` u ovoj verziji ne postoji** — ime izgleda očigledno tačno
i očigledno je pogrešno. Tipiziran tako, cijela stranica vraća 500.

Podmuklo je što se otkrije tek kad je neko otvori: greška nastaje pri **gradnji
forme**, ne pri učitavanju klase, pa `php -l` prolazi i svi testovi logike
prolaze. Dvanaest testova je bilo zeleno dok se ekran nije mogao otvoriti.

Ostatak koda koristi netipizirani `$get` i to je ispravno — ubacivanje radi koja
god klasa da se prosljeđuje.

Zato **svaki novi Filament ekran treba test koji ga otvori i traži 200** — logika
koja radi iza stranice koja se ne otvara nije funkcija.

### Preusmjerenje nikad ne stoji ispred objavljenog članka

Dva objavljena članka se nisu mogla otvoriti skoro cijelu 2026: naslov je
promijenjen pa vraćen, i dvije adrese su slale jedna na drugu.
Zato postoje dva puta:

- **Adresa članka** (`/news/…`, `/reviews/…`, `/hardware/…`, `/guides/…`): kad se
  objavljenom članku promijeni adresa, `ArticleObserver` sam upiše preusmjerenje.
  Sajt pita `GET /redirects/follow` **tek kad članka na toj adresi nema**, pa važi
  odmah i članak uvijek ima prednost. Više promjena zaredom prati do kraja.
- **Sve ostalo** (`Redirect::inForce()`) sajt čita **pri gradnji**
  (`next.config.ts`), pa novi red važi tek od sljedeće objave. Red koji vodi nazad
  na sebe se izostavlja.

### Novi Filament resurs se ne pojavi dok se keš ne prebuildi

`bootstrap/cache/filament/panels/admin.php` drži spisak svih resursa, stranica i
widgeta koje panel poznaje. Napravi se jednom i onda mu se vjeruje — pa novi
resurs **ne postoji u meniju** ma koliko puta deployao. Fajlovi jesu na serveru,
klasa se učitava, `Filament::getPanel()->getResources()` je vidi iz konzole, a
menija nema.

Otkriveno 11.09.2026. s dva nova ekrana koja su bila živa i nevidljiva; keširani
fajl je bio od 09.09.

`techplay-deploy.sh` sada radi `php artisan filament:cache-components` uz
`config:cache` i ostale. Ako se ikad opet desi, to je prva komanda za pokrenuti —
i poslije nje `supervisorctl restart techplay-octane:*`, jer Octane drži stari
panel u memoriji.

### Mjerenje sa servera ne prolazi kroz Cloudflare

Javno ime vraća 403 izazov serverskim zahtjevima. Mjeri na `127.0.0.1:8000` sa
`Host` zaglavljem.

### Brisanje jednog dijela odnese i sve što je bilo pored njega

Commit `22e628f2` (02.03.2026) zove se *"remove leaderboard, center layout to
single column"* i skinuo je 183 linije sa `GiveawayClient.tsx`. Ljestvica je
bila **3** od njih. Ostalih 180 bio je desni stubac oko nje: bodovi učesnika,
šansa za dobitak, niz dana, referral link i dugme za dnevni bonus.

Ništa nije puklo i ništa nije prijavljeno. `POST /giveaways/{slug}/daily-bonus`
je nastavio raditi i odgovarati **šest mjeseci**, samo ga ništa na sajtu nije
zvalo; `handleClaimDailyBonus`, `handleCopyReferral`, `streakProgress` i
`RING_CIRCUMFERENCE` su cijelo to vrijeme stajali u fajlu, izračunati i
neiskorišteni. Ko bi ušao u nagradnu igru, ne bi dobio nikakvu potvrdu da jeste.

Vraćeno 09.09.2026. Pouka je opštija od nagradnih igara: **kad se briše jedan
element, provjeri šta je bilo u kontejneru oko njega** — i ako ostane funkcija
koju niko ne zove, to nije mrtav kod nego ekran koji je nestao. ESLint na ovom
projektu ne prijavljuje neiskorištene lokalne funkcije, pa nije ni imao ko reći.

---

### `specializations` i `skills` su objekti, `equipment` je lista

Isti odgovor `/v2/characters?ids=all`, različiti oblici. `equipment` i
`crafting` su liste; `specializations` i `skills` su **objekti po modu igre** —
`pve`, `pvp`, `wvw`, svaki sa svojim setom.

```sql
-- provjereno na živom liku 28. 9. 2026.
select jsonb_typeof(equipment), jsonb_typeof(specializations) from gw2_characters;
--  array | object
```

Ko čita build mora izabrati mod. Tretiranje kao ravne liste pročita pogrešan mod
ili ništa — `jsonb_array_length` na tome baci `cannot get array length of a
non-array`.

Uz to: Agony Resistance se sabira **isključivo** iz `equipment`, jer je to ono
što lik trenutno nosi. Sabiranje infuzija iz neaktivnog šablona bi prijavilo
oklop koji igrač nema na sebi.

### `updateOrInsert` prepiše `created_at` i na update putu

Vrijednosti iz drugog argumenta se primjene na **oba** puta. Zato je
`created_at` na `gw2_accounts` bio prepisivan svaki put kad bi neko ponovo
povezao ključ, a na `gw2_characters` **na svakoj sinhronizaciji**.

Taj datum ograničava dokle historija napretka može da dosegne, pa je to jedini
ovdje koji se ne smije micati. Rješenje je provjeriti postoji li red i onda
`update` ili `insert` — ne `updateOrInsert`.

### Dva formata za isti trenutak u jednom odgovoru

`last_synced_at` dolazi kroz Eloquent cast i serijalizuje se kao UTC ISO-8601;
`last_full_sync_at` je dolazio sa sirovog query builder reda, kao string koji je
PostgreSQL zapisao. Tako natpis „sinhronizovano prije 2 sata" promaši za dva
sata. Sirovi redovi se moraju `Carbon::parse`-ovati prije nego odu klijentu.

### Izvoz podataka čita query builderom, pa `$hidden` na modelu ne radi ništa

`UserDataExportService` vuče redove sa `DB::table(...)->get()`. Eloquentov
`$hidden` se tu **ne primjenjuje**, pa su `connected_accounts` i
`user_integrations` slali `access_token` i `refresh_token` u preuzetu datoteku.

Šifrovano, pa nije odmah upotrebljivo — ali šifrat tuđih Steam, Discord i GW2
kredencijala nije njegov da mu se preda u zipu, i ostaje dešifrabilan dokle god
je `APP_KEY` isti.

Rješenje je `SECRET_BY_TABLE` u servisu. Test provjerava **cijeli serijalizovani
dokument**, ne imenovane ključeve, jer sljedeća tabela s tokenom neće biti ove
dvije.

Uz to: `UserDataExportTest` skenira kolone (`user_id`, `author_id`, `sender_id`)
i pada kad neka tabela nije klasifikovana. GW2 tabele osim `gw2_accounts` vise o
`gw2_account_id`, pa ih skener **ne vidi** — zato su u `EXPORTED_VIA`, ručno.
`gw2_progress_history` je tu najvažniji: GW2 API nema lifetime pregled raidova ni
svjetskih bosova, pa su ti redovi jedini primjerak te historije koji postoji.

## 17. Šta nije ono što izgleda

Mrtvo, prazno ili nedovršeno — da niko ne gradi na tome.

| Stvar | Istina |
|---|---|
| `ImageOptimizationService` | traži `intervention/image`, koje **nije u composer.json** — prijavljuje se kao nedostupan i svaki pozivalac tiho ne uradi ništa. Instaliraj paket ili obriši servis; **ne dodaj četvrti**. |
| `maintenance_mode` postavka | middleware i `/coming-soon` obrisani; postavka je preživjela i **spojena je ni na šta**. Za gašenje sajta koristi `php artisan down` ili nginx. |
| `products`, `orders` | prazne jer shop **nije pušten**. PayPal je u sandboxu. |
| `template/` | Next starter s kojim je sajt počeo. **Obrisan 7. 9. 2026** — niko ga nije referencirao od 20. juna. |
| `Vehicles/`, `weapons/` u korijenu | izvorne kopije GTA 6 slika. Iste slike su u `frontend/public/gta6/` i baza referencira **njih**. Nisu u gitu; ostavljene namjerno. |
| `game_tombstones` sa 61 034 reda | nisu smeće — bez njih obrisane igre vraćaju 404 zauvijek. |
| 4 vraćene obrisane igre | purge nije zakazan i uvoz ne konsultuje ploče, pa se obrisano može vratiti. |
| `SendChatReminder`, `FetchOgData`, `MobyEnrichmentJob`, `PingIndexNow` | navođeni u staroj dokumentaciji, **ne postoje**. |
| `GeminiService`, `OpenAIService` | opisivani mjesecima, nije ih zvao niko; obrisani 18. 8. 2026. |
| MobyGames, RAWG | penzionisani u pregradnji kataloga 08/2026. Nisu izvor. |

---

## 18. Mobilna aplikacija

Četvrti dio, mlađi od ostala tri i **pauziran 9. 9. 2026**. Expo / React
Native klijent u `mobile/`, čita isti API kao sajt (`api-beta.techplay.gg`).

Ne opisuje se ovdje — ima svoj zapis, i taj je detaljan:

**[`mobile/README.md`](../mobile/README.md)** — šta radi, šta ne, zamke, i
tačan popis onoga što je sljedeće.

Tri stvari vrijedi znati i bez otvaranja tog fajla:

**Aplikacija čita isti API i zato pokazuje njegove nedosljednosti.** Sedam
listajućih endpointa odgovara u šest oblika (vidi §16), a sajt to ne primjećuje
jer je svaka stranica pisana uz svoj endpoint. Jedan binarni klijent nema tu
mogućnost — razliku upija `mobile/src/lib/paging.ts`. **Kad se mijenja oblik
odgovora, mijenja se i ugovor s aplikacijom koja je već na nečijem telefonu.**

**Ikone su generisane iz `lucide-react` verzije koju frontend ima instaliranu**,
ne prepisane. Ako se ta verzija podigne, generiši ih ponovo — inače se setovi
tiho raziđu.

**Ništa se ne može poslati u prodavnice bez developerskih naloga.** Apple 99 $
godišnje s provjerom identiteta koja traje sedmicama, Google Play 25 $
jednokratno. Push, Sign in with Apple i provjereni deep linkovi svi čekaju to.

---

## 19. Mjerenje posjete

Postoje **dva brojača i oni se neće složiti**. To nije kvar; svaki broji drugu
stvar, i razlika je dvocifreni faktor.

### Google Analytics broji one koji su pristali

Od **2. septembra 2026.** banner za kolačiće je konačno spojen s Consent Mode.
Do tada je `<head>` bezuslovno tvrdio `analytics_storage: 'granted'` bez obzira
šta je čovjek kliknuo — i uz to `client_storage: 'none'`, pa GA nije smio
sačuvati identifikator. Posljedica: **svako učitavanje stranice bilo je novi
„aktivni korisnik"**. Odatle 70.000 korisnika u 90 dana i prosječno vrijeme
angažmana od pet sekundi.

Sada je tačno, i zato je malo: 8. septembra 2.094 pogotka su nosila `gcs=G100`
(odbijeno) i 157 `gcs=G111` (odobreno). GA je prijavio **11** aktivnih
korisnika. Stopa pristanka je 2–7%.

**Ne vraćati staro ponašanje.** Nije stvar u propisu nego u tome da imamo
zabilježeno „ne" i da smo pratili uprkos njemu — a i brojka je bila netačna.

### 20. septembra 2026: naš banner je zamijenjen Googleovim CMP-om

Onih 2–7% gore **više ne važi i brojka će naglo skočiti.** To nije kvar i nije
povratak na staro ponašanje; promijenilo se ko se uopšte pita.

AdSense je ograničio prikazivanje reklama na cijelom sajtu uz razlog „No CMP":
Google traži da izdavač koji prikazuje personalizovane reklame u EEA, UK i
Švicarskoj koristi platformu koju je **on certificirao po IAB TCF-u**. Naš
vlastiti dijalog, ma koliko ispravno radio, tome ne udovoljava jer nije
certificiran. Obrisan je, zajedno s `CookieConsentBanner.tsx`, njegovim CSS-om i
cijelim sistemom preferencija u `lib/consent.ts`. Pita sada Googleov CMP, kroz
AdSense skriptu koja je ionako na svakoj stranici.

Ostalo je samo zadano stanje — i **ono se ne piše u kodu nego ga servira
nginx**, na `/consent`.

Prvo je bilo napisano Googleovom `region:` opcijom, s listom od 32 zemlje u
`lib/consent.ts`. **To ne radi i pada nečujno.** gtag zemlju saznaje tek
asinhronim pozivom na `https://www.google.com/ccm/geo`; dok odgovor ne stigne
ne zna gdje je čitalac i ponaša se najstrože. A `page_view` puca odmah, iz
`<head>`-a. Rezultat: svaki pogodak sa sajta nosio je `gcs=G100` — odbijeno —
jednako za Bosnu i Ameriku kao za Njemačku. Izmjereno: 203 pogotka poslije
deploya, nijedan odobren, uključujući provjereno bosanski IP.

Stari baner je to skrivao koliko god je postojao, jer je slao `consent update`,
koji Google prihvata bilo kad. Onih 1–2% `G111` bili su ljudi koji su kliknuli
„prihvatam". Zadano stanje ispod njih **nikad nije važilo ni za koga**.

Cloudflare nam zemlju kaže prije nego nginx pošalje ijedan bajt, pa se odgovor
tvrdi umjesto da se čeka:

```
map $http_cf_ipcountry $tp_consent_state   conf.d/zz-techplay-consent.conf
location = /consent                        snippets/techplay-consent-js.conf
```

**Lista zaštićenih zemalja živi u nginxu** — dodavanje zemlje je `nginx -s reload`, ne deploy. **Od 30. 12. 2026. oba
fajla su i u repozitoriju**, kao prepis onoga što je na serveru: `deployment/nginx-consent-map.conf` (ide u
`conf.d/zz-techplay-consent.conf`) i `deployment/nginx-consent-js.conf` (ide u `snippets/techplay-consent-js.conf`), a
`nginx-site-techplay.conf` uključuje drugi. Do tada ih u repozitoriju nije bilo, pa bi instaliranje konfiguracije sajta
iz repozitorija na dan objave redizajna tiho ugasilo `/consent`: zahtjev bi otišao Nextu, koji vraća 404, stranica bi
radila dalje, a Njemačka bi se mjerila kao Bosna. Zato health check sada pita `/consent` kao čitalac iz Njemačke i iz
Bosne (`check_consent`, stavka „pristanak") i javlja kad odgovor nije `denied` i `granted`. `XX` i `T1` (Cloudflareovo „ne znam" i
Tor) idu u odbijeno; prazna vrijednost znači da zahtjev nije ni prošao kroz
Cloudflare — naši health checkovi — i ostaje odobreno.

Dvije zamke u toj konfiguraciji, obje plaćene:

- **Ime `zz-…` nije stil nego nužnost.** `conf.d/*.conf` se učitava abecedno, a
  nginx fiksira veličinu heša na prvom `map` bloku — poslije čega
  `map_hash_max_size` u generisanom `techplay-gone-games.conf` puca kao
  duplikat i **cijela konfiguracija ne prolazi test**.
- **Putanja je `/consent`, bez `.js`.** Cloudflare po zadanom keširа po
  ekstenziji, a jedna keširana kopija servirala bi odgovor jedne zemlje cijelom
  svijetu — tj. tačno ovaj kvar, samo nevidljiv.
- **`private` mora ostati u `Cache-Control`.** Od 30. 12. 2026. odgovor je
  `private, max-age=1800` umjesto `private, no-store`: čuva ga samo pregledač
  onoga ko je pitao, pola sata, jer je skripta sinhrona i svaki prikaz stranice
  je čekao 60–150 ms na nju. Bez `private` bi ga smio sačuvati i zajednički
  keš. Cijena: ko u tih pola sata promijeni državu (VPN), nosi staro zadano
  stanje dok kopija ne istekne.

Provjera da radi (poslije svake izmjene liste):

```bash
for c in BA US DE GB; do printf "%-3s " $c; \
  curl -sk --resolve techplay.gg:443:127.0.0.1 https://techplay.gg/consent \
    -H "CF-IPCountry: $c" | grep -o 'analytics_storage:"[a-z]*"'; done
```

**Zašto `granted` van Europe, a ne `denied` svugdje.** Zato što više nemamo
banner koji bi to odobrio. Zadano `denied` na cijelom svijetu zvuči opreznije i
nije: svi bi zauvijek gledali jeftinije nepersonalizovane reklame, uključujući
one koje nijedan propis u njihovoj zemlji ne traži da tako tretiramo. Amerika
nam je 35% prometa i najskuplje tržište.

**Zato GA sada mjeri gotovo sve.** Ranije je zadano bilo odbijeno dok neko ne
klikne, pa je 93–98% prometa bilo nevidljivo. Sada je nevidljiv samo europski
dio koji odbije. Kad brojke skoče desetostruko — to je ovo, a ne kvar.

**CSP je dio ovoga i lako se previdi.** `adsbygoogle.js` poruku dovlači s
`fundingchoicesmessages.google.com`, drugog domena nego s kojeg se sam učitao.
Taj domen je u `script-src`, `connect-src` i `frame-src` u `next.config.ts`.
Ako ispadne odatle, kvar je nevidljiv na najgori način: tag se učita, poruka se
nikad ne nacrta, svaki Europljanin ostane na `denied`, a AdSense i dalje
prijavljuje „No CMP" dok mi mislimo da je riješeno.

**Američka poruka je uključena** (20.09.2026). Američki režim je opt-out, ne
opt-in: personalizovano je zadano, a poruka nudi „Do Not Sell or Share" onima
koji je traže. Nije bila obavezna — nijedan prag američkih zakona nije blizu —
ali ne košta ništa u kodu i pokriva treći kalifornijski prag (50% prihoda od
„dijeljenja"), koji je za sajt koji živi od AdSensea jedini koji nije čist.

`users.cookie_preferences` je istog dana obrisan iz koda. **Kolona nikad nije
postojala u bazi** i nijedna migracija je ne pravi, pa je `PUT
/user/preferences` mogao samo pasti — što niko nije otkrio jer ga niko nije ni
zvao.

### Naš brojač broji sve

Sajt već relejira svaki GA pogodak kroz `/proxy/ga` na vlastitom imenu (da
blokatori ne presijeku mjerenje). Taj relej sada šalje kopiju i nama:

```
pregledač → /proxy/ga/g/collect  (frontend)
                ├── Google
                └── POST /api/v1/analytics/collect  (backend)
```

Nema druge skripte na stranici i čitalac ne čeka ništa — oba slanja idu kroz
Next-ov `after()`, nakon što je odgovor već poslan.

**Zašto ne traži pristanak:** ne pohranjuje nijedan identifikator. Nema našeg
kolačića i **IP adresa se ne upisuje** — posjetilac je `sha256(so + IP +
agent)`, a so se baca i pravi nanovo svake noći.

**Cijena toga:** isti čovjek sutra je drugi heš. „Jedinstveni posjetioci ovog
mjeseca" je pitanje na koje ovaj dizajn **ne može** odgovoriti, i stranica to
piše umjesto da izmišlja. Plausible i slični prave istu zamjenu.

### Botovi se broje i pokazuju

Ne filtriraju se tiho. Svaki pogodak nosi `is_bot` i `bot_reason`, izvještaji
čitaju `is_bot = false`, a stranica **piše koliko je izuzela**. Broj koji tiho
izbacuje stvari je broj koji niko ne može provjeriti.

Pravilo koje odvaja: agent koji tvrdi da je Chrome a ne šalje `sec-ch-ua`.
Svaki pravi Chrome i Edge ga šalje od 2021. **Isto to pravilo je namjerno
odbijeno za blokiranje na nginxu** — Googlebotov agent također sadrži
`Chrome/`, a firewall ne smije biti u krivu oko Googlebota. Ovdje biti u pravu
o Googlebotu je poenta: on nije čitalac.

Od 31. 12. 2026. i treće: desktop Chrome bez `uap` (sistem) u pogotku je
`chrome-without-platform`. Relej takav pogodak šalje samo nama, ne i Googleu.

Od 1. 1. 2027. i četvrto, `outdated-chrome-fleet`: Windows, ekran 1920x1080,
`en-us` i Chrome do 154 dok ljudi imaju 159. Dolazi ih 110–160 na sat, danju i
noću jednako, pa i u novogodišnjoj noći. Od 9 110 za petnaest dana nijedan nije
došao s drugog sajta. **Broj 154 stoji na dva mjesta** (`FLEET_LAST_CHROME` u
`lib/robot.ts` i u `AnalyticsCollector`) i mijenja se zajedno. Ove se ne
blokira, jer se vide tek iz pregledača: čitalac koji bi se poklopio gubi oglas i
red u izvještaju, a stranicu ne.

### Krivotvoreni Chrome se odbija na nginxu

`deployment/nginx-forged-chrome.conf` → `conf.d/zz-techplay-forged-chrome.conf`,
a `if ($tp_forged_chrome) { return 444; }` je u `nginx-site-techplay.conf`.
Veliki talas od 31. 12. 2026. (oko 3 500 na sat, 44 567 adresa iz 31 124 mreže
za jedno veče) ne staje u spisak mreža iz `nginx-blocklist.conf`, ali u
`sec-ch-ua` šalje isti redoslijed imena pod 35 raznih verzija. Chrome taj
redoslijed mijenja sa svakom verzijom, pa je tačan samo za 149, i ona prolazi.
Za petnaest dana 92 197 posjetilaca s tim zaglavljem, nijedan s drugog sajta i
nijedan na stranicama naloga.

Fajl se na server stavlja ručno, **prije** `nginx-site-techplay.conf`: bez njega
`$tp_forged_chrome` ne postoji i `nginx -t` pada. Kad brojka botova naglo padne
na nulu ili poraste, prvo pogledati da li je talas promijenio zaglavlje
(`/var/log/nginx/ga-hits.log`, treće polje).

### Tabele i poslovi

| | |
|---|---|
| `analytics_events` | sirovi pogoci, brišu se nakon 90 dana |
| `analytics_daily` | dnevni zbirovi, čuvaju se zauvijek |
| `analytics_daily_breakdowns` | stranice, izvori, države, uređaji, pregledači; indeks `analytics_breakdown_value` (`value`, `kind`) nalazi jednu stranicu kroz sve dane |
| `analytics:rollup` | svakih 10 minuta; **gradi dan nanovo**, ne dodaje na njega |
| `analytics:prune` | 03:40, briše sirove redove starije od 90 dana |
| `ANALYTICS_INGEST_TOKEN` | mora biti isti u `backend/.env` i `frontend/.env.local`; ako nije postavljen, prijem je ugašen a ne otvoren |

Izvještaj u panelu je uklonjen 1. 1. 2027. (vlasnik: dovoljan je Google Analytics). **Brojanje je ostalo**: odvaja robote od ljudi i
jedini je broj koji ne zavisi od pristanka. Čita se iz `analytics_daily`, `analytics_daily_breakdowns` i `analytics_events`.

---

## 20. Mail — šta šaljemo i odakle

**Tri maila, i nijedan više.** Newsletter, kampanje, praćenje otvaranja i lista
„Do Not Mail" obrisani su 29.12.2026. zajedno s pet tabela.

| Mail | Klasa | Uređiv |
|---|---|---|
| Potvrda adrese | `VerifyEmailNotification` | da |
| Reset lozinke | `ResetPasswordNotification` | da |
| Kontakt forma (nama) | `ContactFormMessage` | ne |

Ostale klase u `app/Notifications/` **nikad ne izlaze iz sajta** — kanal im je
`['database']`, dakle stoje samo u zvoncu, i `WeeklyDigestNotification`. To čuva
`OnlyThreeKindsOfEmailTest`.

**Link za potvrdu adrese otvara čovjek u pregledaču, pa odgovor mora biti stranica.** Skeneri pošte ga često
otvore prije njega, i drugo otvaranje je do 30. 12. 2026. pokazivalo goli JSON `{"message":"Email already verified"}`,
a istekao link JSON 403. Sada već potvrđen nalog ide na `/verify-email?verified=1`, a istekao, oštećen ili
nepotpisan link na `/login?error=verify_link` (rečenica je u `frontend/lib/signin.ts`). Ko traži JSON i dalje ga
dobije. Potpis i dalje provjerava `signed` middleware; njegovo odbijanje se u stranicu pretvara u `bootstrap/app.php`.

Riječi dva mail-a za nalog su u `mail_templates`. Ekrana nemaju od 2. januara 2027; mijenjaju se migracijom, kroz `MailTemplate`.
Šabloni **nisu HTML**: mijenja se naslov, naslovnu liniju, pasuse i tekst na
dugmetu, a link i token crta kod. Šablon koji bi mogao obrisati dugme zaključao bi
svakog novog člana van sajta — tiho, bez greške u logu. Prazan ili ugašen red nije
greška: klasa nosi svoju kopiju i koristi je. To čuva `MailDeskTest`.

- `MailTemplate::substitute()` se **ne smije** zvati `fill()` — Eloquent već ima
  nestatičku `fill()`, a statička na njoj je fatalna greška pri učitavanju klase
  i cijela aplikacija prestane da se diže.
- Preheader linija se ne vraća ni u jedan mail. Naš vlastiti filter ju je bodovao
  `ZERO_FONT 0.50` i `MANY_INVISIBLE_PARTS 0.80` jer je skriveni tekst s ključnim
  riječima način na koji spam radi. Prva vidljiva linija tijela radi taj posao.

---

## 21. Guild Wars 2 — Progression Advisor

Alat za GW2 igrače: šta im je otvoreno, šta im fali i šta se isplati raditi
sljedeće. Plan i analiza su u `gw2/ANALIZA-I-PLAN.md`; ovdje piše šta je
**izmjereno i pušteno**, 28. 9. 2026.

Dva dijela koja ne dijele ništa osim budžeta poziva: **katalog** (podaci igre,
isti za sve) i **nalog** (ono što jedan igrač ima).

### Rate limit je zajednički — i to je cijela arhitektura

Mjereno na živom API-ju 27. 9. 2026., ne prepisano iz dokumentacije:

| Mjerenje | Rezultat |
|---|---|
| 400 zahtjeva | prošlo u 7,5 s, nijedan odbijen |
| 1.000 zahtjeva | 500 prošlo, 500 odbijeno (429) |
| pauza 30 s, pa 200 | sve prošlo |
| `x-rate-limit-limit` | `600` |

Wiki tvrdi „5 zahtjeva u sekundi"; API je propuštao pedesetak. Bitno je nešto
drugo: **limit se broji po IP-u**, a svi naši zahtjevi izlaze sa jednog servera.
Budžet je dakle **sajtov, ne igračev** — četiri stotine zahtjeva potrošenih na
itemе su četiri stotine koje čitalac koji čeka nije dobio.

Zato `Gw2Client` drži svoj kanister u Redisu na **400 u minuti** (dvije trećine
izmjerenog), a **nijedan zahtjev prema ArenaNetu se ne šalje dok neko gleda
stranicu**. Sve ide kroz red poslova.

`429` nije greška — znači *kasnije*, ne *ne*. Tretirati ga kao grešku značilo bi
obilježiti ispravan nalog kao pokvaren i baciti sinhronizaciju kojoj je do kraja
falila jedna pauza.

### Katalog — `gw2:catalogue`, 03:10

Provjera košta **jedan zahtjev**: `/v2/build` vrati jedan cijeli broj. Ako se
build nije promijenio, run tu i završi. Kad se promijeni, ponovno čitanje svih
osamnaest endpointa je oko **495 zahtjeva**.

Stanje na build `207318` — 95.862 reda:

| Tabela | Redova |
|---|---|
| `gw2_items` | 74.265 |
| `gw2_recipes` | 13.198 |
| `gw2_achievements` | 8.339 |
| `gw2_reference` (14 vrsta) | 2.020 |
| `gw2_masteries` | 40 |

`gw2_reference` po vrsti: quests 586, titles 496, **achievements_categories
360**, itemstats 191, stories 148, specializations 81, currencies 79,
**achievements_groups 19**, worldbosses 15, stories_seasons 13, professions 9,
mounts_types 9, dungeons 8, raids 6.

`gw2_catalog_meta` pamti build i grešku po endpointu, pa jedan odbijen endpoint
ne obori ostale — sljedeći run pročita tačno ono što fali.

**`gw2_achievements.advisor_eligible`, `effort_band` i `reviewed_at` su naša
kuracija i namjerno su izvan osvježavanja.** Refresh ih ne dira; da ih dira,
svako čitanje kataloga bi obrisalo ručni rad.

**`gw2_achievements.point_cap`** (od 28. 10. 2026) je plafon poena ponovljivog
postignuća — 159 od 214 ponovljivih plaća poene svaki put („Party Commander" 10
po krugu, do 100). Bez njega se poeni naloga ne mogu sabrati. Puni se tek
čitanjem `achievements` endpointa: novi build to uradi sam, ručno
`gw2:catalogue --only=achievements --force`. Do tada stranica postignuća broji
ponavljanja jednom i kaže koliko ih je.

**`gw2_reference` vrsta `daily_fractals`** (jedan red, `ref_id` 88) nije iz
kataloga nego iz `gw2:daily-fractals` u **00:05 UTC**: današnja i sutrašnja
lista iz `/v2/achievements/categories/88?v=latest`. Kopija iste kategorije u
katalogu je beskorisna za to — čita se jednom po buildu, pa drži dan kad je
patch izašao. Ako noćno čitanje omane, jučerašnje „sutra" je danas.

#### Dvije zamke koje su se ponovile

**Ključ keša zna da se nalog promijenio, ne da se payload promijenio.**
`gw2:dashboard:*` nosi `observed_at`. Doda se polje u payload i svaki povezani
igrač sat vremena dobija stari oblik — uz deploy koji javlja uspjeh i stranicu
koja tiho ne crta ništa novo. Zato `Dashboard::PAYLOAD_VERSION`, isto kao na
javnim stranicama. **Mijenjaš oblik → mijenjaš broj, u istom commitu.**

**`CatalogueSync::store()` grana na *vrijednost* iz `ENDPOINTS`, ne na ključ.**
Za `achievements/categories` ta vrijednost je `reference`, ista kao za desetak
drugih. Grana pisana po imenu endpointa izgleda ispravno i nikad se ne izvrši —
`category_id` je ostao prazan kroz pun sync koji je javio 360 redova.

**I: isti id dvaput u jednom upsertu je Postgres greška**, ne no-op.
`/v2/mounts/skins` vrati 488 id-jeva od kojih su 487 različiti. Deduplikacija je
sad u `upsert()`, ne na pozivnom mjestu.

#### Korake postignuća piše ArenaNet, ne mi

`gw2_achievements.bits` je uređena lista koraka s tekstom koji je napisala
ArenaNet — *„Somewhere in Necrotic Coast."*. Zapis naloga za isto postignuće
nosi `bits` kao **listu indeksa već završenih koraka**. Jedno je mapa, drugo
čioda, i spajaju se po poziciji: korak tri je `bits[2]` i gotov je ako se 2
pojavi u nalogovoj listi.

Mjesec dana smo zrcalili prvo i čitali drugo i nikad ih spojili, pa je savjet
glasio „Skyscale Eggs — ostala 3 koraka" bez ijedne riječi **koja** tri. Sad
`AchievementSteps` radi to spajanje za oba pozivaoca (savjeti i vodiči), a
`AchievementStep.text` pada na ime predmeta iz `gw2_items` kad igra ne da tekst.
Gdje ni toga nema, `text` je `null` i crta se kao neimenovan korak — nikad
izmišljen.

**Ako walkthrough ikad počne čitati kao besmislica**, sumnjati na to da je
ArenaNet promijenila redoslijed u `bits` između buildova. Nije se desilo,
katalog se osvježava noću, a nalog se čita protiv istog builda — ali to je
jedini način da ovaj spoj tiho pukne.

`mastery_region` je izvučen iz `rewards[]` u kolonu jer je §12.1 filter a ne
prikaz: **909 postignuća** nosi mastery poen. Čuva se kako ga igra piše
(`Desert`, `Sky`), ne kako ga piše endpoint naloga (`Path of Fire`) — prijevod
je i dalje samo u `MasteryRegions`. **77 ih plaća u regiju `Magic`, koja nema
pandana u nalogu**, pa ta postignuća §12.1 ne može dizati; to je poznata
granica, ne kvar.

#### Ikonice — igra ih šalje, mi ih nismo prenosili

Svaki payload ovog alata bio je tekst i brojevi. To nije bila odluka o dizajnu:
slike stižu u istim odgovorima koje ionako plaćamo.

| Izvor | Pokrivenost |
|---|---|
| `gw2_items.icon` | 74.264 / 74.265 |
| `achievements/categories` ikonice | 360 / 360 |
| `gw2_achievements.icon` | 1.418 / 8.339 |
| **postignuće koje može nacrtati sliku** | **7.686 / 8.339 (92 %)** preko `category_id` |
| `gw2_masteries.background` | 40 / 40 — scene render po traci |
| `levels[].icon` | po stepenici, već je unutar `levels` |
| `mounts/skins` | mount ikonica preko `default_skin` |

`mounts/types` **nema** ikonicu — nosi samo `default_skin`, a slika je na skinu.
Zato je i taj endpoint u zrcalu.

Ono što API **ne** šalje i što se ovdje ne izmišlja: expansion key art iza hero
banera na mockupima i thumbnailovi događaja. To je ArenaNetova marketinška
grafika. `background` mastery trake je najbliža poštena stvar i bar jeste slika
nečega u toj regiji.

**Boja po domenu** je u `frontend/lib/gw2domain.ts` i namjerno **nije**
`--accent`. Akcenat pripada TechPlayu i prati korisnikovu postavku; ove boje
pripadaju igri i moraju stajati, jer igrač već povezuje rozu s ascended opremom.
`GameIcon` crta okvir u igrinoj boji rijetkosti.

#### Lanci mountova — šta je izvedeno a šta kurirano

§9.5 kaže da je put do mounta kurirani sadržaj, i to i dalje važi — ali manje
nego što je izgledalo.

**Ne radi:** `prerequisites` je postavljen na **jednom** od četrdeset Skyscale
postignuća. Kategorije ne pomažu — kolekcije sjede u „War Eternal" pored
trideset jedne nepovezane stvari. Traženje po imenu je pogađanje.

**Radi:** svaki mount ima mastery traku čiji `requirement` piše ArenaNet —
*„Complete the Guild Wars 2: Janthir Wilds story chapter Unknown Territory to
unlock the Warclaw Mastery track."* To je citat, i kičma je svih devet stranica
u `gw2_guides` s `family = 'mounts'`. (Usput rješava i ono što svi vodiči
pogriješe: warclaw je izašao iz WvW-a.)

Tri mounta idu dalje. Skyscale, Siege Turtle i Roller Beetle se otključavaju
kolekcijama, a kod Skyscalea **igra sama piše redoslijed**: njegovih pet faza
nosi `locked_text` tipa *„Unlocks a short time after completing the Saving
Skyscales collection."* — jedina četiri postignuća u katalogu od 8.339 koja to
rade. A svaka faza u svom tekstu koraka imenuje kolekcije koje traži.

Otud podjela: **čovjek drži kičmu u `gw2_guides.achievement_ids`, a
`gw2:expand-chains` izvede djecu iz teksta igre.** Skyscale: 6 upisanih → 30.
Komanda je namjerno ručna i dedupe-a po prvom pojavljivanju (drugi run je
no-op); nije u rasporedu jer bi komanda koja noću prepisuje uredničke podatke
jednom poništila nečiju ispravku.

Beetle je izuzetak u drugom smjeru — `Beetlemania` ima gole `id`-jeve bez teksta
pa se ništa ne izvodi, i njegova tri djeteta su upisana ručno.

**Sve stranice mountova su `reviewed_at = null`.** Proza je sastavljena iz
igrinih stringova i tačna je, ali je niko ko igra još nije pročitao.

### Nalog — `gw2:sync-accounts`, 03:30

ArenaNet je ukinuo OAuth. Igrač sam napravi ključ na account.arena.net, samo za
čitanje, sa dozvolama koje sam izabere. Ključ ide u `connected_accounts`
(šesti provider, uz Steam, Xbox, PlayStation, GOG i Epic) — šifrovan kroz
mutator, skriven iz serijalizacije.

`/v2/tokeninfo` se pita **prije** nego se bilo šta upiše. Ključ bez `account` i
`progression` se odbija uz objašnjenje, a ne sprema — spremljen mrtav ključ je
veza u koju igrač vjeruje i sinhronizacija koja pada svaku noć. Dozvole koje
fale se **imenuju** (`missing_features`), da UI može reći koja funkcija je
ugašena i zašto.

**Ključ koji ArenaNet ne poznaje dobije 400 „invalid key", ne 401.** Ključ pogrešnog oblika dobije 401
(`Gw2KeyRejected`), a ključ ispravnog oblika koji ne postoji 400, što je do 30. 12. 2026. završavalo kao „ArenaNet is
not answering right now". Sada je to `Gw2KeyUnknown`. **I dalje je `Gw2Unavailable`**, jer isti odgovor zna na
trenutak stići i za ispravan ključ: sinhronizacija ga hvata kao i prije i pokuša ponovo, i nijedna veza se zbog njega
ne označi pokvarenom. Razlikuje ga samo ekran za povezivanje (`Gw2Connection::inspect()`).
**Puno čitanje je 19 zahtjeva plus jedan po liku** — osamnaest `account/*` endpointa i jedan
`characters?ids=all`. To zadnje je iznenađenje: u jednom odgovoru vrati nošenu
opremu, torbe, specijalizacije, vještine, recepte i craft, pa `equipment_tabs` i
`build_tabs` uopšte ne trebaju dok se ne prikazuju neaktivni šabloni. Jedan
zahtjev po liku ide na `characters/:id/quests` — priča se vodi po liku i drugog
pogleda nema.
**Brzo čitanje je 7 zahtjeva** — ono što se mijenja unutar dana (`account`, raids,
worldbosses, dungeons, dailycrafting i oba trezora; `AccountSync::QUICK`).

Provjereno na živom nalogu 28. 9.: 19 poziva, 1 lik, 832 reda u knjizi
predmeta, 6 poziva na brzom prolazu.

Tabele:

| Tabela | Šta je |
|---|---|
| `gw2_accounts` | visi o `connected_accounts`, umire s njim |
| `gw2_characters` | jedan red po liku; `equipment` je **nošeni** set |
| `gw2_account_state` | **jedan red po nalogu, prepisuje se** |
| `gw2_item_ledger` | sve što nalog ima, gdje god stoji |
| `gw2_progress_events` | **razlika između dva čitanja** — `raid_encounter_cleared`, `world_boss_killed`, `dungeon_path_run`, `mount_unlocked`, `achievement_completed`, i od 28. 10. `ascended_piece` (`{id, character, slot}`: core slot koji je između dva puna čitanja postao ascended/legendary) |
| `gw2_rules` | šta savjetnik smije reći i kad — uredničko, ne kod |
| `gw2_events` | vremena bosova i meta; **prazna**, puni je čovjek koji provjeri |

### Zašto raspored, a ne dugme

`/v2/account/raids` vraća **samo ono očišćeno od sedmičnog reseta**, a
`/v2/account/worldbosses` od dnevnog. **Lifetime pregleda nema nigdje u API-ju.**

Od dana kad se nalog poveže, razlika između dva naša čitanja je **jedini zapis
te historije koji će ikad postojati**. Propuštena noć je sedmica tuđe historije
koju ništa poslije ne može rekonstruisati — i za igrača koji stranicu nije
otvorio. Zato je to noćni prolaz, a ne nešto što se pokrene kad neko dođe.

Poslovi se dispečuju **razmaknuti 5 sekundi**. Pedeset naloga odjednom je 900
zahtjeva, potrošen budžet, talas 429 i vraćanje kroz backoff od petnaest
minuta. Prozor je **20 sati, ne 24**, da zadatak koji zakasni par minuta ne
počne preskakati svaku drugu noć.

Sweep je pola sata **poslije** kataloga, ne pored njega: iz istog budžeta piju.

### API

| Ruta | Šta radi |
|---|---|
| `POST /api/v1/gw2/connect` | `throttle:10,1`, ključ ide u **tijelu** |
| `GET /api/v1/gw2/connection` | stanje, dozvole, šta fali |
| `POST /api/v1/gw2/sync` | brzo; `?full=1` najviše jednom u sat (do 28. 10. nikad — vidi ispod) |
| `DELETE /api/v1/gw2/connection` | ključ i sve izvedeno |
| `POST /api/v1/gw2/pins`, `DELETE /api/v1/gw2/pins/{goal}` | prikačeni cilj; najnoviji je zadani |
| `PUT /api/v1/gw2/character` | lik o kojem savjetnik govori; `null` vraća izbor nama |
| `GET /api/v1/gw2/story?character=` | priča po liku, plus spisak likova za izbor |

Ključ nikad ne ide kroz query string — URL završi u access logu, u refereru i u
izvještaju o grešci, a ključ samo za čitanje je i dalje nečiji nalog.

Odgovor na traženje punog čitanja unutar sata je **vrijeme zadnje
sinhronizacije, ne greška**: ništa nije pokvareno, podaci su svježi koliko će i
biti.

### Testovi

`tests/Feature/Gw2ConnectionTest.php` — devet testova protiv stub klijenta, pa
ništa ne dira mrežu ni zajednički limit. Čuvaju četiri stvari koje bi svaka bila
tih kvar: ključ u odgovoru, brzi prolaz koji prebriše ono što čita samo puni,
izmišljena historija na prvom čitanju, i disconnect koji ostavi izvedene
podatke.

### Savjetnik — normalizacija, pravila, bodovanje

Radi od 28. 9. 2026. Tri sloja, i granica između njih je namjerna:
**mehanika je kod, politika su podaci.**

#### 1. Normalizacija — `Advisor\SnapshotReader` → `Snapshot`

Nijedno pravilo i nijedna kartica ne čita sirov oblik API-ja. Ovdje se jednom
odlučuje ono što bi se inače odlučivalo na petnaest mjesta:

| Šta | Kako |
|---|---|
| **Agony Resistance** | suma modifikatora infuzija iz **nošenog** seta, čitano iz `gw2_items.details.infix_upgrade` — ne iz imena predmeta |
| **Ascended slotovi** | **12**, ne 23: šest oklopa i šest nakita. Alati za branje, podvodna oprema i štap za ribolov su u istom nizu i ne ulaze |
| **Oružja** | odvojeno, jer build može imati jedno dvoručno ili četiri jednoručna — nema fiksnog imenioca |
| **Ekspanzije** | `access` je **pod**, a ne istina (vidi ispod) |
| **Nearly done** | postignuća iznad 80%, imenovana iz kataloga |
| **Owned** | suma po `item_id` kroz sve lokacije — knjiga drži red po mjestu, ovo odgovara na „imam li dovoljno" |

#### Polje `access` je riješeno

Testni nalog vraća `PathOfFire` a **ne** `HeartOfThorns` — a u istom odgovoru
ima **40 zarađenih Heart of Thorns mastery tačaka**. Tačke se ne mogu zaraditi u
sadržaju u koji nalog ne može ući, pa `access` imenuje **kupljeni proizvod**, ne
otključani sadržaj. (ArenaNet je te dvije ekspanzije spojio u jedan proizvod.)

Ne kodiramo ArenaNetova pravila o proizvodima, jer su njihova i mijenjaju se.
Umjesto toga `access` je pod, a dodaje se svaka regija u kojoj nalog **dokazano
igra** (`earned > 0`). Dokaz bije polje, i ne treba popravljati sljedeći put kad
se dvije ekspanzije spoje.

#### 2. Pravila — tabela `gw2_rules`, ne `match`

Ovo su **uredničke odluke, ne logika**: prag koji se pokaže pogrešnim, rečenica
koja loše zvuči, preporuka koja treba prestati da se pojavljuje. Svako od toga je
red koji se izmijeni u admin panelu, sa datumom, bez deploya.

| Kolona | Čemu |
|---|---|
| `producer` | koji generator gradi signal — imenovan, ne pogađan iz ključa, pa dva pravila dijele jednu mehaniku sa različitim pragovima |
| `requires` | `{path, op, value}` protiv **ravne mape činjenica** — namjerno bez jezika izraza |
| `weights` | množioci po činjenici; ovdje živi „16 nepotrošenih je važnije od 1" |
| `confidence` | `confirmed` → `high` → `medium` → `needs_confirmation` → `hidden` |
| `needs_expansion` | provjerava se protiv **razrješene** liste, ne sirovog `access`-a |

`Advisor\Facts` je jedini rječnik na koji `requires` smije gledati, i dodavanje
činjenice je namjerno izmjena koda — to je kapija koja čuva da tabela pravila
tiho ne zavisi od nekog ugniježđenog API oblika.

**Nepoznato nije nula.** Ključ bez `progression` dozvole nikad nije pročitao
trezor; `vault.open_objectives` je tada `null` i pada na svakom uporedjivanju.
Da je nula, nalog bi dobio savjet o nečemu što nikad nije izmjereno.

**`hidden` nije nivo nego penzija.** Pravilo koje se pokazalo pogrešnim prestaje
da se crta ali zadržava red, pa razlog zašto je postojalo ostaje zapisan.

#### 3. Mehanizam — `Advisor\Advisor`

```
pravila → filtriraj (namjera, vrijeme, ekspanzija, requires)
        → proizvedi signale
        → bodovanje (ograničeno na 0–200)
        → dedupliciraj (po subjektu, po identitetu, najviše 2 po cilju)
        → rangiraj (round-robin po domenu)
        → 3 glavne + 3 alternative
```

Dvije stvari su nađene tek gledajući stvarni izlaz, ne čitajući kod:

**Isto postignuće dvaput.** Dva pravila dijele proizvođača postignuća na
različitim pragovima, pa je ista stvar izlazila kao „Finish Auric Basin Explorer
— 1 step left" i „Close on Auric Basin Explorer". Dedupe ide i po subjektu, ne
samo po identitetu.

**Jedan domen pojede sve.** Trezor i mastery regije legitimno pobjeđuju po
bodovima — i na testnom nalogu su napunili i naslov i sve tri alternative, pa
**osam postignuća na jedan korak od kraja nije bilo nigdje**. Rangiranje je
round-robin po domenu preko svih šest mjesta, ne samo prve tri.

#### Šta savjetnik namjerno NE radi

- **Nema zbirnog skora.** Mockup crta „Weekly Completion Score 72/100"; jedan
  broj preko pet nevezanih domena morao bi izmisliti i težine i imenilac.
- **Nema tabele AR pragova po skali.** Modelovan je **samo 150 za T4**, i to kao
  cilj a ne kao kapija. Ostali pragovi nisu u API-ju, nisu u katalogu, i tabela
  napisana po sjećanju bila bi prvi izmišljeni broj u alatu.
- **Ne imenuje izvor predmeta.** Odakle dolazi koji ascended nakit je stvarno
  znanje, ali nije u API-ju ni u katalogu — ide u kurirano tijelo pravila ili
  nigdje.
- **LLM ne odlučuje.** Može prepisati objašnjenje u ljudskiju rečenicu, nikad ne
  bira preporuku.

#### API i alati

| | |
|---|---|
| `GET /api/v1/gw2/dashboard` | kartice + savjeti + istorija; `?minutes=`, `?goal=`, `?avoid[]=` |
| `GET /api/v1/gw2/masteries` | sve trake po regiji, cijene nivoa, šta tačke dosežu |
| `GET /api/v1/gw2/plan?item_id=&quantity=` | stablo izrade + spisak za nabavku |
| `GET /api/v1/gw2/ascended?character=&stats=&weight=` | ascended oklop jednog lika: komadi, materijali iz jedne zalihe, put, sedmični napredak |
| `GET /api/v1/gw2/achievements` | zbir achievement poena, grupe i kategorije igre, najbliže završetku, završeno po sedmici, titule |
| `GET /api/v1/gw2/fractals?character=` | fractal nivo i tier, AR po liku, Fractal Attunement, valute, današnji fractali, fractal postignuća |
| `GET /api/v1/gw2/items?q=` | pretraga 74.265 predmeta, trigram |
| `GET /api/v1/gw2/tonight?minutes=&avoid[]=` | plan sesije, prioriteti, raspored, Vault |
| `GET /api/v1/gw2/content` | rajdovi, bosovi, tamnice — prozor i „ikad“ |
| `GET /api/v1/gw2/public/recipe/{id}` | **bez ključa** — stablo + u šta ulazi |
| `GET /api/v1/gw2/public/masteries` | **bez ključa** — 40 traka, cijene nivoa |
| `GET /api/v1/gw2/public/craftable?page=` | **bez ključa** — indeks, 131 stranica |
| `php artisan gw2:snapshot` | ispiše normalizovano stanje |
| `php artisan gw2:advise --minutes=30 --avoid=vault` | ispiše savjete |

Keš je na sat, a ključ nosi `observed_at` — nova sinhronizacija ga poništava tako
što upiše drugi ključ, ne tako što se neko sjeti da ga obriše. Filtrirani upiti
se **ne** keširaju: namjera je pitanje koje je igrač tek postavio.

Deset pravila je zasijano (`Gw2RuleSeeder`, idempotentno po `key`, pa re-seed ne
gazi uredničke izmjene). Na testnom nalogu 22 kandidata → 6 prikazanih kroz pet
domena.

#### Testovi

`tests/Feature/Gw2AdvisorTest.php` — deset testova, fiksture prepisane sa živog
naloga. Dva od njih su prvo bila napisana **pogrešno**: prolazila su i kad se
popravka ukloni, jer ih je štitila nepovezana granica (kapa od 2 po cilju,
odnosno fixture sa manje kandidata nego mjesta). Prepisani su i onda dokazani
lomljenjem popravke.

### Masteries — dvije neizrečene stvari o API-ju

Obje su tihe kad su pogrešne: preimenovana regija ili promijenjeno značenje
`level`-a prepolovile bi nečiji napredak bez ijedne greške igdje. Obje su
**izvedene aritmetikom**, ne pročitane.

#### 1. Dva različita imena za istu regiju

`/v2/masteries` kaže `Maguuma`. `/v2/account/mastery/points` za istu regiju kaže
`Heart of Thorns`. **Ništa u odgovorima ih ne povezuje.**

| Katalog | Nalog |
|---|---|
| `Tyria` | Central Tyria |
| `Maguuma` | Heart of Thorns |
| `Desert` | Path of Fire |
| `Tundra` | Icebrood Saga |
| `Jade` | End of Dragons |
| `Sky` | Secrets of the Obscure |
| `Wild` | Janthir Wilds |
| `Magic` | **nema para** |

`Magic` (Castoran Survivalist, Wild Castoran Magic, Skimmer Adaptation, Rift
Amplification) nema odgovarajuću regiju u endpointu za tačke. Ostaje nemapiran i
prikazuje se odvojeno — pogađanje bi upisalo tačke pod pogrešnu ekspanziju.

#### 2. `level` broji od nule

Pročitano kao „broj završenih nivoa" dalo je 10, 6, 3 i 0 potrošenih tačaka
protiv četiri regije koje sam nalog prijavljuje kao **24, 11, 8 i 1**.

Pročitano kao **indeks od nule** — dakle `level + 1` plaćenih nivoa — daje
24, 11, 8 i 1. Četiri nezavisna zbira, svi tačni.

Posljedica: traka prijavljena sa `level: 0` ima **prvi nivo plaćen**, ne nijedan.
Traka bez ijednog plaćenog nivoa **uopšte nije u odgovoru**.

`Gw2MasteryArithmeticTest` je ta ravnoteža, pa preimenovanje regije ili izmjena
značenja `level`-a obori test umjesto da tiho prepolovi traku napretka.

#### Zbog čega je ovo bitno: imenilac postoji

Mockup crta „Heart of Thorns 73% · 186 / 254 Mastery Points". Prvo sam taj broj
otpisao kao neizračunljiv. Nije: `/v2/masteries` nosi `point_cost` na **svakom**
nivou, pa je imenilac zbir nad katalogom, a ne broj koji je neko izabrao.

Na testnom nalogu: Heart of Thorns 17% (24/144), Path of Fire 7% (8/110),
Central Tyria 22% (11/49), Icebrood Saga 2% (1/63).

#### Preporuka po nivou, ne po traci

Cijene rastu strmo — Itzel Lore ide 1, 2, 3, 5, 8, 12. Zato „imaš 16
nepotrošenih tačaka" nije savjet nego činjenica; savjet je „sljedeći nivo
Glidinga košta 3". Šesnaest tačaka ili kupi četiri jeftina nivoa ili većinu
jednog skupog, i samo cijena nivoa kaže koji.

Dva pravila **dijele posao** kroz činjenicu `mastery.affordable_tiers`: kad nešto
jeste dostupno, pali se pravilo koje imenuje nivo i cijenu; kad tačke ne dosežu
ništa, ostaje ono neodređenije, jer je ono jedino tačno.

**Naučeno usput: univerzalna napomena nije blokada.** Prvo sam tom pravilu dao
blokadu „nivo traži i iskustvo, ne samo tačke". Tačno — i tačno za svaki nivo na
svakoj traci uvijek. Kao blokada to nije informacija nego disclaimer, i koštalo
je pravilo 30% boda, pa se nikad nije pojavilo. Napomena koja važi za sve ide u
rečenicu, ne u rangiranje.

#### Seeder posjeduje pravilo dok ga čovjek ne pregleda

`firstOrCreate` je zamrznuo podrazumijevane vrijednosti na dan kad su prvi put
upisane — ispravljen prag u kodu nikad nije stigao do baze koja je red već
imala. Isti kvar zastarjelog spiska koji su imali i izvoz podataka i brisanje
naloga.

Sada: red bez `reviewed_at` se **ažurira** iz seedera, red sa `reviewed_at` se
**ne dira**. Postavljanje tog datuma je način na koji urednik kaže „ovo je sad
moje".

### Planer izrade — `RecipeTree`

Za zadati predmet vraća sve što još treba, uz oduzetu postojeću zalihu. **Sve
lokalno:** 13.198 recepata i 74.265 predmeta su već u našim tabelama, pa je plan
nekoliko indeksiranih upita. Preko API-ja ne bi ni bilo moguće — jedno ascended
rame je **90 čvorova kroz 6 nivoa**, a limit pripada cijelom sajtu.

Mjereno 28. 9. na živom nalogu: **63 ms**, 10 stavki na spisku.

#### Pravilo koje ovo čini korisnim

**Ono što imaš, ne razlaže se.** Dva Deldrimor Steel Ingota u banci znače šest
ruda koje niko ne mora kopati — i one se **uopšte ne pojavljuju** na spisku.
Planer koji sve razloži pa oduzme na dnu šalje ljude da kupe ono što im već stoji
u banci, a to je jedini kvar zbog kojeg ova funkcija i postoji.

#### Zaliha je bazen koji se troši, ne broj koji svaka grana čita

Ovo je greška koju sam uhvatio prije nego je otišla, i tiha je kad se desi.

Isti materijal stiže u plan kroz **više grana** — mithril kroz ingot, kroz ploču
i kroz ležište. Ako svaka grana oduzme istih 20 ruda iz iste banke, **svaka**
prijavi manjak 20 manji nego što jeste. Plan izgleda uvjerljivo, zbirovi su
pogrešni, a igrač to sazna za tezgom.

Rješenje: bazen ide **po referenci**. Prva grana uzme što joj treba, sljedeća
vidi šta je ostalo. `Gw2RecipeTreeTest` to čuva, i dokazano je vraćanjem
popravke (`array &$pool` → `array $pool`).

#### Ostale zamke u hodaču

| | |
|---|---|
| **Recept koji referiše sam sebe** | Graf je ArenaNetov i preslikava se kakav jeste; jedan takav red bi se širio dok se ne potroši memorija i odnio bi radnika reda. `MAX_DEPTH = 10` + skup otvorenih putanja. |
| **Recept koji pravi više komada** | Pet konca iz jednog craft-a. Zaokružuje se **naviše** — ne može se napraviti 0,8 craft-a. |
| **Više recepata za isti predmet** | 105 od 13.065, gotovo uvijek isti sastojci pod drugom disciplinom. Bira se ona koju nalog ima; inače najmanji `min_rating`. Payload kaže da je izbor napravljen. |
| **Spisak = samo listovi** | Niko ne kupuje ingot koji će napraviti od rude koju već ima. |

#### Discipline se skupljaju sa **svih** likova

Izrada je po liku, nalog nije. Ko ima Tailora i Armorsmitha može oboje, pa bi
pitanje samo lika kojeg dashboard slučajno prikazuje prijavilo zid kojeg nema.

Kad je zid stvaran — testni nalog je Tailor, a Beigarth's Shoulderguard traži
**Leatherworker 500** — stranica to kaže, umjesto da preda spisak materijala koji
tiho sugeriše suprotno.

#### Cilj imenuje igrač, ne pogađamo ga

Ascended set dolazi u stat prefiksu i težini oklopa, a **ništa u API-ju ne kaže
koji neko hoće**. Planer koji bi birao, samouvjereno bi planirao pogrešan set.
Zato i pretraga predmeta: trigram indeks (`gw2_items_name_trgm_gin`), jer se
traži **karakteristična riječ** — `name LIKE 'damask%'` ne nalazi „Bolt of
Damask", nego bi čitao svih 74.265 redova. Mjereno: **1,17 ms**.

Indeks je pravljen `CONCURRENTLY` — tabelu čita svaki dashboard koji crta opremu.

#### Cijene: `prices: null`, i to piše

Trading post cijene su živi podaci s tržišta koje **ne preslikavamo**. Mockupov
„18g 42s estimated remaining cost" bio bi broj koji niko nije izračunao. Payload
nosi `prices: null`, a stranica to kaže rečenicom. Ovo je plan materijala, ne
trošak.

### „Tonight" — sesija iz preporuka koje već važe

`SessionPlan` ne izmišlja ništa. Savjetnik je već odlučio šta vrijedi raditi i
koliko je siguran; ovo samo **poredi podskup** da stane u vrijeme koje je igrač
rekao. Planer koji bi generisao vlastite aktivnosti bio bi drugi savjetnik bez
pravila ispod sebe.

#### Minute su uređivačka procjena, i to piše u sučelju

Mockup crta raspored: 0–10 trezor, 10–20 fractal, 20–35 hero point voz. **Ništa
to ne računa** — igra ne prijavljuje trajanje ničega, a ljudi igraju različitom
brzinom.

Zato su procjene:

- **rasponi**, ne brojke („oko 10–20 min" je tvrdnja iza koje neko može stati,
  „10 min" nije)
- na **pravilu** (`gw2_rules.minutes_low` / `minutes_high`), pa se ispravljaju
  bez deploya
- **nullable**: pravilo koje niko nije procijenio **nema sat pored sebe**, a ne
  podrazumijevanih deset

Budžet se puni **donjim krajem** raspona. Prekoračiti nečiji sat je gori kvar
nego ne popuniti ga: veče sa viškom vremena je dobro veče, a plan kojem je
trebalo devedeset minuta je plan koji se nije mogao ispratiti.

Payload nosi `unaccounted` — koliko minuta ostaje neisplanirano — i to se
**prikazuje**. Plan koji popuni 24 od 30 minuta govori nešto istinito o tome
koliko zapravo znamo.

Na testnom nalogu: 30 min → 24 isplanirano, 60 min → 54.

#### Tri stanja sata, ne dva

| Stanje | Šta se crta |
|---|---|
| ima budžet i procjenu | pozicija u sesiji, npr. `10–12 min` |
| nema budžeta | **ništa** — procjena postoji, ali nema sesije u koju se stavlja (raspon se i dalje vidi kao čip) |
| nema procjene | `no estimate` |

Prva verzija je pisala „no estimate" i u srednjem slučaju, što je bilo netačno.

#### Rasporedi bosova: mašinerija da, podaci ne

`/v2/account/worldbosses` kaže **koje si ubio danas**, nikad kad sljedeći
izlazi. **Rasporeda nema nigdje u API-ju.** Vremena jesu stvarna, fiksna i
objavljena — ali su **vanjsko znanje**, a tabela prepisana po sjećanju je tačno
ono što je ovaj alat svuda drugdje odbio.

Zato: tabela `gw2_events` postoji, a **tabela ide prazna**. Red
stiže do čitaoca samo ako je **i objavljen i provjeren** (`verified_at` +
`verified_source` — gdje je provjereno, da sljedeći ko posumnja ne kreće ispočetka).
Dok redova nema, panel se **uopšte ne crta**.

Pogrešno vrijeme izlaska šalje igrača na praznu mapu. Prazan panel je bolji kvar.

#### Prioriteti su mjereni

Trake sa desne strane nemaju nijedan izmišljen imenilac: AR se sabira iz nošenih
infuzija protiv jedinog izvorno potvrđenog praga (150 za T4), oprema broji
dvanaest slotova koji uopšte imaju ascended nivo, a mastery procenat je zbir nad
kataloškim `point_cost`-ovima.

### Rajdovi, bosovi, tamnice — i dan kad smo izgubili podatke

Tri endpointa naloga, isti oblik problema: `/v2/account/raids` prijavljuje
**tekuću sedmicu**, `/v2/account/worldbosses` i `/v2/account/dungeons` **tekući
dan**. Nijedan nema lifetime pregled. Pitaš igru šta je neko ikad ubio — odgovora
nema.

Zato dvije kolone, i one **znače različite stvari**:

| Kolona | Odakle | Dokle seže |
|---|---|---|
| „ove sedmice" / „danas" | iz igre, potpuno | tekući prozor |
| **„ikad"** | **naši snimci** (`gw2_progress_events`) | **od dana povezivanja, nikad ranije** |

Datum povezivanja se **ispisuje**. Bez njega bi nalog povezan juče izgledao kao
neko ko devet godina nije uradio ništa.

#### Šta se stvarno desilo 28. 9. 2026.

Sedmični reset je pao između dva čitanja. Četiri rajd susreta koja smo **već
izmjerili** — cairn, mursaat_overseer, samarog, deimos — nestala su:

- igra ih više ne prijavljuje (nova sedmica)
- kod nas su stajala samo u `gw2_account_state.raids`, koji se **prepisuje**
- `gw2_progress_events` je imao **0 redova**

Uzrok: prvo čitanje namjerno nije pisalo istoriju, uz obrazloženje da bi
proglašavanje svakog postojećeg otključanja „događajem" zatrpalo novi nalog
prošlošću koju nije proživio. **To je tačno za postignuća i pogrešno za
endpointe koji prijavljuju prozor.**

Nalog koji se poveže usred sedmice ima svoja čišćenja u prvom čitanju — i prvi
reset ih briše. Tačno gubitak zbog kojeg ovi snimci i postoje.

#### Popravka: prvo čitanje piše *baseline*

Prvo čitanje sada upisuje događaje za ta tri tipa, označene
`baseline: true` i **datirane na povezivanje, ne na čitanje**. Čitalac mora moći
razlikovati „ovo si očistio u četvrtak" od „ovo je već bilo gotovo kad si došao",
a datiranje na čitanje bi tvrdilo da je igrač sve to uradio u sekundi kad je
zalijepio ključ.

Postignuća ostaju izvan baseline-a: 364 završena postignuća su zid, ne istorija —
i, za razliku od rajdova, mogu se ponovo pročitati iz API-ja u cijelosti.

**Stari test je tvrdio suprotno i prolazio dok su se podaci gubili.** Sada opisuje
gubitak.

Ona četiri susreta su vraćena ručno, sa bilješkom u payloadu odakle su — bila su
naše provjereno opažanje, ne pretpostavka.

#### Katalog je dobio strukturu

Sva tri endpointa naloga odgovaraju **golim slugovima**: `["samarog","deimos"]`.
Kojem krilu pripadaju piše u `/v2/raids`, pa katalog sada preslikava i `raids`
(6), `dungeons` (8) i `worldbosses` (15) — 16 zahtjeva ukupno, samo struktura,
jer **API nema prikazno ime ni za jedno od njih**. Slugovi se prevode mehanički
(`vale_guardian` → `Vale Guardian`), ne iz tabele imena koju niko ne bi mogao
provjeriti.

#### Puno čitanje je sada 19 zahtjeva, ne 18

`account/dungeons` je devetnaesti. Svaki komentar koji je tvrdio osamnaest je
ispravljen — broj je činjenica o spisku, ne slogan, a ovaj repo je već dvaput
ugrizen brojkama koje su ostale u prozi nakon što se stvar promijenila.

#### Čega namjerno nema

**Nikakve tvrdnje da je igrač „spreman za rajd".** Oprema ne govori ništa o tome
zna li neko susret, a alat koji drugo zaključuje iz prvog sprema ljude da budu
izbačeni iz grupe.

### Javni dio — `/gw2/database`

Po planu je ovo **motor dolaska**: javni dio mora biti koristan **bez ključa**, a
povezivanje naloga ga personalizuje, ne otključava.

**Podjela ide po putanji, ne po stranici.** Sve pod `/gw2/database` je isto za
svakog igrača i **indeksira se**; sve pod `/gw2` je nečiji nalog i nosi
`noindex`. Tako je robots priča jedna linija umjesto procjene po ruti, i čitalac
koji dođe iz pretrage nikad ne padne na stranicu koja se njemu ne iscrta.

| | |
|---|---|
| `/gw2/database` | hub |
| `/gw2/database/crafting` | indeks, 131 stranica po 100 |
| `/gw2/database/crafting/{id}-{slug}` | **13.024 stranice** recepata |
| `/gw2/database/masteries` | 40 traka, svaki nivo i cijena |

#### Server-rendered je uslov, ne preferenca

Puzač nema `localStorage`. Ove stranice čitaju kroz **serverski fetch** sa
internim tokenom (`lib/gw2public.ts`), ne kroz autentifikovani axios klijent kao
lični dio (`lib/gw2.ts`). Provjereno na produkciji: `<h1>` s imenom predmeta,
imena materijala i **46 različitih internih linkova** u sirovom HTML-u.

Svaka stranica recepta linka na svoje materijale **i** na ono u šta predmet ulazi
(`used_in`), pa je skup **povezan graf**, ne spisak. To je za otkrivanje važnije
od same indeks stranice.

Indeks stranice **poslije prve su `noindex, follow`**: vrijednost je na
stranicama predmeta do kojih vode, a sto skoro identičnih indeksa koji se
takmiče međusobno ne pomaže nikome.

#### URL nosi id, slug je ukras

74.265 predmeta dijeli 51.604 imena, a jedno se pojavljuje **135 puta**. Ruta
koja bi hvatala po slugu pukla bi na „Fallen Adventurer's Backpack" i nigdje
drugdje — najgora vrsta greške za kasnije. 103 reda imaju **prazno ime** i ne
dobijaju stranicu.

#### Greška koja je htjela 404 u vlastitoj paginaciji

Jedan broj odlučuje tri stvari: koliko stranica indeks nudi, koliko URL-ova
sitemap navodi, i šta hub kaže čitaocu.

Građen kao `join` + `distinct()`, `paginate()` je brojao **spojene** redove prije
nego se distinct primijeni — **13.156** gdje ih je **13.024**, dakle 132 stranice
gdje ih je 131. Zadnja bi bila prazna, a indeks praznu stranicu pretvara u 404 —
i sitemap bi pokazivao na nju.

Dovoljno je 105 predmeta sa više recepata. Sada `whereExists` (broji svaki
predmet jednom **po konstrukciji**), i **sitemap zove istu metodu kao API** —
lekcija koju je ovaj repo već platio sa `sitemap-videos.xml`.

#### „U šta ovo ulazi" ima prekidač po drajveru

Produkcija je PostgreSQL i `@>` je ono što odgovara `gw2_recipes_ingredients_gin`
— **0,147 ms** naspram 9,2 ms za skan koji je zamijenio. Suite vrti na SQLite,
koji nema ni jedno ni drugo, pa tamo ide `json_each` + `json_extract`.

Ono čega **namjerno nema** je `LIKE` nad serijalizovanim JSON-om: prošao bi svaki
test u fajlu i tiho pronalazio predmet 1000 kad se traži 100.

#### `revalidate` mora biti literal

Next čita segment konfiguraciju **statičkom analizom modula**, pa
`export const revalidate = GW2_REVALIDATE` nije vrijednost koju vidi: build pada
sa „Invalid segment configuration export detected", a rute onda vraćaju **404**.
Broj se mora napisati na mjestu.

Ostatak sajta je bio netaknut — kvar je po segmentu — ali deploy ga **jeste**
isporučio i te četiri stranice su bile žive i pokvarene dok nije popravljeno.

#### Sitemap

`sitemap-gw2.xml`, 2,2 MB, 13.027 URL-ova (13.024 predmeta + 3 hub stranice),
piše se u **kataloškoj** polovini generatora — ovo se mijenja kad igra dobije
zakrpu, a ne svakih petnaest minuta.

**`sitemap.xml` se piše u sadržajnoj polovini.** Pokretanje samo `--catalogue`
napiše `sitemap-gw2.xml` ali **ne osvježi indeks koji ga imenuje**; treba i
`--content` (ili puni noćni prolaz).

### Frontend — `/gw2`

> **Na grani `redizajn` (28. 12. 2026.)** ekrani su novi (`app/gw2`, bez `components/gw2`), pa ostatak ovog
> odjeljka opisuje sajt koji je na produkciji. Stanja i pravila su ista. Razlike:
>
> - `/gw2` je Tonight, a `/gw2/tonight` preusmjerava na njega; lik i oprema su na `/gw2/hero`.
>   `/gw2/database/crafting` preusmjerava na `/gw2/database` (sitemap ga još nabraja).
> - Ključ ide samo u `POST /gw2/connect` i ne ostaje u pregledaču. Nijedna stranica ne zove ArenaNet.
> - Kvačice na Tonight su `POST /gw2/confirm` sa subjektom `tonight`, i traju do dnevnog reseta.
> - Nova polja: `done_tonight` (`/gw2/tonight`), `featured_character` (`/gw2/connection`),
>   `continent_rect` po mapi, `order` po poglavlju priče, ikona po nivou masteryja (javni paket je verzija 4).
> - Oglasi su u `app/gw2/Ads.tsx`, najviše dva po stranici.
> - Devet vodiča za mountove ima `personalise_as` kao `guide:mounts/x`, a API traži `guide:mounts:x`;
>   frontend to prevodi.
> - Izgled (29. 12. 2026.): početni ekran s mapom i mapa insighta su ostali preko cijelog ekrana, s trakom `Tabs`
>   na vrhu. Sve druge stranice stoje u `Page` iz `Frame.tsx`: jedan prozor preko slike, širok kao header
>   (`<Shell wide>`, do 1584 px), s jednim menijem lijevo. Meni je lista `MENU` u istom fajlu; nova stranica se
>   dodaje tamo i svoje ime daje kroz `on`. Izbori stranice (lik, statistike, filteri) idu kroz `set`, uz naslov.
>   Ispod 1100 px meni se sklapa iza jednog dugmeta. Ploče se slažu po širini koju imaju (`@container`), ne po
>   širini prozora. Klasa stranice je `gwp`; `gw` pripada člancima (`article.css`).
>   Prva verzija istog dana išla je od ruba do ruba i na 2550 px se raspala: svaku stranicu gledati i na toj širini.
> - `/gw2/items?q=` nudi samo ono što ima recept (igre, ili provjeren recept iz Mystic Forgea).
> - Javni vodič nosi `chain`: lanac postignuća sa svim koracima, i za gosta (javni paket je verzija 5).
> - `gw2_items.details` nosi `default_skin`, po njemu se nalazi predmet za skin koji fali i njegova cijena.
>   `<c=…>` oznake boje skidaju se pri čitanju kataloga. **Poslije objave** jednom pokrenuti
>   `gw2:catalogue --force` za `--only=items`, `--only=titles` i `--only=achievements`; stari redovi inače
>   ostaju kakvi su bili.
> - Planer kaže da neki lik može napraviti predmet samo ako je disciplina aktivna i dovoljno visoka za recept.

Klijentski, i to namjerno: sve na stranici je nečiji vlastiti nalog pročitan
ključem koji je samo on dao. Nema šta da se server-renderuje za pretraživač i
nema šta da se keširа između posjetilaca, pa je stranica `noindex`. **Javne,
indeksabilne stranice alata tek treba napraviti** — one su motor dolaska, ova
nije.

Pet stanja, i zadnja dva se najlakše promaše:

| Stanje | Šta se crta |
|---|---|
| odjavljen | poziv na prijavu |
| bez veze | forma za ključ |
| spreman | dashboard |
| **čita** | „čitamo tvoj nalog, traje pola minute" |
| **nije uspjelo** | `sync_error` + „pokušaj ponovo" i „odspoji" (od 28. 10.; prije je izgledalo kao „čita", zauvijek) |

„Čita" postoji jer **ništa na stranici ne zove ArenaNet dok neko čeka**. Čitanje
je posao u redu; tih pola minute pošteno je napisati rečenicu, a ne nacrtati
prazan dashboard koji izgleda pokvareno.

#### Okvir — od 28. 10. 2026.

Redizajn po mockupima, plan u `gw2/REDIZAJN.md`. Prvi korak je okvir:
`app/gw2/layout.tsx` stavlja **svaku** `/gw2` stranicu (i javnu polovinu) u
`Gw2Shell` — lijevi meni (`Gw2Nav`) **ispod headera sajta**, koji ostaje. Ispod
`lg` meni je bottom sheet sajta, otvoren iz trake na vrhu stranice koja imenuje
gdje si.

- Meni ima dvije grupe — „Your account" (noindex, treba ključ) i „Reference"
  (javno) — i **samo rute koje postoje**. Achievements i Fractals iz mockupa
  dolaze sa svojim stranicama.
- Na vrhu menija je stanje veze (`GET /gw2/connection`, jednom po ulasku u
  alat). Dashboard ga **javlja** meniju (`useGw2Shell().reportConnection`) pri
  svakom čitanju, povezivanju i odspajanju — inače bi meni pisao „No account
  connected" pored dashboarda koji je upravo pročitao nalog.
- `Gw2Hero` zamjenjuje `PageHero` na svim stranicama alata: natpis, naslov u
  rečeničnom padežu, opis, slika desno (`art`, kad postoji u
  `/images/gw2/`) ili prelaz u boji domene dok je nema. Fontovi su sajtovi —
  serif iz mockupa je odbijen.
- `tp-page` ostaje na svakoj stranici, ne na okviru: animacija ulaska i
  zatamnjenje pri navigaciji pripadaju stranici koja se mijenja, ne meniju.
- Red od deset linkova na dashboardu i „← Back to the advisor" na podstranicama
  su izbačeni — meni ih zamjenjuje.

#### Dashboard po mockupu 1 — faza 2, 28. 10. 2026.

**Dvije stranice iz jednog klijenta.** `Gw2Client view="overview"` (`/gw2`) je
pregled: pet kartica, tri preporuke s „View all recommendations →", oprema, i
desno samo **Tonight u jednom satu** (`getTonight(60)`, vlastiti zahtjev) i
**Easy wins**. `Gw2Client view="next"` (`/gw2/next`, noindex, u meniju kao „What
should I do next?") je puna stranica savjeta: izbor cilja s pinovima, vrijeme,
„not tonight", i svih šest kartica. Pet stanja (odjavljen, bez veze, čita, palo,
spreman) ostaje na jednom mjestu.

**Šta se preselilo s desne kolone** — ništa nije izbačeno:

| Panel | Sada |
|---|---|
| Wizard's Vault „Open right now", sezona, Today | `/gw2/tonight` — `GET /gw2/tonight` vraća `vault`, `season`, `today` |
| „Since you connected" | `/gw2/account` — `GET /gw2/account` vraća `history` (`Dashboard::history()`) |
| „Your connection" (refresh, full read, odspoji, dozvole koje fale) | `/gw2/account`, komponenta `ConnectionPanel`; stanje veze je i u meniju |

**Kartica preporuke** ima scenu na vrhu (`DOMAIN_ART` iz `lib/gw2domain.ts`
kad slika postoji, inače scena mastery trake, inače prelaz u boji domene),
predmet u prstenu, traku i dugme. Traka i dugme dolaze **samo s backenda**, u
`details`:

- `progress` `{current, target, unit}` — gear 9/12 core slotova, AR 20/150,
  mountovi, nivoi trake, vault cilj, koraci postignuća. Nema ga na
  „unspent points" — potrošeno naspram zarađenog nije cilj.
- `action` `{href, label}` — `CardAction::page()` za naše stranice
  (`/gw2/masteries`, `/gw2/tonight`), `CardAction::guide()` za vodič **samo dok
  je objavljen** (neobjavljen je 404). Postignuće nema dugme — ima wiki link.
  `CardAction::guide()` pita bazu svaki put, namjerno: statički keš bi pod
  Octaneom nadživio zahtjev.

Gear kartica crta i red od dvanaest nošenih komada (`wornPieces()`).

**Easy wins** nosi nagradu: `points` (AP iz tierova kataloga — svi tierovi iznad
trenutnog broja, sabrani; `null` kad katalog nema tierove, što nije isto što i
nula) i `mastery_region` u pravopisu naloga.

`Dashboard::PAYLOAD_VERSION` je 4 — oblik payloada se promijenio.

#### Masteries po mockupu 3 — faza 3, 28. 10. 2026.

Regije su **tabovi** (redom izlaska ekspanzija), a ostatak stranice je o
izabranoj. Otvara se na regiji kojoj treba najviše poena, a za koju imamo šta
imenovati. `GET /gw2/masteries` po regiji sada nosi:

- `points_needed`: koliko bi još poena kupilo sve u regiji. Nula znači da je
  svaki tier plaćen, pa stranica to kaže umjesto da šalje igrača po insight.
- `points_to_get`: do osam mjesta za sljedeći poen
  (`Dashboard::pointsToGet()`). Samo dva izvora, i oba sigurna:
  - **postignuća** iz `nearlyDone` čije nagrade imenuju regiju;
  - **insighti** koje `account/mastery/points.unlocked` ne navodi.

  Redoslijed: postignuće na jedan korak, pa insighti od najbližeg waypointa,
  pa postignuća s više koraka. Bez liste otključanih (ključ bez
  `progression`) nijedan insight se ne proglašava nedostajućim
  (`insights_known: false`).
- `zones`: mape regije s okvirom i insightima (pokupljen / nije / ne zna se),
  iz `MasteryInsights::zones()`.

Uz to, na vrhu: `easy_wins`, pet najbližih postignuća s nagradom.

**Udaljenost je pojas, ne vrijeme.** `MasteryInsights::reach()` vraća
`close` (≤ 350), `walk` (≤ 950) ili `far`. Granice su **izmjerene** 28. 10.:
od 307 insighta četvrtina je unutar 350 jedinica od waypointa, tri četvrtine
unutar 950. Prava linija ne broji litice ni krošnje, i UI to kaže.

**Mapa je iz ArenaNetovog servisa pločica**
(`tiles.guildwars2.com/1/1/{z}/{x}/{y}.jpg`, dio zvaničnog API-ja, CSP ga
već pušta). Dvije stvari su provjerene, ne pretpostavljene:

- `max_zoom` kaže 8, ali na zoomu 0 je kontinent širok 2,5 pločice, pa je
  piksel na zoomu z **2^(7−z)** jedinica. Pločica na zoomu 4 nad Auric
  Basinom je Tarir.
- PoF mape su u katalogu samo na spratu 49, za koji pločica nema (404). Sprat
  1 crta i Crystal Desert, pa se uvijek koristi sprat 1.

`Gw2Map.tsx`: `ZoneMap` je SVG, zoom se bira tako da regija bude oko 800 px.
`TileThumb` je isječak terena oko jednog insighta, umjesto naslikanih scena
iz mockupa.

**Umjesto „Currently Training"** stoji „Next tier your points buy": API ne
kaže koja se traka trenira ni koliko iskustva ima, ali kaže koji tier
nepotrošeni poeni plaćaju. „Nearby Priorities" u metrima postale su lista s
chat kodom najbližeg waypointa. Weekly Completion Score ne postoji.

`ChatCode.tsx` je izvučen iz `InsightList` — sad ga koriste dvije stranice.

#### Tonight po mockupu 4 — faza 4, 28. 10. 2026.

**Nagrade dolaze iz producera, ne iz pravila.** `details.rewards` je lista
`{kind, amount?, name?}`. Svaki producer zna šta njegov korak plaća, bez ijedne
nove kolone:

| Producer | Nagrada |
|---|---|
| VaultObjectives, UnclaimedAcclaim | `acclaim` s iznosom iz igre |
| NearlyDoneAchievements | `ap` (iz tierova) i `mastery_point` kad nagrade imenuju regiju |
| MasteryTierToBuy | `mastery_tier` s imenom tiera |
| GearGaps | `ascended` sa slotom |
| MountsToUnlock | `mount` s imenom |

AgonyGap, EmptyCoreSlots i UnspentMasteryPoints nemaju nagradu koju bi mogli
imenovati, pa je ne izmišljaju.

`SessionPlan` prenosi `rewards`, `icon` i `background` u korak i sabira
`plan.rewards` **samo preko planiranih koraka**. Ono što je palo ispod
budžeta nije večerašnje. Iznosi se sabiraju, a stvari se navode po imenu.
**Zlata nema** — mockup ga crta, ali nijedan korak ne zna koliko zlata
donosi.

**Tonight se vaga kao dashboard:**

- prema prikačenom cilju, ako ga ima;
- bez onoga što je izbačeno u „Not tonight". `GET /gw2/tonight` prima
  `avoid[]`.

„Adjust plan" iz mockupa je upravo to: igrač kaže šta mu se ne radi, i plan
se ponovo izvaga.

Stranica, po mockupu:

- izbor vremena i „Not tonight";
- vremenska osa s karticama (ikona ili scena, raspon minuta, oznake nagrada,
  obrazloženje desno);
- „If you have extra time" kao kartice.

Desno su Active priorities, Current events (samo provjereni rasporedi, sa
oznakama Live now / Soon / Upcoming i „done today" iz naloga) i Potential
rewards tonight, pa Vault, sezona i Today.

`Dashboard::PAYLOAD_VERSION` je 5.

#### Ascended set po mockupu 2 — faza 5, 28. 10. 2026.

**Ruta je `/gw2/ascended`, ne `/gw2/goals/...`.** `/gw2/goals/first-ascended-set`
je vodič od septembra, a `/gw2/goals` je 301 na `/gw2/planner`. Alat stoji pored
vodiča, kao `/gw2/legendary` pored vodiča o legendarnima. U meniju je „Ascended
set", odmah ispod „What should I do next?".

**Cilj se čita s lika, a igrač ga može promijeniti.** Crafting planner traži da
igrač imenuje predmet, jer API ne kaže koje statove ni koju težinu neko želi.
`AscendedSet::choose()` i dalje ne pogađa:

- **Težina** se čita iz `weight_class` nošenog oklopa, ne iz tabele profesija.
  Bira se samo kad lik nema oklopa iz kojeg bi se pročitala.
- **Statovi** su prefiks koji nosi većina od šest komada, i nude se kao izbor.
  Uparuju se **po imenu**, ne po id-u: igra ima pet itemstatova „Berserker's"
  (161, 584, 599, 1046, 1077), a egzotik i ascended koji ga mijenja ne dijele id.
- Komad s izborom statova nosi izbor na nošenoj kopiji (`equipment[].stats.id`),
  ne na predmetu. Vlasnikov Thief nosi šest takvih. `SnapshotReader` sad stavlja
  `stats` i `weight` u `slotItems` (`PAYLOAD_VERSION` 6).
- **Kraftani** znači da ga pravi recept. Tako se set odvaja od rajd, fractal i
  WvW komada iste rijetkosti. Komad s izborom statova se preskače jer nema
  prefiks pod koji bi se svrstao. Izmjereno 28. 10.: po slotu i težini ima oko 38
  prefiksa.

**Jedna zaliha za cijeli set.** `RecipeTree::planMany()` troši isti pool komad
po komad. Šest planova koji čitaju istu banku našlo bi istih 48 ektoplazmi
svaki put. Komad koji već postoji na nalogu (`owned`) planira se prvi, pa se
izbacuje iz materijala: njegova kartica kaže „equip it".

`shoppingList($root, held: true)` vraća i pokrivene listove. To je tab „Already
yours".

**Put je iz plana, ne napisan unaprijed** (`AscendedSet::path()`). Korak koji se
ne odnosi na igrača ne crta se. Mogući koraci:

| Korak | Kad postoji |
|---|---|
| equip | zamjena je već na nalogu |
| discipline | Leatherworker/Armorsmith/Tailor na ocjeni recepta. Gleda se **svaki** lik, i neaktivna disciplina se računa: vraćanje na nju je posjeta stanici, ne 400 nivoa |
| recipes | recept se uči s lista, a `account/recipes` je pročitan |
| time_gated | dnevne izrade (`LegendaryPlanner::today()`). „N dana" je najveći broj koji fali, jer se svaka može jednom dnevno |
| buy | trading post, kupi odmah / ponuda i čekanje |
| gather | ono što niko ne prodaje, bez zlatnog iznosa |
| craft | komadi, x/6 |

**Sedmični napredak je novi tip događaja.** `AccountSync::newAscendedPieces()`
upoređuje opremu koju je sačuvalo zadnje puno čitanje s novom, prije nego je
prepiše. Događaj nastaje kad core slot pređe iz ispod-ascended (ili praznog) u
ascended/legendary. Ne nastaje:

- kad se jedan ascended zamijeni drugim;
- za lika viđenog prvi put.

Brzo čitanje ne čita likove, pa ništa ne piše. Grafikon broji po sedmici igre
(ponedjeljak 07:30 UTC), šest sedmica unazad, samo za izabranog lika. **Počinje
prazan:** igra ne čuva datum ni za jedan komad opreme, i stranica to kaže.
`Dashboard::history()` imenuje i ove događaje.

Šta mockup crta, a ovdje ga nema:

| Mockup | Umjesto toga |
|---|---|
| „Confidence to complete: High" | da li neko na nalogu može kraftati, i ko je najbliži |
| „Gold spent" | ništa — ništa ne bilježi na šta je zlato potrošeno |
| „You are ready to start raiding 100%" (Related goals) | ovosedmični clearovi; uz to AR na liku i mastery poeni |
| četiri koraka puta, napisana unaprijed | koraci iz plana |
| „Why this matters" kao lista prednosti | `standfirst` vodiča i link, **samo dok je objavljen** |

Nakit i leđa su red ispod oklopa, sa stanjem i wiki linkom. Plana nema jer
dolaze iz lovorika, relikvija, postignuća i prodavača, a koji je izvor pravi
nije nešto što nalog kaže.

Kartice preporuka za oklop (`GearGaps`, `EmptyCoreSlots`) sad vode na
`/gw2/ascended` („Plan the armour"), a za nakit na vodič, dok je objavljen.
Migracija `2026_10_28_160000` prebacuje „Plan the materials" u vodiču na novu
stranicu, ali samo dok je link još onaj zasijani i vodič nije pregledan.

#### Faza 6 — ostale stranice, Achievements, Fractals, indeks vodiča (28. 10. 2026.)

**Ostale stranice u istom jeziku.** Legendary, planer, Story, Raids & bosses,
What changed, Account, cijela javna baza (`/gw2/database/*`) i stranica vodiča
imaju `Gw2Hero`, sekcije pod `SectionHeader` i desnu kolonu od 2–4 panela (na
telefonu ide ispod). Funkcije i brojke su ostale iste; na javnim stranicama
metadata, canonical, robots, JSON-LD i `revalidate` nisu dirani. Nove boje
domena u `lib/gw2domain.ts`: `legendary`, `crafting`, `account`, `reference`,
`changes`. Zajednički dijelovi: `Gw2PageParts.tsx` (`PageSummary`,
`SummaryFact`, `Gw2Card`) i `ReferenceCard.tsx` za javnu polovinu. Kartice i
paneli su prvo bili obojeni po domeni, s ikonom u krugu; to je skinuto isti dan
(„Ravan izgled" niže).

Sitne izmjene uz put: na planeru „materijali koji fale" broje samo predmete
(prije je novčić ušao u broj), a u Legendary se prikazuje i broj Mystic Forge
recepata s izvorom. Kartice na dashboardu otvaraju svoju stranicu.

**`/gw2/achievements`** — meni mockupa ga ima, slike ga nemaju, pa je oblik onaj
iz igre: grupe, pa kategorije (`Achievements`).

- **Poeni se sabiraju, ne čitaju.** API nema zbir. Svaki dostignuti tier,
  ponovljiva postignuća do `point_cap`, plus `daily_ap` i `monthly_ap` iz
  `/v2/account`. Postignuća s oznakom Daily ili Monthly se preskaču u zbiru, jer
  su već u ta dva broja. Ponavljanje bez poznatog plafona se broji jednom i
  payload kaže koliko ih je (`repeats_uncapped`).
- **Brojevi po grupi** izbacuju ono što se resetuje (Daily, Weekly, Monthly) i
  skrivena postignuća koja još nisu nađena, jer ih ni igra ne prikazuje. Grupa
  Historical se više ne može raditi, pa kaže samo koliko je urađeno, bez
  imenioca.
- **Sedmični grafikon** broji `achievement_completed` događaje po sedmici igre,
  bez onih koji se resetuju. Na vlasnikovom nalogu ponavljala su se samo tri
  postignuća, i sva tri su dnevna.
- Najbliže završetku dijeli isti mapper s dashboardom (`Achievements::win`).
  Titule na dohvat dolaze iz `Collections::titlesWithinReach()`.

**Mockupov „48% complete" nije nacrtan:** udio svih postignuća u igri broji
dnevna, festivale van sezone i ono što niko ne vidi.

**`/gw2/fractals`** (`Fractals`):

- Lični nivo i tier (`Fractals::tier()`: 1–25 je T1 … 76–100 T4).
- AR svakog lika na 80 prema 150 i stanje ascended slotova, jer infuzije
  ulaze samo u ascended.
- Fractal Attunement nivo po nivo, s opisom iz igre.
- Fractal Relic, Pristine i Unstable Essence iz novčanika.
- Današnji i sutrašnji fractali (`DailyFractals`, vidi katalog gore).
- Grupa Fractals of the Mists i njena najbliža postignuća.
- Vodiči iz porodice `fractals`.

Preporučeni AR po skali i dalje nije tu.

**`/gw2/guides`** je javni indeks vodiča po porodici: server-render, indeksira
se, `revalidate` 3600, i ulazi u `sitemap-gw2.xml` dok ima objavljenih vodiča.
Stranica vodiča dobila je `Gw2Hero` s povratkom na indeks.

U meniju su **Achievements** i **Fractals** pod „Your account" i **Guides** pod
„Reference". Statičke rute `/gw2/achievements` i `/gw2/fractals` stoje pored
porodica vodiča istog imena: `/gw2/fractals/agony-resistance` je i dalje vodič.

Testovi: `tests/Feature/Gw2AchievementsAndFractalsTest.php`, 6 testova.

**Hero slike iz ArenaNet asset kita (28. 10. 2026, vlasnikova odluka).** 17
banera u `frontend/public/images/gw2/hero-*.webp` (2400×700 WebP), izrezanih iz
službenih kitova (osnovni, Heart of Thorns, Path of Fire). Koja stranica nosi
koji je u `HERO_ART` / `guideArt()` u `lib/gw2domain.ts`, a izvor svakog je u
`gw2/REDIZAJN.md` §5. Kit nema svoju licencu, nego upućuje na ArenaNetov
Content Use Policy, a taj pokriva samo fizička lica. Status sajta je dio
pravnog koraka. Do tada `Gw2Hero` uz sliku ispisuje „Art © ArenaNet"; puni
obavezni notice i oznaka u `<title>` su i dalje u pravnom koraku.

Mjereno na vlasnikovom nalogu 28. 10. (kopija u /tmp, bez `point_cap`):

| Šta | Vrijednost |
|---|---|
| Achievements, prvi poziv | 256 ms, 58 KB |
| Achievements, s kešom kataloga | 71 ms |
| Poeni | 3.253 |
| Poeni s plafonima iz API-ja | 3.298 |
| Fractals | ~60 ms, 5 KB |
| Thief | AR 128/150, Tier 1 (nivo 17) |

#### Ravan izgled (28. 10. 2026, vlasnikova odluka)

Prvi rez je crtao mockupe doslovno: svako zaglavlje s ikonom u krugu koja
svijetli, svaki panel s mrljom boje domene u uglu, dugmad i obrubi u boji
domene. Preko cijele stranice ukras je bio sve što se vidi, i vlasnik ga je
odbio kao „AI slop". Pravilo od tada, za sve `/gw2` stranice:

- **Bez gradijenata i bez sjaja.** Prelaz ostaje samo tamo gdje tekst stoji
  preko slike, da se čita: `Gw2Hero` i slike mastery traka na Masteries i
  Tonight. To nije ukras.
- **Bez ukrasnih ikona.** Nema ikona u krugovima, u zaglavljima, u brojkama,
  ni pred redovima liste. Ostaju funkcionalne: strelice na linkovima, kvačica
  za urađeno, upozorenje za blokadu, wiki, kopiranje, ikone u meniju — i sve
  slike iz igre (`GameIcon`).
- **Boja pripada podacima.** Kontejneri su `--surface-1` s obrubom
  `--line-strong`; boja domene ide samo u traku napretka, grafikon i tačku
  statusa. Izabrana stavka ima obrub u akcentu sajta. Dugmad su jedan tihi stil
  (`ActionLink`).
- **Tipografija bez razmaknutih velikih slova.** Natpisi su u rečeničnom
  padežu; naslovi `font-semibold`.

Primitivi koji to nose: `SectionHeader`, `Gw2Panel`, `ActionLink` (bez
`icon`/`tone`), `PageSummary`, `SummaryFact`, `Gw2Card` (bivši `ToneCard`),
`ReferenceCard`, `RecommendationCard`, `StatCards`, `Gw2Nav` (aktivna stavka
ravna, bez sjaja i bez slogana „Tyria awaits"). `DOMAIN_TONE` ostaje, ali samo
za trake i grafikone.

#### Oglasi u GW2 alatu (19. 11. 2026, vlasnikova odluka)

U redizajnu se komponente zovu `TopAd` i `RailAd` (`app/gw2/Ads.tsx`); ispod stoje stara imena, `Gw2TopAd` i
`Gw2RailAd`. Pravilo vodiča, `splitForAd`, je u `app/gw2/prose.ts` i nije isto što i pravilo članaka (`slots()` u
`lib/article.ts`, vidi „Oglasi" u §6).

AdSense je u alatu od 19. 11, na javnim stranicama i na stranicama naloga. Po
stranici idu **najviše dvije jedinice**: `Gw2TopAd`, široki baner preko obje
kolone koji se vidi bez skrolanja (prvi u gridu, odmah ispod hero dijela i
trake stranice; na vodiču između hero dijela i grida, jer grid vodiča
ćelije postavlja ručno), i jedinica iz tabele ispod. Gornja stoji svuda gdje
i donja, pod istim uslovom. Nalog je 21. 8. dobio ograničenje prikazivanja
zbog tankih šablonskih stranica. Ograničenje je u međuvremenu skinuto
(vlasnik, 19. 11.), ali pravila ispod čuvaju da se to ne ponovi:

| Gdje | Šta | Uslov |
|---|---|---|
| Recept (`/gw2/database/crafting/[slug]`) | `Gw2RailAd` na dnu desne kolone | samo `recipe.indexable` (pregledani skup); ostalih ~11.000 je isti šablon |
| Vodič (`/gw2/[family]/[slug]`) | `InArticleAd` između pasusa | `splitForAd`, kao na člancima; kratak vodič ostaje bez |
| What changed, mapa insighta | `Gw2RailAd` | What changed samo kad ima promjena |
| Dashboard, Ascended, planer, Masteries, Achievements, Fractals, Raids, Legendary, Tonight, Story | `Gw2RailAd` na dnu desne kolone | samo kad je nalog pročitan; Story samo za lik s pročitanom pričom |

Bez oglasa ostaju stranice koje su samo put dalje (indeks baze, spisak
recepata, indeks vodiča, indeks insighta, Mastery tracks) i `/gw2/account`.
Bez oglasa su i svi ekrani „connect your account" i greške, jer nemaju desnu
kolonu. Jedinica je uvijek na dnu kolone, daleko od dugmadi „Plan it",
„Copy" i pinova, da ne bi bilo slučajnih klikova. ArenaNetov Content Use
Policy dozvoljava oglase na fan stranicama dok ništa ne zaključavaju; status
sajta kao firme ostaje dio pravnog koraka.

#### Šta je iz mockupa uzeto, a šta nije

Raspored je mockupov. Četiri broja nisu, jer ih ništa ne računa:

| Mockup | Šta se crta umjesto toga |
|---|---|
| „Mastery Progress 73%" | nepotrošene tačke **po regiji** — tačke su zaključane za regiju, zbir po nalogu mjeri veličinu koja ne postoji |
| „2.847 AP, 48% complete" | broj postignuća na jedan korak od kraja; zbir poena je na `/gw2/achievements` (od faze 6), procenta nema |
| „Fractal Level 37 · Tier 4" | nivo, tier (37 je **Tier 2** — 25 skala po tieru, kao u imenima dnevnih fractala) i AR cilj; AR po skali se ne imenuje |
| „Tonight in GW2" (plan po minutima) | prvi sat Tonight plana, **rasponi** i označeni kao naša procjena (od 28. 10.; prije: otvoreni Vault ciljevi, koji su sad na `/gw2/tonight`) |

Zbirnog skora nema nigdje.

**Blokirane preporuke se crtaju, ne skrivaju.** „Infuzije ulaze samo u ascended
opremu" je rečenica koja spašava veče; samo se rangira ispod nečega što igrač
može odmah uraditi.

#### Ključ

Ide u **tijelo** zahtjeva, nikad u query string, i briše se iz stanja komponente
čim je prihvaćen. Ekran za povezivanje imenuje šta svaka dozvola kupuje, pa neko
ko ne želi dijeliti inventar može tu razmjenu napraviti svjesno i i dalje dobiti
savjetnik koji radi.

Registrovan u `lib/tools.ts` (čita ga header dropdown), plus
`lib/mobileBar.ts` i `MoreSheet.tsx`.

#### `/gw2/masteries`

Regije sa stvarnim procentom, pa sve trake po regiji: koji nivo je sljedeći, šta
košta, i da li ga nepotrošene tačke **dosežu**. Odvojen endpoint
(`GET /api/v1/gw2/masteries`) jer je četrdeset traka sa imenima nivoa nekoliko
kilobajta koji naslovnoj ne trebaju.

Tri stvari sa mockupa 3 nisu nacrtane jer ih ništa ne računa: **„Currently
Training"** (API to ne izlaže), **„Nearby Priorities"** sa udaljenostima u
metrima (treba živa pozicija igrača) i **Weekly Completion Score**.

Traka koja se broji je **ona koja se kupuje** (`tiers_paid + 1`), ne broj
plaćenih — inače piše „tier 0 of 4" za traku koju niko nije počeo, što je
aritmetika koja curi u engleski.

#### `/gw2/planner` (bivši `/gw2/goals`, 301)

Pretraga predmeta, pa plan: šta treba, šta već imaš i šta fali. Razlaganje se
crta kao stablo, a **spisak za nabavku samo listove**.

Mockup 2 („Ascended Set Planner") je od faze 5 vlastita stranica,
`/gw2/ascended` — vidi gore. Ovdje ostaje planer za bilo koji predmet; kartice
komada na `/gw2/ascended` vode ovamo s `?item=`.

#### `/gw2/tonight`

Izbor vremena (30 min / 1 h / 2 h / bez limita) i „Not tonight", pa
**vremenska osa** koraka, ispod nje „ako imaš duže", a sa strane mjereni
prioriteti. Panel sa rasporedom događaja se crta tek kad neko unese i provjeri
vremena.

„Potential Rewards Tonight" se crta od faze 4, iz `details.rewards`. Nije
nacrtano: „Current Events" dok tabela `gw2_events` ne dobije provjerene redove,
i minutne brojke kao tvrdnje. Ovdje su rasponi, i piše da su naši.

#### `/gw2/content`

Krila rajdova sa susretima, petnaest svjetskih bosova, osam tamnica. Dvije
kolone — „ove sedmice / danas" iz igre i „ikad" iz naših snimaka — i panel na
vrhu koji **objasni razliku i ispiše datum** od kog „ikad" počinje.

### 28. 10. 2026 — šest grešaka i ekrani koji su falili

Pregled 27. 10. je našao da backend već zna stvari koje sajt nije pokazivao, i
nekoliko kvarova koji su svi bili tihi. Svaki ima test, i svaki test je
provjeren tako da padne kad se popravka vrati.

| | Šta je bilo | Popravka |
|---|---|---|
| Puni sync | `now()->diffInMinutes($prošlost)` je u Carbonu 3 **negativan**, pa je „manje od sat” uvijek bilo tačno i dugme nikad nije dalo puno čitanje | poređenje trenutaka, `isAfter(now()->subHour())` |
| Priča | rate limit usred čitanja priče je bio progutan, a likovi koji nisu pročitani dobijali su `quests = []` — **brisalo je poznat napredak** | `Gw2RateLimited` prekida petlju; nepročitano se ne piše, novo ostaje `null` (nepoznato) |
| „Nothing equipped” | pravilo za prazan slot je radilo na `GearGaps`, koji emituje samo slotove **u kojima nešto ima** — rečenica je išla preko nošenog egzotičnog prstena | vlastiti producer `EmptyCoreSlots`; migracija ispravlja red na produkciji jer se seederi ne pokreću pri deployu |
| Dashboard 500 | postignuće kojeg katalog još nema (zakrpa prije noćnog osvježenja) → `->icon` nad `null` | `?? null` kao i ostala polja |
| Povezivanje 500 | drugi poziv ArenaNetu u `connect()` nije bio zaštićen, a `ConnectionException` (timeout) nije bio mapiran nigdje | oba postaju `Gw2Unavailable` s porukom igraču |
| Zaglavljen status | posao bez `failed()` je ostavljao `syncing`/`pending` zauvijek; rate limit u zadnjem pokušaju je radio `release()` koji se više nikad ne izvrši | `failed()` + odgovor umjesto release u zadnjem pokušaju |

Uz to: keš dashboarda je nosio pin ali ne i izabranog lika ni zadnju potvrdu, pa
je izbor lika kasnio do sat vremena — sad su oba u ključu. Admin padajući meni
producera nije imao `MasteryTierToBuy` ni `MountsToUnlock`, pa se ta pravila nisu
mogla sačuvati u adminu.

**Ekrani:**

- **Izbor lika** iznad kartica (kad nalog ima više od jednog), sa „Our pick” za
  povratak na naše rangiranje.
- **Pin cilja** — svaki cilj ima dugme za pin; čip svijetli po onome za šta je
  odgovor stvarno računat (`goal_in_use`), ne samo po izboru u ovom prozoru.
  Ranije je pin tiho oblikovao savjete dok je UI pokazivao da ništa nije izabrano.
- **Panel „Your connection”** — zadnje i zadnje puno čitanje, greška synca,
  dozvole koje ključ ne dijeli, *Refresh*, *Full read* i **Disconnect**.
  Ekran za povezivanje obećava da odspajanje briše ključ, a dugmeta nije bilo
  nigdje na sajtu.
- **Stanje „čitanje nije uspjelo”** — prvo čitanje koje padne ranije je
  izgledalo kao ono koje još traje, zauvijek.
- **`/gw2/story`** — priča po liku, sa izborom lika. Sezona koja se grana nema
  imenilac; poglavlja samo za neke rase nose ime rase.
- **Postavke → povezani nalozi** dobili su GW2 karticu (otvori, re-sync,
  disconnect). Koristi GW2 endpointe, ne generičke: generički sync za ovaj
  provider nema granu i odgovara „queued” a ne šalje ništa.

**Namjerno nije napravljeno:** ekran za potvrde (`POST /gw2/confirm`). Odgovor
se pamti, ali ga **ništa ne čita** — ni pravila, ni savjetnik, ni priča. Pitanje
čiji odgovor ništa ne mijenja je tačno ono što ovaj alat svugdje drugdje odbija;
prvo treba pravilo koje ga koristi.

### 28. 10. 2026 — linkovi na wiki

Sve o čemu alat govori vodi na službeni wiki (`wiki.guildwars2.com`). **Wiki se
nikad ne čita** — link se slaže iz naših podataka u `Services/Gw2/Wiki`, a wiki je
samo odredište. Kad wiki ne radi (od ~21. 10. vraća 200 sa stranicom za
održavanje), ništa kod nas ne pada.

**Predmet ide po chat kodu, ne po imenu.** 74.265 predmeta dijeli 51.604 imena,
pa link po imenu za hiljade njih otvara pogrešnu stranicu. Chat kod je ono što
igra ispiše u chatu: `[&` + base64(`0x02`, količina, id kao 4 bajta LE) + `]`
— 19721 je `[&AgEJTQAA]`. Wikijeva pretraga ga dekodira i otvori stranicu čiji
infobox nosi taj id:

```
https://wiki.guildwars2.com/index.php?title=Special%3ASearch&search=%5B%26AgEJTQAA%5D&go=Go
```

Taj URL u testu je onaj kojim gw2treasures linkuje isti predmet u produkciji, a
ne vrijednost koju je naš kod proizveo pa je prepisana u vlastiti test.

**Ono što API imenuje ide po tačnom imenu** — postignuća, mastery trake,
mountovi, Agony Resistance, Wizard's Vault. `go=Go` otvori stranicu kad se naslov
poklapa, a inače pokaže rezultate pretrage — nikad 404.

**Rajdovi, krila, tamnice i world bossovi dobijaju link tek kad ga urednik
provjeri.** API ih zna samo po slugu (Dhuumov encounter je `voice_in_the_void`),
a naslov napravljen od sluga može biti tačno neka druga stranica. Zato je svaki
od njih red u `gw2_sources` sa kolonom `subject` (`raid_encounter:vale_guardian`,
`raid_wing:…`, `dungeon:…`, `world_boss:…`): `WikiPages::ensure()` ga napravi s
predloženim URL-om i **bez `checked_at`**, i dok ga niko ne potvrdi, čitalac ne
vidi nikakav link. Redove pravi migracija `2026_10_29_090000` i noćni
`gw2:catalogue` kad igra doda nešto novo; urednikov ispravljen URL se nikad ne
prepisuje. Checkpointi (`spirit_woods`, `escort`) nemaju red — nisu kill i
stranica za „Escort" je stranica za riječ.

Potvrđuje se s `gw2:confirm source <id>` (pa isto s `--yes`): komanda dohvati tu
jednu stranicu i pokaže **naslov**, ne status — dok wiki ne radi, svaki URL
vraća 200 sa obavještenjem o održavanju, pa bi provjera statusa potvrdila stotinu
stranica koje ne postoje. Članak se prepoznaje po sufiksu „ - Guild Wars 2 Wiki
(GW2W)"; sve drugo se odbija. Dohvata se samo `/wiki/…` (robots.txt zabranjuje
`index.php` i `Special:`), i samo kad neko pokrene komandu — nikad automatski.

Vodič za mount nosi ime koje igra daje mountu iz `gw2_reference`
(`mounts_types`: naš URL kaže `turtle`, wiki „Siege Turtle"). Vodič o cijelom
sistemu nema link — nijedna stranica mu ne odgovara, a pogođena je gora od nijedne.

**Dugme za kopiranje chat koda** stoji uz svaki predmet. To je dio koji radi i kad
wiki ne radi: kod zalijepljen u igru otvori predmet. Ako preglednik odbije
clipboard, poruka ispiše kod.

`rel="nofollow"` jer wikijev `robots.txt` zabranjuje `index.php` i `Special:`
stranice. Čitalac koji klikne nije crawler, ali naše indeksirane stranice ne
trebaju slati pretraživače tamo gdje ih vlasnici ne žele.

Gdje se vidi: kartice savjeta, Easy wins, oprema, plan za večeras, masteries,
sadržaj (krila, bosovi, tamnice — kad su provjereni), planer (cilj, lista, „ne kupuje se", stablo), i
javno: recept (predmet, materijali, „u šta ulazi"), masteries, vodič za mount.
**Stablo na javnoj stranici recepta namjerno nema link po čvoru** — svaki čvor
vodi na našu stranicu tog predmeta, koja ga ima, a stablo legendarnog ima desetine
redova.

`PAYLOAD_VERSION` je 3 i na dashboardu i na javnim stranicama — oblik se
promijenio.

### 28. 10. 2026 — izvori na vodičima

Svaki vodič na dnu ima blok **Sources**: redovi iz `gw2_sources` po
`source_ids`, sa vrstom i datumom provjere. **Neprovjeren izvor se pokazuje kao
neprovjeren** („not checked yet"), ne skriva se — čitalac koji odlučuje koliko
vjeruje stranici zaslužuje istu razliku koju vidi urednik. `internal://` izvori
(mjerenje, urednička odluka) se imenuju ali ne linkuju. Redovi sa `subject`
(wiki stranice za rajdove i bosove) nisu citati i ne pojavljuju se ovdje, osim
ako ih urednik izričito doda vodiču.

### 28. 10. 2026 — ostatak plana (tačke 3–14)

Plan je na https://claude.ai/artifact/X4s3fkfKj5hinZfpBVxTvr. Pravni korak (15)
je namjerno ostao zadnji i nije dio ovoga.

**Novo u katalogu** (`gw2:catalogue`, samo na promjenu builda):
`legendaryarmory`, `mapchests`, `dailycrafting`, `wizardsvault` (sezona — jedan
objekt, zato tip `single`), `wizardsvault/listings`, `minis`, `outfits`,
`skins` (~54 zahtjeva) i `continents`. **`continents` se čita floor po floor**
(~90 zahtjeva, floor 1 je 7,9 MB JSON-a, memorija se za taj korak diže na 768M)
i svodi na tri liste po mapi: insighti, hero challenge, waypointi s chat kodom.
Mapa bez insighta i challenge-a se ne čuva.

**Novo na nalogu** (`AccountSync`): `account/mapchests` i `account/wizardsvault/listings`
(progression), `account/skins|minis|outfits|titles` (unlocks, u `unlocks`), i
`commerce/delivery` + `commerce/transactions/current/buys|sells` (tradingpost,
`page_size=200`). Brzo čitanje sad uključuje škrinje i TP. Ključ bez scopea
endpoint ni ne pita, i kolona ostaje `null` — što UI čita kao „ne znamo", ne
„nema".

**3 — sezona Vaulta** (`VaultSeason`, kartica `season` na dashboardu): kraj
sezone iz `/v2/wizardsvault`, Astral Acclaim (valuta 63) iz walleta, i
ograničene nagrade koje nalog nije kupio do limita. Neograničene se ne nabrajaju.
Dvije tvrdnje o kraju sezone nose izvor: Featured prelaze u Legacy **20% skuplje**
— ArenaNet kaže samo „slightly higher"; 20% je izmjereno poređenjem listinga iz
8. 3. 2026 (Wayback) i 28. 10. 2026 (375 → 450, 1000 → 1200) — i limiti se
resetuju sa novom sezonom (bilješke 7. 11. 2023). API-jev `start` sezone
(2024-12-31) je pogrešan i ne prikazuje se.

**4 — već sinhronizovano**: Legendary Armory s `max_count` (koliko još kopija
ima smisla); dnevni craftovi u dnevnoj listi; **planer označava recepte koji se
uče sa sheeta** (`LearnedFromItem`) a nalog ih nema — `recipes_to_learn`, `null`
kad `account/recipes` nije pročitan.

**5 — cijene i JSON-LD**: javna stranica recepta ima cijenu predmeta i materijala
(oba smjera tržišta), **izvan 24-satnog keša recepta** (cijena se mijenja svake
noći), s datumom i oznakom kad je starija od 3 dana. Valute u Forge receptu nisu
u zbiru, osim coina. JSON-LD: `BreadcrumbList` na svim javnim GW2 stranicama,
`Article` na vodičima, `WebApplication` na `/gw2/database` (sam `/gw2` je
noindex). Namjerno **nije `Product`** — nema cijene u novcu ni prodavca.

**6 — pregled vodiča i pravila**: `gw2:confirm guide|rule <id> --by=ime --yes` (vodiči i
pravila) upiše `reviewed_at`, `game_build` i `owner`, a ispis nabroji
neprovjerene izvore. **Sam pregled je vlasnikov posao** — 17 vodiča i 12 pravila
i dalje nisu pregledani.

**7 — raspored world bossova**: 15 redova u `gw2_events`, **neobjavljeno i
neprovjereno**. Vremena se slažu u svakom izvoru; za 13 osnovnih bossova i sa
ArenaNetovom UTC tabelom iz 2014. Drakkar i Of Mists and Monsters imaju samo
community izvore. Waypointi i chat kodovi su iz `/v2/continents`. Trajanje je
prazno — nijedan izvor ga ne daje, samo prozore tajmera koji se ne slažu. Red ide
čitaocu tek kad ga neko provjeri u igri (`gw2:confirm event <id> --where="In game, datum" --yes`). Na `/gw2/tonight` tada piše „Not killed today" iz
`account/worldbosses` — jedino što tajmeri bez ključa ne mogu.

**8 — G8 i dnevna lista**: `gw2:sync-accounts --quick --force` u **23:30 UTC**
svaki dan i **ponedjeljkom 07:00 UTC** — prije resetova, inače čitanje u 03:30
nikad nije vidjelo bossa ubijenog uveče. Panel **Today** (`DailyChecklist`)
računa reset **od trenutka čitanja**, ne od pravljenja stranice, i kaže kad je
reset prošao. Dvije granice su napisane u panelu: `/v2/mapchests` nema JW ni VoE
škrinje, `/v2/raids` nema najnovije encountere (#148).

**9 — mastery insighti**: `/gw2/database/insights` i stranica po mapi (javno,
sitemap), s najbližim waypointom i njegovim chat kodom (računato iz koordinata
igre). Prijavljenom igraču se dodaju kvačice. **Id-jevi su provjereni na
vlasnikovom nalogu 28. 10.**: od 104 otključana, 22 su insighti s mape, 82 su
mastery nagrade iz postignuća — isti prostor id-jeva. Hero challenge se samo
broji: `characters/:id/heropoints` vraća prazno za sve od EoD-a.

**10 — vlasništvo** (`Ownership`, `/gw2/account`): `access` nalog + `gw2_products`.
PathOfFire računa i HoT (gw2-api #86); VoE je **nepoznato**, ne „nema" (#118); LW
sezone iz `included_with` (LW2 besplatna, LW3–4 uz HoT/PoF, LW5 uz EoD — od
13. 10. 2026).

**11 — šta se promijenilo** (`/gw2/whats-new`, javno): 45 datiranih promjena od
2023, svaka svojim riječima i s izvorom (skoro sve guildwars2.com). Prijavljen
igrač upiše kad je zadnji put igrao (`PUT /gw2/returned`, pamti se kao potvrda
`returned_from`), i lista se suzi na to i na ono što posjeduje.

**12 — kolekcije**: skinovi, miniji, outfiti, titule; najjeftiniji nedostajući
po komadu (nikad zbir), i titule najbliže kraju po postignuću. Skin → predmet ide
preko `details.default_skin`, keširano po buildu.

**13 — Trading Post i subtoken**: šalter (zlato i predmeti), otvoreni nalozi i
koliko zlata drže. **Nema upozorenja o podbijenoj cijeni** — naše cijene su
noćne. Pri povezivanju se sad čuva **`createsubtoken`** (iste dozvole, ističe za
godinu) umjesto ključa; ako ga ArenaNet ne izda, čuva se ključ i to piše u
`metadata.token_kind`. Postojeće veze drže ključ dok se ponovo ne povežu. Istekli
subtoken daje svoju poruku u syncu.

**14 — legendarni planer** (`/gw2/legendary`): lista iz `/v2/legendaryarmory`,
stanje armoryja, i „Plan it" samo kad posljednji korak ima recept — API recept
ili **provjeren** Forge recept iz `gw2_forge_recipes`. `RecipeTree` sad koristi
Forge recept gdje API nema nijedan, troši valute iz walleta kao predmete iz
banke, a nasumičan Forge (Mystic Clover ~0,33) planira u pokušajima i kaže da je
prosjek.

**Forge recepti, 28. 10.** — vlasnik je odlučio uvesti gw2efficiency
`custom-recipes` (GPL-3.0; originalni repo obrisan, commit 82343e2f preživio u
forkovima). U repou je samo Forge dio, kao zaseban GPL fajl s licencom i
`NOTICE.md`: `backend/database/data/gw2efficiency-custom-recipes/`. Izbačeno je
95 unapređenja materijala (izlaz je i sastojak), ostalo je 2.237 recepata.
`ForgeDataset::load()` učitava ih jednom (migracija `2026_10_29_140000`, a na
praznoj bazi `gw2:catalogue` poslije prvog čitanja), preskače svaki recept s
predmetom kojeg igra više ne vodi, a novu verziju skupa mijenja cijelu; urednički
redovi ostaju. Stranice kažu „as of" datum skupa i navode izvor, legendarna
stranica ga kreditira.

Dva pravila u `RecipeTree` su došla s njim:

- **Forge se otvara samo za ono što se ne može kupiti** (`AccountBound` /
  `SoulbindOnAcquire`) ili za sam cilj. Bez toga bi pet Amalgamated Draconic
  Lodestonea iz Draconic Tributea postalo par hiljada Slivera kroz lanac
  Fragment → Shard → Core → Lodestone. Ono što TP prodaje ostaje stavka za
  nabavku.
- **Od više recepata za isti predmet** (Mystic Facet ima 40, po jedan za svaki
  relic) bira se onaj čije sastojke nalog najviše drži, pa onaj s najmanje
  viška, pa redoslijed skupa. Čvor kaže koliko je drugih (`other_recipes`).

Nema ih za *Wages of Stars*, *Stella Radians* i *Strife Unending* (poslije
februara 2026) — ti pišu „recipe not in yet". Ništa nije provjereno u igri.
Pravna provjera licence je dio posljednjeg, pravnog koraka.

**Zamka iz deploya 28. 10.** — javni GW2 keš je ključan na build igre, ne na
sadržaj. Frontend build je `/gw2/database/insights` napravio prije nego što je
`gw2:catalogue` pročitao `continents`, pa je prazna lista zapamćena za cijeli
build (Redis `gw2:public:v3:{build}:insights`), Next je napravio statičan 404, a
Cloudflare ga je držao sat vremena. Kad deploy donosi **nove** endpointe
kataloga: odmah `gw2:catalogue`, pa obrisati taj ključ, `revalidatePaths`, zagrijati
origin i tek onda očistiti Cloudflare. Jednom pokrenut, katalog drži podatke i
preko sljedećih buildova, pa se ovo ne ponavlja samo od sebe.

### Otvoreno

- ~~**Polje `access`**~~ **riješeno 28. 9.** — `access` imenuje kupljeni
  proizvod, ne otključani sadržaj; dokaz je 40 zarađenih HoT tačaka na nalogu
  kojem `access` HoT ne navodi. Rješenje je u `SnapshotReader::expansions()`:
  `access` je pod, regije sa `earned > 0` se dodaju.
- **Kuracija postignuća nije počela.** `advisor_eligible` je `false` na svih
  8.339 redova i `reviewed_at` je prazan, pa svaki savjet o postignuću nosi
  blokadu „nismo provjerili". To je tačno, ali obara postignuća na dno ranga —
  a na testnom nalogu su osam njih na jedan korak od kraja najkorisnija stvar
  koja postoji. Prvih stotinu redova treba pregledati.
- `characters?ids=all` je mjereno na nalogu sa **jednim** likom. Veličina i
  vrijeme na 15–20 likova nisu poznati.
- Dva broja sa mockupa su izmišljena — Weekly Completion Score 72/100 i
  „Confidence to complete: High". Ne smiju se iscrtati dok se ne definiše kako
  se računaju.

---

## Gdje su stari dokumenti

```bash
git log --diff-filter=D --name-only -- docs/     # šta je obrisano i kojim commitom
git show <commit>:docs/76-puni-pregled-08-2026.md
```

Vrijedni su kao **zapis odluka i datuma**, ne kao referenca o trenutnom stanju.
Za trenutno stanje postoji samo ovaj dokument.
