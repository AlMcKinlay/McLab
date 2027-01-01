import { expect, it } from "vitest";
import { formatOutput, sortPokemon } from "./output";

const items = ["a", "b", "c", "d"].map((name, i) => ({
	name,
	id: String(i + 1),
}));
const regional = new Map([
	["c", { groupIndex: 0, entryNumber: 1, groupName: "first-dex" }],
	["b", { groupIndex: 0, entryNumber: 3, groupName: "first-dex" }],
	["a", { groupIndex: 1, entryNumber: 1, groupName: "second" }],
]);

it("orders by region and entry, leaving missing entries last", () => {
	const sorted = sortPokemon(items, regional);
	expect(formatOutput(sorted, true, regional)).toBe(
		"First Dex 1\nc (1)\nb (3)\n\nSecond 1\na (1)\n\nRegional Dex 1\nd (4)",
	);
	expect(formatOutput(sortPokemon(sorted), false)).toBe(
		"a (1)\nb (2)\nc (3)\nd (4)",
	);
});

it("packs lists by selection position with 30 entries per box", () => {
	const list = Array.from({ length: 31 }, (_, i) => ({
		name: "item",
		id: i + 100,
	}));
	expect(formatOutput(list, true)).toContain("item (129)\n\nBox 2\nitem (130)");
});
