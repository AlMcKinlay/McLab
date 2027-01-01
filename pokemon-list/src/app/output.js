import { BOX_SIZE } from "shared-utils/pokemon.js";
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

export function displayItems(items, regional) {
	return items.map(({ id, name }) => {
		const entry = regional?.get(name);
		return {
			id: String(id),
			name,
			number: entry?.entryNumber ?? Number(id),
			dexGroupName: entry?.groupName ?? null,
		};
	});
}

export function boxes(items, regional) {
	const groups = new Map();
	for (const item of items) {
		const group = regional ? item.dexGroupName || "regional-dex" : "box";
		if (!groups.has(group)) groups.set(group, []);
		groups.get(group).push(item);
	}
	const result = [];
	for (const [group, members] of groups) {
		for (let i = 0; i < members.length; i += BOX_SIZE) {
			result.push({
				title: `${formatDexName(group)} ${i / BOX_SIZE + 1}`,
				items: members.slice(i, i + BOX_SIZE),
			});
		}
	}
	return result;
}

export function formatOutput(items, boxed, regional) {
	const display = displayItems(items, regional);
	const lines = (entries) =>
		entries.map((item) => `${item.name} (${item.number})`).join("\n");
	if (!boxed) return lines(display);
	return boxes(display, Boolean(regional))
		.map((box) => `${box.title}\n${lines(box.items)}`)
		.join("\n\n");
}
