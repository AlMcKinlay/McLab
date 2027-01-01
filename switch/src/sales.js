import { regions } from "./regions";

const pages = new Map();
const ttl = 5 * 60 * 1000;

export function loadPage(region, page) {
	const key = region + ":" + page;
	const cached = pages.get(key);
	if (cached && Date.now() < cached.expires) return cached.request;

	const request = regions[region].load(page).catch((error) => {
		pages.delete(key);
		throw error;
	});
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
