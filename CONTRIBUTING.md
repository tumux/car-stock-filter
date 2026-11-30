# Contributing

Thanks for helping! Issues and pull requests are welcome in English or Lithuanian.

## Ground rules

- **Be gentle with the stock sites.** Every scraper keeps request gaps and retries with backoff
  (Audi blocks fast clients with HTTP 403). Do not lower the gaps or raise the worker counts
  without measuring that the site still answers every request.
- **Never guess data.** If a site does not say something (price, availability, equipment), store it
  as unknown (`null` / "Nenurodyta"). If a scrape is incomplete, fail the refresh and keep the saved
  data instead of saving a partial list.
- **No new permissions without a reason.** The extension only needs `storage`, `unlimitedStorage`
  and the stock-site hosts. Explain any addition in the pull request.
- **No dependencies at runtime.** The extension is plain JavaScript loaded straight from the folder:
  no build step, no bundler, no `node_modules` in the extension.

## Development setup

1. Clone the repository.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and choose the folder.
3. After editing files press ⟳ on the extension card, then reload the filter tab.
4. Run the tests (Node 18 or newer, no install needed):

   ```sh
   npm test
   ```

## How the code is organised

| File | Role |
|---|---|
| `hosts.js` | The only host → site id map; used by every other file |
| `sites.js` | One scraper per site, each returning cars in a shared format (see the comment at the top) |
| `scraper.js` | Pure logic: builds the compact database, sorts options into categories, diffs scrapes. No DOM, so it runs in Node tests |
| `filter.html` / `filter.js` / `filter.css` | The filter page |
| `background.js` / `content.js` | Opens the filter tab; adds the button on the stock sites |

### Adding a new stock site

1. Add the host to `hosts.js`, and to `host_permissions` / `content_scripts.matches` in `manifest.json`.
2. Add a site object to `sites.js` (`name`, `home`, `carUrl`, `scrape`), returning cars in the shared format.
   Throw an error if the number of cars does not match the number the site itself reports.
3. Run a refresh in the browser and compare the car count with the site.
4. Check the "Kita įranga" (other) category: add keywords to `RULES` in `scraper.js` for options that
   land there, with a test in `tests/scraper.test.js`.

### Changing the option categories

Categories come from keyword rules in `scraper.js`: the rule whose keyword appears **earliest** in the
option name wins (the head noun). Add a test case for every new keyword so later changes do not move
existing options.

## Pull requests

1. Create a branch from `main`.
2. Keep the change focused; one fix or feature per pull request.
3. Make sure `npm test` passes and you tried the change in the browser on the affected sites.
4. For user-visible changes, bump the version in **both** `manifest.json` and `package.json`
   ([Semantic Versioning](https://semver.org/)) and add a line to `CHANGELOG.md` under "Unreleased".
5. Code style: 2-space indent, single quotes, semicolons, UI text in Lithuanian, code comments in English.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE) and that
you follow the [Code of Conduct](CODE_OF_CONDUCT.md).
