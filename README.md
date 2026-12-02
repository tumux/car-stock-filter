# Car Stock Filter – sandėlio automobilių įrangos filtras

[![Tests](https://github.com/tumux/car-stock-filter/actions/workflows/test.yml/badge.svg)](https://github.com/tumux/car-stock-filter/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4)

> **English:** a Chrome extension that filters car makers' **Lithuanian** stock by equipment
> (AND/ANY), shows which cars can be bought now vs. are still in production, tracks price changes
> between refreshes, compares cars side by side and exports CSV. Supported stock sites grow over time:
> Volkswagen, Audi, Škoda, BMW and Toyota (Tokvila dealer) today. Everything runs locally in your browser.
> See [Contributing](CONTRIBUTING.md) to help or to add a site.

Chrome plėtinys, kuris gamintojų sandėlio svetainėse rastus automobilius leidžia filtruoti pagal
**įrangą** (autonominis šildymas, sėdynių paketai, stoglangis ir t. t.) ir **prieinamumą** (galima
įsigyti dabar ar dar gamyboje), su IR / ARBA režimu ir skaičiais, kurie atsinaujina po kiekvieno paspaudimo.
Visi sandėliai rodomi vienoje vienodoje sąsajoje, o palaikomų sandėlių sąrašas nuolat plečiamas.

## Palaikomi sandėliai

| Gamintojas | Svetainė | Būsena |
|---|---|---|
| Volkswagen | https://stock.volkswagenbaltic.eu/lt (visi Lietuvos salonai) | ✅ palaikoma |
| Audi | https://stock.audi.lt/lt (nauji Audi salonuose) | ✅ palaikoma |
| BMW | https://www.bmw.lt/lt/topics/offers-and-services/bmw-online-store.html (duomenys iš įterptos parduotuvės bmwstore-lt.quadratura.se) | ✅ palaikoma |
| Škoda | https://sandelis.skoda.lt/lt/search (visi Lietuvos salonai) | ✅ palaikoma |
| Toyota | https://www.tokvila.lt/produktai/nauji-automobiliai/ (vieno pardavėjo – Tokvila – automobiliai salone) | ✅ palaikoma |

Ko galima tikėtis iš kiekvieno sandėlio, priklauso nuo to, ką skelbia pati svetainė: pvz., BMW nerodo
prieinamumo, VW ir Audi nerodo standartinės įrangos, o Škoda rodo ir standartinę įrangą, ir rezervacijas (žr. [Pastabos](#pastabos)).
Norite kito sandėlio? [Pasiūlykite](https://github.com/tumux/car-stock-filter/issues/new?template=feature_request.yml).

## Įdiegimas

1. Chrome adreso juostoje atidarykite `chrome://extensions`.
2. Viršuje dešinėje įjunkite **Developer mode** (Kūrėjo režimas).
3. Spauskite **Load unpacked** ir pasirinkite šį katalogą (`car-stock-filter`).
4. (Pasirinktinai) prisekite plėtinio piktogramą įrankių juostoje.

Atnaujinant: pakeiskite katalogo failus ir `chrome://extensions` lange prie plėtinio spauskite ⟳.

## Naudojimas

- Atidarykite vieną iš svetainių – apačioje dešinėje atsiras mygtukas
  **„🔍 Detalus įrangos filtras“**. Arba spauskite plėtinio piktogramą.
- Filtro viršuje galima persijungti tarp palaikomų sandėlių.
- Pirmą kartą filtras nuskaito visus automobilius ir išsaugo kopiją
  (VW ~2–3 min., Audi ~4–5 min. – Audi svetainė blokuoja per greitas užklausas,
  todėl skaitoma lėčiau; Toyota ~1–2 min.; Škoda ir BMW – kelios sekundės, nes duomenys gaunami iš jų JSON API).
  Vėliau atsidaro iš karto.
- **⟳ Atnaujinti duomenis** – iš naujo nuskaito sandėlį. Jei nepavyksta, išsaugoti duomenys lieka
  nepakeisti (mygtukas „Grįžti prie išsaugotų duomenų“).
- Automobiliai, kurių įrangos nepavyko nuskaityti net pakartojus, pažymimi **⚠ Įranga nenuskaityta**
  ir į įrangos paiešką neįtraukiami.
- **Pokyčiai nuo ankstesnio atnaujinimo**: 🆕 nauji automobiliai, ⬇/⬆ kainos pokyčiai (su buvusia kaina),
  filtras „Pokyčiai“, sąrašas „Dingo iš sandėlio“ ir rikiavimas „Naujausi sandėlyje“.
- Filtrai saugomi adreso **#** dalyje – išlieka perkrovus puslapį ar atnaujinus duomenis, juos galima
  išsisaugoti žymėse.
- **Prieinamumas**: kiekviena kortelė pažymėta „✓ Galima įsigyti dabar“, „🚚 Pakeliui į saloną“ arba
  „🏭 Gamyboje“, virš sąrašo – kiek kurių yra, o filtras „Prieinamumas“ yra viršuje. Prie kiekvienos opcijos
  rodoma, kiek automobilių ją turi, ir **✓N** – kiek iš jų galima įsigyti dabar.
- **Kaip skaičiuojama**: IR režimu skaičius prie opcijos – kiek iš dabar rodomų automobilių ją turi;
  ARBA režimu – kiek automobilių pagal pagrindinius filtrus ją turi.
- **VW komplektacija ir variklio tūris**: filtrai „Komplektacija“ (Life, R-line, Style, Elegance…) ir
  „Variklio tūris“ (1.0 l, 1.5 l, 2.0 l…; elektromobiliai – atskira reikšmė) rodomi atskleisti.
- **Toyota (Tokvila)**: tai vieno Toyota pardavėjo sandėlis, ne visi Lietuvos Toyota automobiliai. Rodoma visa
  automobilio įranga (svetainė neskiria standartinės nuo papildomos), paketai („Toyota Safety Sense“ ir kt.) –
  su sudėtimi (užveskite pelę ant paketo). Modelis, komplektacija ir variklio tūris išskiriami iš pavadinimo.
  Prieinamumo svetainė nerodo.
- **Audi modelio šeima**: Audi svetainė kiekvieną kėbulo/variklio variantą rodo kaip atskirą modelį
  (pvz. „Q5“ – tai Q5 SUV, Q5 SUV e-hybrid, Q5 Sportback ir Q5 Sportback e-hybrid). Filtras
  „Modelio šeima“ juos sujungia.
- **Škoda rezervacijos**: sandėlyje esantys, bet rezervuoti automobiliai rodomi atskira būsena
  „🔒 Rezervuota (sandėlyje)“ ir į „✓ galima įsigyti dabar“ neįskaičiuojami. Dar neatvykę Škodos automobiliai –
  „⏳ Atvyksta į sandėlį“ (svetainė neskiria gamybos nuo kelionės).
- Jei Audi, Škoda ar BMW grąžina mažiau automobilių, nei pati skelbia, nuskaitymas nutraukiamas su klaida –
  nepilnas sąrašas neišsaugomas.
- **Palyginti**: pažymėkite 2–4 automobilius – lentelė parodo, kuo skiriasi jų įranga. Galima lyginti
  ir skirtingų gamintojų automobilius (pvz. Audi su BMW): pažymėkite juos kiekvieno sandėlio puslapyje,
  pasirinkimas bendras visiems. Kadangi kiekvienas gamintojas įrangą vadina savaip, tokiame palyginime
  įranga sugrupuota pagal kategorijas, o ✓ žymi vienodai pavadintą visų automobilių įrangą.
- **⬇ CSV** – rodomi automobiliai atsisiunčiami Excel failu.
- Mygtuką svetainėje galima paslėpti (✕); grąžinti – filtro šoninėje juostoje „Rodyti vėl“.

## Failai

| Failas | Paskirtis |
|---|---|
| `manifest.json` | Plėtinio aprašas (Manifest V3, Chrome 116+) |
| `hosts.js` | Vienintelis domenų → svetainių sąrašas (naudoja visi kiti failai) |
| `background.js` | Atidaro filtro skirtuką paspaudus piktogramą ar mygtuką |
| `content.js` | Prideda mygtuką sandėlio puslapiuose |
| `sites.js` | Kiekvieno palaikomo sandėlio nuskaitymas į bendrą formatą |
| `scraper.js` | Duomenų bazės sudarymas, įrangos skirstymas į kategorijas, palyginimas su ankstesniu nuskaitymu |
| `filter.html`, `filter.css`, `filter.js` | Filtro sąsaja |
| `icons/` | Plėtinio piktogramos |
| `tests/` | Testai (kategorijos, duomenų bazė, pokyčiai, BMW duomenų skaitymas, metaduomenų suderinamumas): `npm test` (Node 18+) |
| `.github/` | CI (testai kiekvienam push / PR), klaidų ir pasiūlymų šablonai |

## Pastabos

- VW ir Audi rodoma tik papildoma (užsakyta) įranga – standartinės komplektacijos šios svetainės neskelbia.
  BMW ir Škoda rodoma visa įranga, standartinė pažymėta **std.**; kur yra speciali kaina, šalia perbraukta kaina be nuolaidos.
- Naujas sandėlis pridedamas aprašu `sites.js` faile ir domenu `hosts.js` bei `manifest.json` failuose –
  žingsniai aprašyti [CONTRIBUTING.md](CONTRIBUTING.md#adding-a-new-stock-site).
- Pakeitus kategorijų taisykles `scraper.js`, paleiskite `npm test`.
- Jei svetainė pakeis struktūrą, nuskaitymą reikės pataisyti `sites.js`.

## Privatumas

- Plėtinys neturi serverio, paskyrų, analitikos ar sekimo.
- Užklausos siunčiamos **tik** į `manifest.json` nurodytas sandėlio svetaines – tos pačios, kurias
  atidarytumėte naršyklėje patys.
- Nuskaityti duomenys ir nustatymai saugomi tik jūsų naršyklėje (`chrome.storage.local`).
  Pašalinus plėtinį, jie ištrinami.

## Teisinė pastaba

Tai neoficialus, nepriklausomas projektas. Jis nesusijęs su Volkswagen AG, AUDI AG, BMW AG,
jų atstovais ar prekiautojais, ir šios įmonės jo neremia. Prekių ženklai priklauso jų savininkams.
Duomenys imami iš viešų sandėlio puslapių ir gali būti netikslūs ar pasenę – prieš perkant
visada pasitikrinkite pas prekiautoją. Naudokite atsakingai ir laikykitės svetainių naudojimo sąlygų.

## Prisidėti

Klaidų pranešimai ir pasiūlymai laukiami – žr. [CONTRIBUTING.md](CONTRIBUTING.md),
[elgesio kodeksą](CODE_OF_CONDUCT.md) ir [saugumo politiką](SECURITY.md).
Pakeitimų istorija – [CHANGELOG.md](CHANGELOG.md).

## Licencija

[MIT](LICENSE) © 2026 Tomas Satas
