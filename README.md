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
- **⟳ Atnaujinti duomenis** – iš naujo nuskaito sandėlį.

## Failai

| Failas | Paskirtis |
|---|---|
| `manifest.json` | Plėtinio aprašas (Manifest V3) |
| `background.js` | Atidaro filtro skirtuką paspaudus piktogramą ar mygtuką |
| `content.js` | Prideda mygtuką sandėlio puslapiuose |
| `sites.js` | Kiekvienos svetainės nuskaitymas (VW, Audi) į bendrą formatą |
| `scraper.js` | Duomenų bazės sudarymas ir įrangos skirstymas į kategorijas |
| `filter.html`, `filter.css`, `filter.js` | Filtro sąsaja |

## Pastabos

- Rodoma tik papildoma (užsakyta) įranga – standartinės komplektacijos svetainės neskelbia.
- Naujai svetainei pridėti reikia aprašo `sites.js` faile ir domeno `manifest.json`, `background.js` bei `content.js` failuose.
- Jei svetainė pakeis struktūrą, nuskaitymą reikės pataisyti `sites.js`.
