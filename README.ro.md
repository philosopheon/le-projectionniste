# Le Projectionniste v0.2

[English documentation](README.md)

**Le Projectionniste** publică automat în Discord cele mai importante premiere cinematografice internaționale ale următoarelor șapte zile. Folosește TMDb pentru selecție, postere, sinopsis și trailere, iar OMDb pentru scorurile IMDb și Rotten Tomatoes.

## Ce face

- publică maximum 10 premiere internaționale în fiecare joi la 18:00;
- urmărește lansările cinematografice din 12 piețe internaționale și unește duplicatele;
- favorizează lansarea teatrală largă înaintea celei limitate;
- exclude automat filmele fără pagină IMDb, poster sau sinopsis și scurtmetrajele cunoscute;
- clasează candidații după răspândirea lansării, popularitate, trailer și scorurile deja disponibile;
- trimite câte un card Discord pentru fiecare film;
- afișează posterul, sinopsisul, data lansării, durata, genurile și trailerul;
- afișează IMDb și Rotten Tomatoes atunci când există;
- scrie „Încă neevaluat” în loc să inventeze un scor;
- verifică zilnic, timp de 14 zile, dacă au apărut ratinguri noi;
- editează mesajele existente când scorurile se schimbă;
- păstrează o evidență locală pentru a nu publica același film de două ori.

## O precizare despre Rotten Tomatoes

OMDb oferă de regulă Tomatometer-ul Rotten Tomatoes disponibil pentru film. Audience Score nu este garantat de sursa folosită și nu este afișat dacă nu poate fi obținut în mod sigur.

## 1. Pregătirea canalului Discord

În categoria **LA PROGRAMMATION**, creează un canal text numit:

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
```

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

## 4. Prima publicare

După ce previzualizarea arată bine, rulează:

```powershell
npm.cmd run post-now
```

Poți folosi și fișierul `post-now.cmd` prin dublu click.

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
```

- publicare: joi, 18:00;
- actualizare scoruri: zilnic, 18:30.

## Comenzi

| Comandă | Efect |
|---|---|
| `npm.cmd run preview` | Arată selecția fără publicare |
| `npm.cmd run post-now` | Publică imediat filmele noi |
| `npm.cmd run refresh` | Verifică și actualizează ratingurile |
| `npm.cmd start` | Pornește programarea automată |
| `npm.cmd test` | Rulează testele locale |

## Cum interpretăm „lansări internaționale”

Versiunea 0.2 urmărește lansările cinematografice din Statele Unite, Regatul Unit, Franța, Germania, Italia, Spania, România, Canada, Australia, Japonia, Coreea de Sud și India. Un film prezent în mai multe piețe în aceeași săptămână primește prioritate, fără ca limba engleză să fie favorizată automat.

Botul caută mai mulți candidați decât publică și păstrează numai lungmetrajele care au suficiente informații verificabile. Poate publica mai puțin de 10 titluri dacă săptămâna nu conține suficiente premiere relevante.

Setările pot fi ajustate în `.env`:

```env
CANDIDATE_POOL=30
MIN_RUNTIME=60
REQUIRE_IMDB_ID=true
RELEASE_MARKETS=US,GB,FR,DE,IT,ES,RO,CA,AU,JP,KR,IN
```

`RELEASE_MARKETS` folosește coduri de țară din două litere. `REQUIRE_IMDB_ID=true` păstrează doar filmele care pot avea link IMDb și ratinguri OMDb.

## Fișiere importante

- `.env` — secretele locale; nu se distribuie;
- `data/state.json` — filmele deja publicate și mesajele care pot fi actualizate;
- `src/index.js` — programarea automată;
- `src/jobs.js` — publicarea și actualizarea ratingurilor.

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

Metadatele și imaginile cinematografice provin din TMDb, iar ratingurile sunt solicitate prin OMDb.

This product uses the TMDB API but is not endorsed or certified by TMDB.
