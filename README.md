# Sandėlio automobilių įrangos filtras (Chrome plėtinys)

Filtras sandėlio automobiliams pagal **papildomą įrangą** (autonominis šildymas,
sėdynių paketai, stoglangis ir t. t.), su IR / ARBA režimu ir skaičiais, kurie
atsinaujina po kiekvieno paspaudimo.

Palaikomos svetainės:

| Svetainė | Kas |
|---|---|
| https://stock.volkswagenbaltic.eu/lt | Volkswagen sandėlis (visi Lietuvos salonai) |
| https://stock.audi.lt/lt | Audi e-parduotuvė (nauji Audi salonuose) |

## Įdiegimas

1. Chrome adreso juostoje atidarykite `chrome://extensions`.
2. Viršuje dešinėje įjunkite **Developer mode** (Kūrėjo režimas).
3. Spauskite **Load unpacked** ir pasirinkite šį katalogą (`vw-stock-filter`).
4. (Pasirinktinai) prisekite plėtinio piktogramą įrankių juostoje.

Atnaujinant: pakeiskite katalogo failus ir `chrome://extensions` lange prie plėtinio spauskite ⟳.

## Naudojimas

- Atidarykite vieną iš svetainių – apačioje dešinėje atsiras mygtukas
  **„🔍 Detalus įrangos filtras“**. Arba spauskite plėtinio piktogramą.
- Filtro viršuje galima persijungti tarp **Volkswagen** ir **Audi**.
- Pirmą kartą filtras nuskaito visus automobilius ir išsaugo kopiją
  (VW ~2–3 min., Audi ~4–5 min. – Audi svetainė blokuoja per greitas užklausas,
  todėl skaitoma lėčiau). Vėliau atsidaro iš karto.
- **⟳ Atnaujinti duomenis** – iš naujo nuskaito sandėlį. Jei nepavyksta, išsaugoti duomenys lieka
  nepakeisti (mygtukas „Grįžti prie išsaugotų duomenų“).
- Automobiliai, kurių įrangos nepavyko nuskaityti net pakartojus, pažymimi **⚠ Įranga nenuskaityta**
  ir į įrangos paiešką neįtraukiami.
- **Pokyčiai nuo ankstesnio atnaujinimo**: 🆕 nauji automobiliai, ⬇/⬆ kainos pokyčiai (su buvusia kaina),
  filtras „Pokyčiai“, sąrašas „Dingo iš sandėlio“ ir rikiavimas „Naujausi sandėlyje“.
- Filtrai saugomi adreso **#** dalyje – išlieka perkrovus puslapį ar atnaujinus duomenis, juos galima
  išsisaugoti žymėse.
- **Palyginti**: pažymėkite 2–4 automobilius – lentelė parodo, kuo skiriasi jų įranga.
- **⬇ CSV** – rodomi automobiliai atsisiunčiami Excel failu.
- Mygtuką svetainėje galima paslėpti (✕); grąžinti – filtro šoninėje juostoje „Rodyti vėl“.

## Failai

| Failas | Paskirtis |
|---|---|
| `manifest.json` | Plėtinio aprašas (Manifest V3, Chrome 116+) |
| `hosts.js` | Vienintelis domenų → svetainių sąrašas (naudoja visi kiti failai) |
| `background.js` | Atidaro filtro skirtuką paspaudus piktogramą ar mygtuką |
| `content.js` | Prideda mygtuką sandėlio puslapiuose |
| `sites.js` | Kiekvienos svetainės nuskaitymas (VW, Audi) į bendrą formatą |
| `scraper.js` | Duomenų bazės sudarymas, įrangos skirstymas į kategorijas, palyginimas su ankstesniu nuskaitymu |
| `filter.html`, `filter.css`, `filter.js` | Filtro sąsaja |
| `icons/` | Plėtinio piktogramos |
| `tests/` | `scraper.js` testai: `npm test` (Node 18+) |

## Pastabos

- Rodoma tik papildoma (užsakyta) įranga – standartinės komplektacijos svetainės neskelbia.
- Naujai svetainei pridėti reikia aprašo `sites.js` faile ir domeno `hosts.js` bei `manifest.json` failuose.
- Pakeitus kategorijų taisykles `scraper.js`, paleiskite `npm test`.
- Jei svetainė pakeis struktūrą, nuskaitymą reikės pataisyti `sites.js`.
