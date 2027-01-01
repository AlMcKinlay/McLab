import { BOX_SIZE, pokemonNameKey } from "shared-utils/pokemon.js";

export function sortNames(names, dex) {
	const known = [];
	const unknown = [];
	for (const name of names) {
		const number = dex.get(pokemonNameKey(name));
		if (number) known.push({ name, number });
		else unknown.push(name);
	}
	const output = known
		.sort((a, b) => a.number - b.number)
		.map(
			({ name, number }) =>
				`${name} | dex: ${number} | box: ${Math.ceil(number / BOX_SIZE)}`,
		)
		.join("\n");
	return { output, unknown };
}
