import fetchJsonp from "fetch-jsonp";
import { americanPrice, europeanPrice } from "./prices";

export const PAGE_SIZE = 50;
export const regions = {
	Europe: { currency: "GBP", available: true, load: loadEurope },
	USA: {
		currency: "USD",
		available: Boolean(import.meta.env.VITE_US_ALGOLIA_SEARCH_KEY),
		load: loadUSA,
	},
};

function pageData(records, total, map, page, pages) {
	if (
		!Array.isArray(records) ||
		!Number.isSafeInteger(total) ||
		total < 0 ||
		(total > 0 && !records.length)
	)
		throw new Error("Invalid sales response");
	const entries = records
		.filter((game) => typeof game?.title === "string" && game.title.trim())
		.map(map)
		.filter(Boolean);
	if (records.length && !entries.length) throw new Error("Missing sale prices");
	return {
		entries,
		skipped: records.length - entries.length,
		more: pages == null ? (page + 1) * PAGE_SIZE < total : page + 1 < pages,
	};
}

async function loadEurope(page) {
	const query = new URLSearchParams({
		q: "*",
		fq: "type:GAME AND price_has_discount_b:true AND price_lowest_f:[0 TO 4.99] AND sorting_title:*",
		sort: "price_sorting_f asc,fs_id asc",
		start: page * PAGE_SIZE,
		rows: PAGE_SIZE,
		wt: "json",
		fl: "fs_id,title,url,price_sorting_f,price_regular_f,price_discount_percentage_f",
	});
	const result = await fetchJsonp(
		"https://searching.nintendo-europe.com/en/select?" + query,
		{
			jsonpCallback: "json.wrf",
			timeout: 10000,
		},
	);
	const { response } = await result.json();
	return pageData(response?.docs, response?.numFound, europeanPrice, page);
}

async function loadUSA(page) {
	const params = new URLSearchParams({
		hitsPerPage: PAGE_SIZE,
		page,
		facetFilters: JSON.stringify([
			["platform:Nintendo Switch"],
			["generalFilters:Deals"],
		]),
	});
	const response = await fetch(
		"https://u3b6gr4ua3-dsn.algolia.net/1/indexes/*/queries",
		{
			method: "POST",
			headers: {
				"X-Algolia-Application-Id": "U3B6GR4UA3",
				"X-Algolia-API-Key": import.meta.env.VITE_US_ALGOLIA_SEARCH_KEY,
				"Content-Type": "application/json",
			},
			signal: AbortSignal.timeout(10000),
			body: JSON.stringify({
				requests: [
					{
						indexName: "noa_aem_game_en_us_price_asc",
						params: params.toString(),
					},
				],
			}),
		},
	);
	if (!response.ok) throw new Error("US storefront unavailable");
	const data = (await response.json()).results?.[0];
	return pageData(data?.hits, data?.nbHits, americanPrice, page, data?.nbPages);
}
