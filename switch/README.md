# Switch sales

Europe uses Nintendo’s UK search service and displays discounted games under
£5. The browser loads 50 deals at a time and caches each page in memory for
five minutes. Switching regions reopens the first page. Retry repeats only
the failed request, keeping previously loaded rows visible.

The European search uses JSONP with a unique callback per request. Prices
come from `price_sorting_f` and `price_regular_f`. When the regular price is
missing, it is estimated from the rounded discount where possible.

The previous US Algolia key returned HTTP 403. By default the USA option
links to Nintendo’s deals page. To enable inline results, configure
`VITE_US_ALGOLIA_SEARCH_KEY` at build time with an authorized public
search-only key for the configured app and index in [regions.js](src/regions.js).
Vite embeds the value in the browser bundle. Never supply a private key.

## Development

Run `npm ci` at the repository root. From this directory, run
`npm start` and open <http://localhost:8888/switch/>.
Run `npm run build` to create the production bundle in `build/`.
Run `npm test` to run the offline storefront and UI tests.
