# PitchIQ

Bezplatná tipovačka Premier League pre partiu kamošov. Hráči zbierajú IQ body a stúpajú v leveloch (1–25). Súťaže:

- **tipovanie výsledkov**: tipuje sa presný výsledok: za správneho víťaza alebo remízu 3 IQ, za presné skóre ďalšie 3 IQ (spolu 6),
- **klubová súťaž**: pri každom zápase svojho klubu vyberieš 3 tipy zo šestice, ktorá sa losuje raz na kolo pre všetkých,
- **duely** (vypnuté, zapínajú sa premennou `VITE_DUELS=on`): vyzveš kamoša o 5, 10 alebo 20 IQ vo Výsledkoch alebo v Klube; kto naberie v kole v tej kategórii viac IQ, berie stávku,
- **Liga majstrov**: samostatná súťaž v tipovaní výsledkov s vlastnou tabuľkou a rovnakým bodovaním (vo vyraďovacej časti platí skóre po 90 minútach). Do levelu sa neráta.
- **Beta, stávky s tutovkami**: vidia ju len hráči na whiteliste. Na každé kolo sa vyberie 6 zápasov, hráč rozdelí najviac 50 tutoviek a za trafeného víťaza alebo remízu dostane vklad × kurz, za presné skóre dvojnásobok. IQ ani level neovplyvňuje.

