# Šta produkcija ima, a redizajn nema

Stanje 28. 12. 2026. Poređena je grana `main` (techplay.gg) s granom `redizajn` (testno okruženje).
Ovo je popis, ne plan: ništa odavde nije vraćeno dok se ne odluči.

- **Backend postoji** za skoro sve. Gdje ne postoji, piše.
- Veličina: **M** malo (par sati), **S** srednje (oko dan), **V** veliko (više dana). Gdje ništa ne piše, malo je.
- „Uklonjeno namjerno" je samo ono za šta to piše u tvom `BACKEND-TODO.md` ili u komentaru u kodu redizajna.

## 1. Najvažnije

1. **Nema stranice `/settings`** (V), a na nju vodi šest linkova. S njom je nestalo:
   ime, opis, lokacija, avatar, naslovna slika, promjena lozinke, privatnost profila i mail obavijesti.
2. **Nema izvoza podataka ni brisanja naloga** (M + M). GDPR traži oboje.
3. **Ne mogu se povezati Steam, Xbox, PlayStation, Epic, GOG ni Discord** (S), niti ponovo sinhronizovati
   ili odspojiti. Kolekcija, trofeji i sati žive od toga. Već povezani nalozi rade dalje.
4. **WoW Analyzer ne postoji** (V): ni stranica, ni meni, ni adresa.
5. **Stare teme foruma** (S arhiva, M preusmjerenje). Forum je uklonjen namjerno, ali nije odlučeno šta
   je s adresama koje su u Googleu. Sada su sve 404.
6. **Leaderboard ne postoji** (S), sa svih šest tabela. Izbačen je 24. 12. bez zapisanog razloga, a
   `BACKEND-TODO` 4.6 i dalje računa na njega.
7. **Sedam adresa iz sitemapa je 404** (M): `/forum`, `/frontiers`, `/last-disc`, `/last-disc/letter`,
   `/tools`, `/wow-analyzer`, `/roadmap`. Ni `/social` nema preusmjerenje.
8. **Novi član nema prve korake** (S): dobrodošlica, uvoz Steam biblioteke, uvoz CSV-a, spisak koraka.
9. **Oglasi iz admina se ne prikazuju** (S). Radi samo AdSense; direktni i vlastiti oglasi nemaju mjesto.
10. **Prihod i doseg** (sve M): recenzije nemaju „Buy now", na giveaway ne vodi nijedan meni, a prijava na
    newsletter postoji samo na GTA 6 stranici.

## 2. Meni, telefon i cijeli sajt

- Nema u meniju: Leaderboard, Giveaways, Frontiers, WoW Analyzer, The Last Disc, „All Tools".
- Meni Games: nema godina, popularnih tagova, ni žanrova Horror, Racing, Sports i Platformer.
- Telefon: Feed više nije u donjoj traci; „You" ima ikonu umjesto tvoje slike; traka se ne skriva u
  korpi i na naplati; nema strelice nazad s nazivom sekcije; nema opisa ispod alata.
- Header se ne skriva pri skrolanju; nema prelaza između stranica.
- Trofej se javlja samo porukom u uglu, a ne karticom preko ekrana (S). Ekran za novi rang otvara se
  samo iz zvonca.
- Obavijesti za giveaway, vijesti o igri, izlazak igre i priznanje imaju opšti izgled reda, bez svoje slike.
- Greška u jednoj sekciji sruši cijelu stranicu bez headera i footera; nema skeletona dok se učitava; 404
  nema dugme nazad ni traženu adresu.
- `SiteNavigationElement` JSON-LD i `keywords` meta (bez vrijednosti za pretragu).

## 3. Naslovna

- „Hidden Gems" i „On This Day"
- Tabovi „Trending" i „New Releases"
- Red brzih linkova (Game Database, Calendar, My Games)
- Polje za pretragu u hero dijelu
- „View all" pored vijesti, recenzija i hardvera
- Oglas odmah ispod hero dijela (sada je prvi tek poslije recenzija)

## 4. Vijesti, recenzije, hardver, vodiči

