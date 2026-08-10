# Le Projectionniste v0.6.0 — Catalog mobil actualizat zilnic

[English documentation](README.md)

**Le Projectionniste** publică automat în Discord cele mai importante premiere cinematografice internaționale, serialele complet noi, noile sezoane, episoadele săptămânale și documentarele disponibile prin abonament în România în următoarele șapte zile. Folosește TMDb pentru selecție, postere, sinopsis și trailere, JustWatch prin TMDb pentru platformele regionale, iar OMDb pentru scorurile IMDb, Rotten Tomatoes și Metacritic.

Versiunea 0.6.0 separă publicarea editorială săptămânală de pe Discord de catalogul aplicației mobile. Discord păstrează selecția săptămânală, iar catalogul mobil caută zilnic filme, seriale, sezoane, episoade și documentare noi fără să trimită încă un mesaj pe server. Titlurile lungi sunt păstrate implicit 90 de zile, iar episoadele 28 de zile. Nu expune ID-urile mesajelor Discord, webhook-ul sau cheile API.

## Ce face

- publică maximum 10 premiere internaționale în fiecare joi la 18:00;
- urmărește lansările cinematografice din 12 piețe internaționale și unește duplicatele;
- favorizează lansarea teatrală largă înaintea celei limitate;
- exclude automat filmele fără pagină IMDb, poster sau sinopsis și scurtmetrajele cunoscute;
- clasează candidații după răspândirea lansării, popularitate, trailer și scorurile deja disponibile;
- trimite câte un card Discord pentru fiecare film;
- afișează posterul, sinopsisul, data lansării, durata, genurile și trailerul;
- afișează IMDb, Rotten Tomatoes și Metacritic atunci când există;
- publică separat maximum 5 seriale complet noi, aflate la primul sezon;
- publică separat maximum 5 premiere de sezon pentru seriale existente, începând cu sezonul 2;
- publică separat maximum 10 episoade viitoare ale serialelor cu o cadență de aproximativ șapte zile;
- exclude episodul 1 din această secțiune pentru a nu dubla serialele și sezoanele noi;
- păstrează numai serialele cu o platformă de abonament confirmată în regiunea configurată;
- afișează platformele disponibile în România și atribuie informația către JustWatch;
- marchează scorurile din cardurile sezoanelor ca scoruri generale ale serialului, nu ale sezonului;
- publică separat maximum 5 filme documentare, docuserii noi și sezoane noi de docuserii;
- elimină documentarele din secțiunile generale pentru a nu le publica de două ori;
- scrie „Încă neevaluat” în loc să inventeze un scor;
- verifică zilnic, timp de 14 zile, dacă au apărut ratinguri sau platforme noi;
- editează mesajele existente când scorurile se schimbă;
- păstrează o evidență locală pentru a nu publica de două ori același film, serial, sezon, episod sau documentar;
- poate publica în engleză, română sau în modul bilingv engleză–română;
- oferă comenzi controlate de republicare după schimbarea limbii de prezentare.
- oferă aplicației mobile lista reală deja publicată printr-un API versionat;
- actualizează zilnic un catalog mobil separat, fără publicare pe Discord;
- păstrează implicit filmele, serialele, sezoanele și documentarele 90 de zile, iar episoadele 28 de zile;
- transmite numai date editoriale publice, fără secrete Discord, TMDb sau OMDb.

## O precizare despre Rotten Tomatoes

OMDb oferă de regulă Tomatometer-ul Rotten Tomatoes disponibil pentru film. Audience Score nu este garantat de sursa folosită și nu este afișat dacă nu poate fi obținut în mod sigur.

## 1. Pregătirea canalului Discord

În categoria **LE FOYER**, creează un canal text numit:

`#nouveautes-cinema`

Apoi:

1. Click dreapta pe canal → **Edit Channel**.
2. Intră la **Integrations → Webhooks**.
3. Apasă **New Webhook**.
4. Numește-l `Le Projectionniste`.
5. Încarcă logoul Le Cinephiles.
6. Apasă **Copy Webhook URL**.

Webhook-ul este un secret. Nu îl publica și nu îl trimite altor persoane.

## 2. Cheile API

Ai nevoie de:

