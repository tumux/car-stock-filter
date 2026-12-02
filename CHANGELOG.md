# Changelog

All notable changes to this project are listed here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Compare cars from different makers (e.g. an Audi with a BMW): the comparison list is shared by
  all stock sites. Mixed comparisons group equipment by category per car, mark identically named
  equipment with ✓, and warn when a maker publishes only optional equipment.
- Toyota via tokvila.lt (one dealer's showroom stock, 187 cars): model, trim and engine size from the
  car name, colour, VIN, price with discount and the full equipment list; packages ("Toyota Safety
  Sense") become options that list their contents. The site shows no availability or standard marks.
- Categoriser: Toyota vocabulary (safety systems, connected services, 4WD, charging); "Other" 115 → 3
  of 408 Toyota options.
- Volkswagen: "Variklio tūris" (engine size) filter, read from each car's list text (1.0 / 1.5 / 2.0 /
  3.0 l; electric cars as "Elektromobilis"); also a CSV column. Works on already saved data.

### Changed
- "Komplektacija" (trim: Life, R-line, Style…) and "Variklio tūris" filters start expanded.
- The comparison list is kept in extension storage instead of the page's `#hash`, so older bookmarks
  no longer restore it. Marked cars that left the stock are dropped from the list.

## [1.5.0] - 2026-11-30

### Added
- Škoda Lithuania stock (sandelis.skoda.lt): all cars with optional and standard equipment from the
  site's JSON API in a few seconds; refresh fails if the list does not match the site's model counts.
- Availability statuses "Rezervuota (sandėlyje)" (in stock but reserved, not counted as buy-now) and
  "Atvyksta į sandėlį" (coming to stock).
- Categoriser: Škoda standard-equipment vocabulary ("Other" 73 → 3 of 603 Škoda options).
- Open-source project files: MIT license, contributing guide, code of conduct, security policy,
  issue and pull-request templates, CI running the tests on Node 18/20/22.
- Test that `manifest.json`, `package.json` and `hosts.js` agree (version, hosts).

### Changed
- Project renamed from `vw-stock-filter` to `car-stock-filter`: supported stock sites are a growing
  product feature. Extension name no longer lists brands; saved data is kept.

## [1.4.0] - 2026-11-29

### Added
- Availability on every card ("Galima įsigyti dabar", "Pakeliui į saloną", "Gamyboje") with a
  summary above the results and the "Prieinamumas" facet first.
- Each option shows how many cars have it and how many of those can be bought now (✓N);
  a caption explains what the count means in AND and ANY mode.
- "Modelio šeima" facet for Audi, joining body/engine variants (e.g. the four Q5 models).

### Changed
- An Audi refresh fails instead of saving when the list does not match the per-model counts on the site.

## [1.3.0] - 2026-11-29

### Added
- BMW Lithuania online store (bmw.lt, data from the embedded bmwstore-lt.quadratura.se store).
- Standard equipment marked "std." (BMW); special price shown with the struck-through list price.
- Category "Važiuoklė ir pavarų dėžė" and BMW option vocabulary in the categoriser.

### Changed
- A BMW refresh fails instead of saving an incomplete list.

## [1.2.0] - 2026-11-29

### Added
- Filter state kept in the address (#hash); survives reloads and refreshes.
- Changes since the previous refresh: new cars, price up/down, cars gone from stock, first-seen date.
- Side-by-side comparison of 2–4 cars; Excel-friendly CSV export.
- Stale-data warning, dismissible on-site button, extension icons, `npm test` suite.

### Fixed
- Failed equipment pages get a slower retry pass; cars that still fail are marked, not shown as
  having no equipment.
- A failed refresh keeps the saved data.
- Unknown prices are shown as unknown instead of 0.

### Security
- CSV export neutralises cells starting with `= + - @`, tab or CR so spreadsheets do not run them as formulas.

## [1.1.0] - 2026-11-29

- First tracked version: equipment filter for Volkswagen and Audi Lithuania stock cars.

[Unreleased]: https://github.com/tumux/car-stock-filter/commits/main
[1.5.0]: https://github.com/tumux/car-stock-filter/compare/b47c3bc...main
[1.4.0]: https://github.com/tumux/car-stock-filter/compare/f81588d...b47c3bc
[1.3.0]: https://github.com/tumux/car-stock-filter/compare/daf9e2a...f81588d
[1.2.0]: https://github.com/tumux/car-stock-filter/compare/a62c2ee...daf9e2a
[1.1.0]: https://github.com/tumux/car-stock-filter/commit/a62c2ee
