# Switch sales

The browser queries two storefront search services directly. The region
adapters in [regions.js](src/regions.js) convert their results into table rows.

- **Europe** uses JSONP from `searching.nintendo-europe.com/en/select`.
  The callback must match `callbackN` for page N. Pagination uses
  `response.numFound` and `response.docs`. The app derives the original
  price from `price_sorting_f` and `price_discount_percentage_f`.
- **USA** posts to Algolia's `noa_aem_game_en_us_price_asc` index.
  Pagination uses `results[0].nbHits` and `results[0].hits`. The app
  calculates the discount from `salePrice` and `msrp`.

If one region shows an empty table, inspect its first request in the browser
Network panel. Check the European callback or the US index and search key,
then compare the response fields with the adapter. [App.js](src/App.js)
expects 24 results per page and waits for every page to succeed. A single
failed request can leave the entire table empty.

## Development

Run `npm ci` at the repository root. From this directory, run
`npm start` and open <http://localhost:8888/switch/>.
Run `npm run build` to create the production bundle in `build/`.
Run `npm test` to run the Vitest smoke test.
