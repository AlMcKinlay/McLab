const base = "https://pokeapi.co/api/v2";

// Limit simultaneous requests across types, versions and regional dexes.
const queue = [];
let active = 0;

async function request(url) {
	if (active >= 4) await new Promise((resolve) => queue.push(resolve));
	else active++;
	try {
		const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
		if (!response.ok) throw new Error(`PokeAPI returned ${response.status}`);
		return await response.json();
	} finally {
		const next = queue.shift();
		if (next) next();
		else active--;
	}
}

export const getPokemonDetails = request;
export const getAllTypes = () => request(`${base}/type`);
export const getTypeDetails = (name) => request(`${base}/type/${name}`);
export const getAllVersions = () => request(`${base}/version?limit=200`);
export const getVersion = (name) => request(`${base}/version/${name}`);
export const getVersionGroup = (name) =>
	request(`${base}/version-group/${name}`);
export const getPokedex = (name) => request(`${base}/pokedex/${name}`);
