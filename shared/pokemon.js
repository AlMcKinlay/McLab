export function pokemonNameKey(name) {
	return name
		.trim()
		.toLowerCase()
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/[.’':]/g, "")
		.replace(/♀/g, "-f")
		.replace(/♂/g, "-m")
		.replace(/[\s-]+/g, "-");
}

export function pokemonId(pokemon) {
	return pokemon.url.match(/\/(\d+)\/?$/)?.[1];
}

async function download() {
	const endpoint = "https://pokeapi.co/api/v2/pokemon-species";
	let url = endpoint + "?offset=0&limit=1200";
	const items = [];
	const visited = new Set();
	while (url) {
		if (visited.has(url) || !url.startsWith(endpoint + "?"))
			throw new Error("Invalid catalogue page");
		visited.add(url);
		const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
		if (!response.ok) throw new Error("Pokémon list request failed");
		const { results, next, count } = await response.json();
		if (!valid(results)) throw new Error("Invalid Pokémon list");
		items.push(...results);
		if (!next && count !== undefined && items.length !== count)
			throw new Error("Incomplete catalogue");
		url = next;
	}
	return items;
}

function valid(items) {
	return (
		Array.isArray(items) &&
		items.length > 0 &&
		items.every(
			(item) =>
				typeof item?.name === "string" &&
				item.name &&
				typeof item.url === "string" &&
				pokemonId(item),
		)
	);
}

const key = "mclab.pokemon-species.v1";
const day = 24 * 60 * 60 * 1000;
let pending;

async function load() {
	let stale;
	try {
		const cached = JSON.parse(localStorage.getItem(key));
		if (valid(cached?.items)) {
			const age = Date.now() - cached.time;
			if (age >= 0 && age < day) return cached.items;
			stale = cached.items;
		}
	} catch {
		// Storage may be disabled or contain a corrupt entry.
	}

	let items;
	try {
		items = await download();
	} catch (error) {
		if (stale) return stale;
		throw error;
	}
	try {
		localStorage.setItem(key, JSON.stringify({ time: Date.now(), items }));
	} catch {
		// Quota errors must not prevent use of the live catalogue.
	}
	return items;
}

export function getAllPokemon() {
	pending ??= load().finally(() => {
		pending = undefined;
	});
	return pending;
}

export const BOX_SIZE = 30;
