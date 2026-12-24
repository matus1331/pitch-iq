# Avatary hráčov (dizajn)

Návrh z rozhovoru 22. 12. 2026. Čo rozhodol zadávateľ, je označené **[zadanie]**. Ostatné sú moje rozhodnutia,
ktoré sa dajú zmeniť pri schvaľovaní. Náhľad: [nahlad.html](2026-12-22-avatary/nahlad.html).

## Zámer
PL a LM sú súťaže jednotlivcov, ale v tabuľke je len meno. V Môj klub reprezentuje hráča logo klubu; v PL a LM ho má
reprezentovať vlastný avatar **[zadanie]**.

## Čo hráč dostane
- **[zadanie]** Bez výberu má v kruhu prvé písmeno svojej prezývky (matty → M), vo farbách svojho klubu.
  Hráč bez klubu má neutrálne farby.
- **[zadanie]** Na výber je 10 karikatúr hráčov PL. Sú prvou voľbou, vlastná fotka je až za nimi.
  Haaland, Bruno Fernandes, Rice, Saka, Palmer, Van Dijk, Isak, Gyökeres, Donnarumma, Doku.
- **[zadanie]** Vlastná fotka ľubovoľnej veľkosti. Appka ju sama vycentruje a oreže do kruhu; hráč môže výrez posunúť a priblížiť.
- **[zadanie]** Kedykoľvek sa dá vrátiť k písmenu.
- **[zadanie]** Štýl karikatúr: prehnané črty (vypúlené oči, veľký nos, uši a zuby), natočená hlava, maľované tieňovanie.
- Tú istú karikatúru môže mať viac hráčov.

## Kde sa avatar ukáže
- **Tabuľky PL a LM:** 28 px pred menom. Šípka pohybu sa presunie pod poradie a stĺpce štatistík sa zúžia z 32 na 26 px,
  inak by na mobile neostalo miesto na meno. Môj klub ostáva s logom.
- **Profil [zadanie]:** avatar 80 px je hlavný, klub je malé logo v jeho rohu a názov pod menom.
- **Duely:** zoznam hráčov. Pri tipoch pod zápasmi avatar nie je.

## Výber avatara
Ťuknutie na avatar vo vlastnom profile (so značkou ceruzky) otvorí okno „Vyber si avatar“:
- mriežka 4 × 3: písmeno, 10 karikatúr, „Vlastná fotka“; aktuálny výber je označený,
- ťuknutie na písmeno alebo karikatúru ju hneď uloží a zavrie okno,
- „Vlastná fotka“ otvorí galériu a potom orezanie: posúvanie prstom, posuvník priblíženia, tlačidlá „Uložiť fotku“ a „Späť“.
  Posúvanie funguje aj šípkami na klávesnici.
- Súbor, ktorý sa nedá otvoriť ako obrázok: „Tento súbor sa nedá otvoriť. Vyber fotku JPG alebo PNG.“ Doterajší avatar ostane.

Do okna s novinkami pribudne v časti Profil riadok „Avatar“: „Vyber si karikatúru alebo vlastnú fotku.“

## Postup
1. **Databáza – môj návrh.** Prehliadač fotku zmenší na 192 × 192 px JPEG (odhadom 10 kB); prekreslením zmizne aj poloha
   uložená vo fotke. Vidia ju len členovia. Strop: desiatky hráčov, lebo sa fotky načítavajú všetky naraz.
2. Verejné úložisko Supabase – viac hráčov, ale fotku otvorí každý s odkazom.
3. Súkromné úložisko Supabase – chránené, ale odkazy vypršia a treba ich obnovovať. Na partiu zbytočne zložité.

### Databáza (migrácia `0020`)
`avatars (user_id uuid pk → profiles on delete cascade, value text not null)`. Bez riadku = písmeno.
`value` je buď názov karikatúry (`^[a-z]+$`, najviac 20 znakov), alebo `data:image/jpeg;base64,…` do 60 000 znakov; stráži to check.
RLS: čítajú členovia (`is_member()`), zapisuje, mení a maže každý len svoj riadok. Samostatná tabuľka, lebo `profiles` sa
z webu priamo nemení a drží prezývku a klub.

### Web
- Karikatúry sú vo `web/public/avatars/` ako obrázky 240 × 240 px, vyrobené z priložených SVG predlôh (tie majú spolu asi 270 kB
  a veľa tieňov, v tabuľke by sa kreslili zbytočne pomaly). Neznámy názov sa zobrazí ako písmeno.
- Jeden komponent `Avatar` pre všetky miesta, jeden dotaz na avatary. Keď dotaz zlyhá, tabuľka ukáže písmená a funguje ďalej.
- Orezanie bez novej knižnice (canvas a pointer events). CSP netreba meniť, `data:` obrázky už povoľuje.

## Mimo rozsahu
Schvaľovanie fotiek správcom, animované avatary, viac karikatúr, odomykanie avatarov za level.

## Zlyhanie by bolo
- Meno v tabuľke sa na mobile 375 px nedá prečítať.
- Hráč zmení avatar niekomu inému alebo fotku uvidí nečlen.
- Avatar sa nedá vrátiť na písmeno.

## Overenie
- pgTAP: cudzí riadok sa nedá zapísať, nečlen nečíta, zlá alebo priveľká hodnota neprejde.
- vitest: výpočet výrezu (fotka na šírku, na výšku, menšia ako 192 px; výrez nikdy nevyjde mimo fotky).
- Prehliadač 375 px: tabuľka PL a LM, výber, fotka na výšku z mobilu, návrat na písmeno.

## Poznámka
Karikatúry sú kreslené bez log klubov a sponzorov. Zobrazujú skutočných ľudí, čo je v poriadku pre súkromnú partiu; pred
verejným alebo plateným spustením si treba overiť práva na podobizeň.