- un API Key de la [TMDb](https://developer.themoviedb.org/reference/getting-started);
- un API Key de la [OMDb](https://www.omdbapi.com/apikey.aspx).

Cheile nu se introduc în cod și nu se trimit în conversații. Ele sunt păstrate numai în fișierul local `.env`.

## 3. Instalarea pe Windows

1. Instalează [Node.js](https://nodejs.org/) versiunea 20 sau mai nouă.
2. Dezarhivează proiectul într-un folder permanent.
3. Redenumește `.env.example` în `.env`.
4. Deschide `.env` cu Notepad.
5. Completează:

```env
DISCORD_WEBHOOK_URL=webhook-ul_copiat_din_discord
TMDB_API_KEY=cheia_ta_tmdb
OMDB_API_KEY=cheia_ta_omdb
OUTPUT_LANGUAGE=bilingual
TMDB_LANGUAGE=en-US
TMDB_FALLBACK_LANGUAGE=ro-RO
```

`OUTPUT_LANGUAGE` acceptă valorile `en`, `ro` și `bilingual`. Pentru carduri bilingve, păstrează engleza drept limbă principală TMDb și româna drept limbă secundară, ca în exemplul de mai sus.

6. Deschide Terminal sau PowerShell în folderul proiectului.
7. Rulează:

```powershell
npm.cmd install
npm.cmd test
npm.cmd run preview
```

Pe unele calculatoare, PowerShell blochează scriptul `npm.ps1`. Folosirea comenzii `npm.cmd` evită modificarea politicii de securitate Windows.

Comanda `preview` afișează filmele în terminal fără să trimită nimic pe Discord.
Poți folosi și fișierul `preview-now.cmd` prin dublu click.

Pentru a previzualiza numai serialele, folosește:

```powershell
npm.cmd run preview-tv
```

Poți folosi și fișierul `preview-tv-now.cmd` prin dublu click.

Pentru a previzualiza numai documentarele, folosește:

```powershell
npm.cmd run preview-docs
```

Poți folosi și fișierul `preview-docs-now.cmd` prin dublu click.

## 4. Prima publicare

După ce previzualizarea arată bine, rulează:

```powershell
npm.cmd run post-now
```

Poți folosi și fișierul `post-now.cmd` prin dublu click.

Pentru a publica numai serialele, sezoanele și episoadele noi, fără a publica filme, rulează:

```powershell
npm.cmd run post-tv
```

Poți folosi și fișierul `post-tv-now.cmd` prin dublu click.

Pentru a publica numai documentarele, rulează:

```powershell
npm.cmd run post-docs
```

Poți folosi și fișierul `post-docs-now.cmd` prin dublu click.

## 5. Pornirea automată

Rulează:

```powershell
npm.cmd start
```

Sau pornește `start-bot.cmd` prin dublu click. Fereastra trebuie să rămână deschisă. Pentru funcționare permanentă, proiectul trebuie rulat pe un calculator sau pe un serviciu de găzduire care rămâne activ și păstrează folderul `data`.

## Programul implicit

```env
TIMEZONE=Europe/Bucharest
PUBLISH_CRON=0 18 * * 4
REFRESH_CRON=30 18 * * *
MOBILE_CATALOG_CRON=0 9 * * *
```

- publicare: joi, 18:00;
- actualizare catalog mobil: zilnic, 09:00;
- actualizare scoruri și platforme: zilnic, 18:30.

## Comenzi

| Comandă | Efect |
|---|---|
| `npm.cmd run preview` | Arată selecția fără publicare |
| `npm.cmd run preview-tv` | Arată serialele, sezoanele și episoadele noi fără publicare |
| `npm.cmd run preview-docs` | Arată numai documentarele fără publicare |
| `npm.cmd run post-now` | Publică imediat filmele, serialele, sezoanele, episoadele și documentarele noi |
| `npm.cmd run post-tv` | Publică numai serialele, sezoanele și episoadele noi |
| `npm.cmd run post-docs` | Publică numai documentarele noi |
| `npm.cmd run repost-now` | Republică forțat întreaga selecție curentă |
| `npm.cmd run repost-tv` | Republică forțat serialele și sezoanele curente |
| `npm.cmd run repost-docs` | Republică forțat documentarele curente |
| `npm.cmd run refresh` | Verifică și actualizează ratingurile și platformele |
| `npm.cmd run backfill-feed` | Adaugă selecția actuală de filme în aplicație fără publicare pe Discord |
| `npm.cmd run refresh-mobile-feed` | Actualizează întregul catalog mobil fără publicare pe Discord |
| `npm.cmd start` | Pornește programarea automată |
| `npm.cmd test` | Rulează testele locale |

Comenzile `repost-*` ignoră intenționat protecția împotriva duplicatelor și nu șterg mesajele Discord mai vechi. Șterge manual publicațiile înlocuite numai după ce verifici noile carduri. Istoricul persistent va indica apoi noile mesaje.

Comanda `backfill-feed` este destinată recuperării fluxului mobil atunci când istoricul publicărilor s-a pierdut sau este mai vechi decât API-ul public. Salvează selecția actuală de filme în `STATE_FILE` fără să trimită ori să editeze mesaje Discord. Poate fi rulată din nou în siguranță: filmele deja existente sunt omise.

Comanda `refresh-mobile-feed` execută imediat selecția completă pentru aplicația mobilă. Actualizează catalogul persistent și aplică perioadele de retenție, dar nu trimite, nu editează și nu șterge mesaje Discord. Ruleaz-o o singură dată după prima instalare a versiunii 0.6.0; apoi programarea zilnică preia actualizările.

## Cum interpretăm „lansări internaționale”

Versiunea 0.6.0 urmărește lansările cinematografice din Statele Unite, Regatul Unit, Franța, Germania, Italia, Spania, România, Canada, Australia, Japonia, Coreea de Sud și India. Un film prezent în mai multe piețe în aceeași săptămână primește prioritate, fără ca limba engleză să fie favorizată automat.

Botul caută mai mulți candidați decât publică și păstrează numai lungmetrajele care au suficiente informații verificabile. Poate publica mai puțin de 10 titluri dacă săptămâna nu conține suficiente premiere relevante.

Setările pot fi ajustate în `.env`:

```env
CANDIDATE_POOL=30
MIN_RUNTIME=60
REQUIRE_IMDB_ID=true
RELEASE_MARKETS=US,GB,FR,DE,IT,ES,RO,CA,AU,JP,KR,IN
```

`RELEASE_MARKETS` folosește coduri de țară din două litere. `REQUIRE_IMDB_ID=true` păstrează doar filmele care pot avea link IMDb și ratinguri OMDb.

## Cum sunt selectate serialele

Versiunea 0.6.0 păstrează trei selecții TV distincte: seriale complet noi, sezoane 2+ care încep în următoarele șapte zile și episoade 2+ ale serialelor cu o cadență de aproximativ șapte zile. Episodul 1 nu este inclus în ultima secțiune, pentru a nu dubla premiera serialului sau a sezonului.

Ambele selecții cer poster, sinopsis și cel puțin o platformă disponibilă prin abonament în regiunea aleasă. Pentru un sezon nou, IMDb, Rotten Tomatoes și Metacritic sunt prezentate explicit ca scoruri ale serialului în ansamblu, deoarece OMDb nu garantează scoruri separate pentru fiecare sezon.

```env
ENABLE_TV=true
MAX_SERIES=5
TV_LOOKAHEAD_DAYS=7
TV_CANDIDATE_POOL=20
ENABLE_RETURNING_SEASONS=true
MAX_RETURNING_SEASONS=5
RETURNING_TV_CANDIDATE_POOL=40
ENABLE_EPISODES=true
MAX_EPISODES=10
EPISODE_LOOKAHEAD_DAYS=7
EPISODE_CANDIDATE_POOL=40
REQUIRE_WEEKLY_CADENCE=true
WATCH_REGION=RO
REQUIRE_STREAMING_PROVIDER=true
```

`WATCH_REGION=RO` înseamnă România. Disponibilitatea serviciilor de streaming diferă între țări, iar botul nu presupune că un serial disponibil în Statele Unite este disponibil și în România. Dacă într-o săptămână nu există suficiente seriale cu disponibilitate verificabilă, botul publică mai puține titluri sau nu publică una dintre secțiunile TV. Poți seta `ENABLE_EPISODES=false` pentru a opri episoadele săptămânale sau `ENABLE_RETURNING_SEASONS=false` pentru a opri premierele de sezon.

## Cum sunt selectate documentarele

Versiunea 0.6.0 combină într-o secțiune separată filmele documentare noi, docuseriile complet noi și sezoanele 2+ ale docuseriilor existente. Titlul trebuie să aibă genul oficial Documentary în TMDb, poster, sinopsis și cel puțin o platformă de abonament listată pentru România. Filmele documentare cunoscute cu o durată sub 40 de minute sunt omise implicit.

Documentarele selectate nu mai apar în secțiunile generale de filme sau seriale. Pentru docuserii și sezoanele lor, scorurile IMDb, Rotten Tomatoes și Metacritic sunt marcate ca scoruri ale seriei în ansamblu.

```env
ENABLE_DOCUMENTARIES=true
MAX_DOCUMENTARIES=5
DOCUMENTARY_LOOKAHEAD_DAYS=7
DOCUMENTARY_CANDIDATE_POOL=20
DOCUMENTARY_MIN_RUNTIME=40
REQUIRE_DOCUMENTARY_IMDB_ID=false
INCLUDE_RETURNING_DOCUMENTARY_SEASONS=true
```

`REQUIRE_DOCUMENTARY_IMDB_ID=false` permite includerea unor documentare foarte noi care nu au încă o pagină IMDb, fără a inventa scoruri. Setează `INCLUDE_RETURNING_DOCUMENTARY_SEASONS=false` dacă vrei numai filme documentare și docuserii complet noi.

## Fișiere importante

- `.env` — secretele locale; nu se distribuie;
- `data/state.json` — filmele, serialele, sezoanele și documentarele deja publicate și mesajele care pot fi actualizate;
- `src/index.js` — programarea automată;
- `src/jobs.js` — publicarea și actualizarea ratingurilor.
- `src/api.js` — fluxul public read-only folosit de aplicația mobilă.

## API pentru aplicația mobilă

Procesul pornit cu `npm.cmd start` deservește și următoarele adrese:

| Adresă | Rol |
|---|---|
| `GET /health` | verifică dacă serviciul Railway este activ |
| `GET /api/v1/releases` | returnează selecția deja publicată |

Fluxul este generat din `STATE_FILE`; nu caută o selecție nouă și nu publică nimic pe Discord. Setările implicite sunt:

```env
API_ENABLED=true
API_CORS_ORIGIN=*
API_MAX_ITEMS=100
```

Railway furnizează automat variabila `PORT`, iar serverul ascultă pe `0.0.0.0`. Aplicația mobilă primește numai domeniul HTTPS public, niciodată cheile sau webhook-ul.

## Probleme frecvente

### „Lipsesc valorile...”

Fișierul `.env` nu există sau una dintre cele trei valori nu a fost completată.

### Nu apare Rotten Tomatoes

Filmul poate să nu aibă încă un Tomatometer sau OMDb poate să nu îl fi indexat. Botul va reverifica automat.

### Preview-ul afișează mai puțin de 10 filme

Este comportamentul intenționat al filtrului editorial. Filmele fără pagină IMDb, poster, sinopsis sau cu durată cunoscută sub pragul configurat sunt omise.

### Webhook 401 sau 404

Webhook-ul a fost copiat greșit sau a fost șters. Creează unul nou și înlocuiește `DISCORD_WEBHOOK_URL`.

### Botul nu publică la ora stabilită

Procesul `npm start` trebuie să fie activ. Verifică și `TIMEZONE=Europe/Bucharest`.

## Securitate

- nu încărca `.env` pe internet;
- nu publica webhook-ul;
- dacă un secret a fost expus, regenerează-l imediat;
- botul nu are acces la alte canale și nu are nevoie de permisiunea Administrator.

## Surse și atribuire

Metadatele și imaginile pentru filme și seriale provin din TMDb, ratingurile sunt solicitate prin OMDb, iar disponibilitatea regională a platformelor este furnizată de JustWatch prin TMDb.

This product uses the TMDB API but is not endorsed or certified by TMDB.

Streaming availability data is provided by JustWatch.