Dáta Premier League sa berú z oficiálneho FPL API zadarmo, dáta Ligy majstrov z [football-data.org](https://www.football-data.org) (plán zadarmo). IQ body aj duely sa vyhodnocujú automaticky každých 10 minút.

Návrh je v `docs/superpowers/specs/`, plán implementácie v `docs/superpowers/plans/`.

## Štruktúra

| Priečinok | Čo obsahuje |
|---|---|
| `web/` | React appka (Vite, Tailwind, shadcn/ui) |
| `supabase/migrations/` | databáza, pravidlá tipovania, RLS, plánovač |
| `supabase/functions/_shared/` | katalóg tipov, bodovanie, losovanie šestice (zdieľa ich aj web) |
| `supabase/functions/sync/` | funkcia, ktorá stiahne FPL dáta a prepočíta body |

## Lokálny vývoj

Potrebuješ Node 20+ a Docker Desktop.

```bash
npm install && npm --prefix web install
```

```bash
npx supabase start
```

```bash
npx supabase functions serve sync --env-file supabase/functions/.env
```

`supabase/functions/.env` obsahuje `SYNC_SECRET=local-sync-secret` a pre Ligu majstrov `FOOTBALL_DATA_KEY=<kľúč>` (registrácia zadarmo na [football-data.org](https://www.football-data.org/client/register)). Bez kľúča sa Liga majstrov preskočí. Kurzy na zápasy Premier League potrebujú `ODDS_API_KEY=<kľúč>` (zadarmo na [the-odds-api.com](https://the-odds-api.com), 500 kreditov mesačne). Sťahujú sa raz denne za 1 kredit, bez kľúča sa nezobrazia. Prvá synchronizácia dát:

```bash
curl -X POST -H "Authorization: Bearer local-sync-secret" http://127.0.0.1:54321/functions/v1/sync
```

Do `web/.env.local` dopíš `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY`. Hodnoty vypíše `npx supabase status`. Potom spusti appku:

```bash
npm --prefix web run dev
```

Lokálny pozývací kód je `kamosi` (`supabase/seed.sql`).

### Push notifikácie

Funkcia `sync` po každej synchronizácii pošle pripomienku 24 hodín pred prvým zápasom kola (len tým, ktorí nemajú všetko natipované) a správu, keď sa odohrajú všetky zápasy kola. Hráč si ich zapne v Profile. Na iPhone fungujú len v appke pridanej na plochu (iOS 16.4+).

Kľúče vygeneruješ raz:

```bash
npx deno eval --config supabase/functions/deno.json "import w from 'npm:web-push@3.6.7'; console.log(w.generateVAPIDKeys())"
```

`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` a `VAPID_SUBJECT` (napr. `mailto:ty@example.com`) daj do Supabase secrets (lokálne do `supabase/functions/.env`). Verejný kľúč patrí aj do webu ako `VITE_VAPID_PUBLIC_KEY`. Bez kľúčov sa notifikácie nepošlú a v Profile sa tlačidlo nezobrazí.

### Testy

```bash
npx supabase test db
```

```bash
npm --prefix web test
```

```bash
npx deno test --config supabase/functions/deno.json --allow-net --allow-env --allow-read supabase/functions
```

Deno testy potrebujú premenné `SUPABASE_URL` a `SUPABASE_SERVICE_ROLE_KEY` z `npx supabase status`. **Pozor:** testy synchronizácie zmažú z lokálnej databázy zápasy, tipy aj používateľov. Po nich spusti `npx supabase db reset` a znova synchronizáciu.

Po zmene kódu Edge Function ju lokálny Supabase niekedy ďalej spúšťa v starej verzii. Pomôže reštart:

```bash
docker restart supabase_edge_runtime_pl-expert
```

### Simulácia konca kola

Natipuj zápasy a potom nechaj kolo „odohrať“ s vymyslenými výsledkami a štatistikami hráčov. Vyhodnotia sa tipy, klubové tipy aj duely, rovnako ako po skutočnom kole:

```bash
npm run sim:round
```

Simuluje sa kolo, ktoré sa práve tipuje. Iné kolo zvolíš takto: `npm run sim:round -- 12`. Výsledky sú pri každom spustení rovnaké a simulácia platí aj pre automatickú synchronizáciu, kým ju nevrátiš:

```bash
npm run sim:reset
```

Vrátenie vráti zápasy na skutočné dáta FPL a zmaže body zo všetkých zápasov, ktoré sa ešte naozaj nehrali. Keď spustíš simuláciu iného kola, predchádzajúca sa najprv sama vráti, takže body z viacerých simulácií sa nesčítajú. Tipy ostanú, duely kola sa vrátia do stavu „prijatý“. Výzvy, ktoré počas simulácie prepadli, ostanú prepadnuté. Simulácia funguje len lokálne. V produkcii sa nikdy nezapne, lebo nikto nenastaví `sim_round` v `app_config`.

## Nasadenie (všetko zadarmo)

### 1. Supabase

1. Na [supabase.com](https://supabase.com) si vytvor projekt (plán Free).
2. Prepoj ho a nahraj databázu:

   ```bash
   npx supabase link --project-ref <ref-projektu>
   ```

   ```bash
   npx supabase db push --remote
   ```

3. V SQL editore nastav pozývací kód a dve tajné hodnoty pre plánovač:

   ```sql
   insert into app_config (key, value) values ('invite_code', '<tvoj-kod>');
   select vault.create_secret('https://<ref-projektu>.supabase.co', 'project_url');
   select vault.create_secret('<dlhy-nahodny-retazec>', 'sync_secret');
   ```

4. Nastav ten istý tajný reťazec pre funkciu a nasaď ju:

   ```bash
   npx supabase secrets set SYNC_SECRET=<dlhy-nahodny-retazec>
   ```

   ```bash
   npx supabase secrets set FOOTBALL_DATA_KEY=<kluc-z-football-data.org>
   ```

   ```bash
   npx supabase secrets set ODDS_API_KEY=<kluc-z-the-odds-api.com>
   ```

   ```bash
   npx supabase functions deploy sync --no-verify-jwt
   ```

5. Over, že plánovač beží:

   ```sql
   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
   ```

### Beta: kto ju vidí

Hráča pridáš v SQL editore:

```sql
insert into beta_users select id from profiles where nickname = '<prezývka>' on conflict do nothing;
```

Odoberieš ho takto (jeho stávky ostanú uložené):

```sql
delete from beta_users where user_id = (select id from profiles where nickname = '<prezývka>');
```

Beta potrebuje `ODDS_API_KEY`, bez kurzov sa staviť nedá. Pred novou sezónou vymaž zápasy aj stávky bety (`truncate beta_picks cascade`), lebo FPL používa čísla zápasov znova.

### 2. Prihlásenie cez Google

1. V [Google Cloud Console](https://console.cloud.google.com/apis/credentials) vytvor OAuth Client ID typu Web application.
2. Ako Authorized redirect URI zadaj `https://<ref-projektu>.supabase.co/auth/v1/callback`.
3. V Supabase otvor Authentication → Providers → Google, zapni ho a vlož Client ID a Secret.
4. V Authentication → URL Configuration nastav Site URL na adresu appky (krok 3).

### 3. Webová appka (Cloudflare Pages)

1. Nahraj repozitár na GitHub a v Cloudflare Pages vytvor projekt z tohto repozitára.
2. Build command: `npm --prefix web install && npm --prefix web run build`. Output directory: `web/dist`.
3. Environment variables: `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY` (Supabase → Project Settings → API).
4. Aby fungovali priame odkazy ako `/klub`, pridaj súbor `web/public/_redirects` s riadkom `/* /index.html 200` (je už v repozitári).

Odkaz na appku a pozývací kód potom pošli kamošom.

### Údržba

- Klub sa hráčovi dá zmeniť len ručne v SQL editore:

  ```sql
  set local app.admin = 'on';
  update profiles set club_team_id = <id> where nickname = '<prezyvka>';
  ```

- Nevhodnú fotku v avatare zmažeš v SQL editore, hráčovi ostane písmeno:

  ```sql
  delete from avatars where user_id = (select id from profiles where nickname = '<prezyvka>');
  ```

- Bezplatný Supabase projekt sa uspí po týždni bez návštevy. Prebudíš ho v dashboarde jedným klikom.
- Konečné poradie sezóny (trofeje vo Vitríne) zapíše plánovač sám do tabuľky `season_results`, každý deň o 4:05 UTC skontroluje, či sa odohral posledný zápas. Skôr než sezónu vymažeš, over, že tam je:

  ```sql
  select season, competition, count(*) from season_results group by 1, 2;
  ```

- Aj medzi sezónami Premier League treba staré dáta vyčistiť, lebo FPL používa tie isté čísla zápasov znova a staré tipy by sa priradili k novým zápasom. Urob to hneď, ako FPL zverejní nový rozpis a synchronizácia ho stiahne, ešte predtým, než hráči začnú tipovať. Zápasy netreba mazať, prepíšu sa. Trofeje ostanú; levely, štatistiky, odznaky a duely začnú od nuly:

  ```sql
  delete from duels;
  delete from club_lineups;
  delete from club_tips;
  delete from club_tip_offers;
  delete from match_tips;
  delete from player_match_stats;
  delete from notifications_sent;
  ```

- Pred novou sezónou Ligy majstrov treba starú vyčistiť v SQL editore, v tomto poradí:

  ```sql
  delete from cl_match_tips;
  delete from cl_fixtures;
  delete from cl_teams;
  ```