**Indeksi:** prijava na newsletter, panel „Coming out", traka „New:", opis sekcije na stranici, strane iznad
liste s ukupnim brojem, oglas u bočnoj koloni.

**Feed:** tab „For you" s vijestima za tvoje igre (S) i razlogom „because you play…".

**Članci:**
- tagovi ispod teksta
- aktivni giveaway i poziv na registraciju odmah poslije teksta
- „Recommended for you" i nadolazeći izlasci sa strane
- drugi red za dijeljenje, dijeljenje preko telefona i red „Follow us" sa svim mrežama
- kategorija u putanji nije link

**Recenzije:** „Buy now" s cijenom, video recenzija, vrijeme igranja i „Tested on", podaci o igri kad igra
nije povezana s bazom.

**Vodiči:** broj čitalaca kojima je vodič pomogao.

**Komentari:** napomena „Earn 10 XP", podsjetnik na pravila, tekst razloga uz prijavu.

**Autori:** kratki opis uz biografiju.

## 5. Igre

**Indeks i žanrovi:** uvodni tekst žanra, platforme, taga i godine je samo u meta opisu, naslov „Best X
Games" samo u naslovu kartice, a podaci o serijalu se ne vide.

**Stranica igre:**
- DLC, ekspanzije, izdanja, portovi i remakeovi (S)
- traileri koji nisu na YouTubeu (S)
- „You might also like", „In member lists", „More in the series" kao red igara
- galerija kutija i „Also known as"
- raspodjela ocjena čitalaca i broj glasova
- jezici po vrsti (glas, titlovi, sučelje); PEGI i USK (ostao samo ESRB)
- odbrojavanje po satima (ostali samo dani)
- više od 12 screenshotova, 12 tagova i 4 vijesti
- „Game details", popularnost, broj pregleda, najveći broj igrača, studiji koji su radili port
- drugi i treći oglas

**Kalendar:**
- cijeli mjesec na jednoj strani, dan po dan (S); sada se otvara jedan dan, pa ima manje linkova na igre
- redoslijed „Biggest first", panel s tvoje liste želja, panel po platformama
- hype ocjena i izdavač; „Also in {month}"; „N people are waiting"

**Studiji:**
- puni spisak igara, do 48 po vrsti (S; sada 12)
- vlastite igre odvojeno od rađenih za druge, portovi, „Worked on"
- grafikon izlazaka po godinama i raspon godina
- oznaka „Solo", linkovi na stranice država, broj igara podružnica

## 6. Liste i giveaway

**Liste:**
- sve liste jednog člana na profilu (S)
- dodavanje više igara odjednom iz biblioteke, s filterom po statusu (S)
- ocjena 1–10 uz igru, autorova ocjena i ocjena sajta
- broj igara, lajkova i komentara na karticama
- preuzimanje liste kao slike, istaknuta prva tri mjesta, „More lists by"
- gotovi počeci (Best of the year, Hidden gems…), filteri i redoslijed tvojih lista, pregled kartice

**Giveaway:** dijeljenje prije prijave, dijeljenje preko telefona, LinkedIn, broj preostalih obaveznih
zadataka, odvojen istaknuti giveaway.

**Shop:** broj pronađenih proizvoda.

## 7. Profil

