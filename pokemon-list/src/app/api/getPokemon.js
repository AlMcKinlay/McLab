const base = "https://pokeapi.co/api/v2";

async function request(url) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`PokeAPI returned ${response.status}`);
	return response.json();
}

export const getPokemonDetails = request;
export const getAllTypes = () => request(`${base}/type`);
export const getTypeDetails = (name) => request(`${base}/type/${name}`);
export const getAllVersions = () => request(`${base}/version?limit=200`);
export const getVersion = (name) => request(`${base}/version/${name}`);
export const getVersionGroup = (name) =>
	request(`${base}/version-group/${name}`);
export const getPokedex = (name) => request(`${base}/pokedex/${name}`);
