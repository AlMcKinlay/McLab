export const formatDexName = (dexName) =>
	(dexName || "regional-dex")
		.split("-")
		.map((part) =>
			part.length > 0
				? part.length === 1
					? part.toUpperCase()
					: part.charAt(0).toUpperCase() + part.slice(1)
				: part,
		)
		.join(" ");

export function sortPokemon(items, regional) {
	return [...items].sort((a, b) => {
		const first = regional?.get(a.name);
		const second = regional?.get(b.name);
		return (
			(first?.groupIndex ?? Infinity) - (second?.groupIndex ?? Infinity) ||
			(first?.entryNumber ?? Infinity) - (second?.entryNumber ?? Infinity) ||
			a.id - b.id
		);
	});
}

export function formatOutput(items, boxed, regional) {
	const groups = new Map();
	for (const item of items) {
		const entry = regional?.get(item.name);
		const group = boxed && regional ? formatDexName(entry?.groupName) : "Box";
		if (!groups.has(group)) groups.set(group, []);
		groups.get(group).push(`${item.name} (${entry?.entryNumber ?? item.id})`);
	}
	const blocks = [];
	for (const [group, lines] of groups) {
		if (!boxed) return lines.join("\n");
		for (let i = 0; i < lines.length; i += 30) {
			blocks.push(
				`${group} ${i / 30 + 1}\n${lines.slice(i, i + 30).join("\n")}`,
			);
		}
	}
	return blocks.join("\n\n");
}
