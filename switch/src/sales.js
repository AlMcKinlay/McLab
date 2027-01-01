import { regions } from "./regions";

const pages = new Map();
const ttl = 5 * 60 * 1000;

export function loadPage(region, page, filters) {
	const key = JSON.stringify([region, page, filters]);
	const cached = pages.get(key);
	if (cached && Date.now() < cached.expires) return cached.request;

	const request = regions[region].load(page, filters).catch((error) => {
		pages.delete(key);
		throw error;
	});
	if (pages.size >= 100) pages.delete(pages.keys().next().value);
	pages.set(key, { request, expires: Date.now() + ttl });
	return request;
}

export function mergeEntries(previous, next) {
	const entries = new Map();
	for (const entry of [...previous, ...next]) {
		entries.set(entry.id ?? entry.title, entry);
	}
	return [...entries.values()];
}
