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

export async function getAllPokemon() {
	const response = await fetch(
		"https://pokeapi.co/api/v2/pokemon?offset=0&limit=1025",
	);
	if (!response.ok) throw new Error("Pokémon list request failed");
	const { results } = await response.json();
	if (
		!Array.isArray(results) ||
		!results.length ||
		!results.every(
			(item) => item?.name && typeof item.name === "string" && pokemonId(item),
		)
	) {
		throw new Error("Invalid Pokémon list");
	}
	return results;
}