- naslovna slika, kratki opis, biografija i lokacija
- prikačene igre („Showcase") i dugme za kačenje
- priznanja: primljena, davanje i povlačenje
- „Community standing": top %, XP u odnosu na prošli mjesec
- kartica povezanih platformi i Discorda
- vijesti o tvojim igrama, preporuke s postotkom i „Upcoming for you" (S svako)
- kućica s trofejima na prvoj strani; Steam trofeji se ne mogu staviti u nju
- oglas

**Kolekcija:** filter „Dropped", uvoz CSV-a, izmjena ciljeva i svi ciljevi, podjela po platformama, „+N this
month", broj igara bez cijene uz ukupnu vrijednost.

**Timeline:** završene i ocijenjene igre bez datuma ispadnu bez riječi, a bez povezanog naloga piše da
nema ničega.

## 8. Podešavanja (sve što je bilo na `/settings`)

- **Profil:** ime, kratki opis, lokacija, biografija, avatar, naslovna slika, pregled kartice
- **Veze:** Steam, Xbox i dokaz da je gamertag tvoj, PlayStation, Epic, GOG, Discord; ponovna
  sinhronizacija, odspajanje, sakrivanje, stanje i greške
- **Obavijesti:** „Email me", „Shelve what I play"
- **Privatnost:** javno ili samo prijatelji
- **Sigurnost:** promjena lozinke
- **Podaci:** izvoz i brisanje naloga

## 9. Poruke i prijatelji

- link na profil i XP osobe koja šalje zahtjev; link na profil predloženih
- ko je u grupi online
- blokiranje direktno sa spiska prijatelja (sada je u meniju unutar chata)
- gost koji otvori `/messages` završi na naslovnoj bez objašnjenja

## 10. Alati i kampanje

- **WoW Analyzer:** pretraga lika, izbor realma, tvoji likovi, ocjena spremnosti, savjeti, oprema, Mythic+,
  raidovi, PvP, kolekcije i zanimanja
- **The Last Disc:** stranica, odbrojavanje, potpisivanje pisma, brojači, anketa, pismo (S)
- **Frontiers** (njen datum je prošao 13. 9.) i **indeks alata** `/tools`
- **Backlog advisor:** više žanrova odjednom, žanr zajedno s raspoloženjem, tvoji najigraniji žanrovi, stopa
  završavanja, link na backlog, ocjena zajednice
- **GTA 6:** pretraga i filter uloga na likovima
- **Help:** „Chat with us" iz admina. Na `help.techplay.gg` linkovi u meniju ostaju na tom hostu, umjesto da
  vode na glavni sajt; to treba ispraviti prije puštanja uživo.

## 11. Guild Wars 2

- raspored world bossova i događaja na Tonight, s oznakom ubijenih danas (S)
- Wizard's Vault: stanje Astral Acclaima i nagrade koje još nisi kupio
- koje su današnje škrinje i dnevni craftovi gotovi (sada samo brojevi)
- kopiranje chat koda uz svaki predmet (ostalo na receptima i waypointima); wiki linkovi na opremi lika
- pojedinačni insighti po udaljenosti, s mapom i kodom
- indeks recepata sa stranama koje Google može pratiti (S); cijena svakog materijala; linkovi na dijelove
- dungeoni po stazama i „ikad ubijen" za world bossove
- „What changed": panel po kategorijama i godinama
- vodiči po porodicama, s datumom izmjene
- filteri po vremenu na „What next" (sada su na Tonight)

## 12. Uklonjeno namjerno

Ovo ne treba vraćati, osim ako se predomisliš:

- **Forum**: boardovi, teme, ankete, reakcije, pretraga, pravila i moderatorski alati (TODO 3)
- **Bounty**, nagrade, trgovina, okviri i teme profila (12.3)
- **Gamer DNA** i klasa igrača (12.2), **zid na profilu** (12.1), **sezone** (12.6)
- **Dnevnik igranja**: sesije, screenshotovi, heatmap, Steam prijedlozi (8)
- **Roadmap** (12.5)
- **Zasebne stranice** za poruke, prijatelje i Social Hub (13); sada su kartica
- **Stranica izlaska** `/calendar/[slug]`: vodi na igru (13.3)
- Na `/games`: „Random game", „Most wishlisted", „Recently viewed"
- „Games like this" na stranici igre, „Most read" u sekcijama, brojevi u kalendaru i kod studija, „Biggest in"

## 13. Novo u redizajnu, čega na produkciji nema

- stranica recenzija čitalaca i zasebna adresa svake recenzije
- prijava komentara i stariji komentari
- vlastita putanja za strane unutar kategorija (`/news/{kategorija}/page/2`)
- poređenje dva profila („Versus")
- redoslijed po cijeni i filter „na stanju" u shopu
- oznake posjećenih mjesta na GTA 6 mapi
