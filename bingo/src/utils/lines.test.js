import { expect, it } from "vitest";
import { winningSquares } from "./lines";

const hasBingo = (marks) => winningSquares(marks).size > 0;

it.each([
	[0, 1, 2, 3, 4],
	[5, 6, 7, 8, 9],
	[10, 11, 13, 14],
	[15, 16, 17, 18, 19],
	[20, 21, 22, 23, 24],
	[0, 5, 10, 15, 20],
	[1, 6, 11, 16, 21],
	[2, 7, 17, 22],
	[3, 8, 13, 18, 23],
	[4, 9, 14, 19, 24],
	[0, 6, 18, 24],
	[4, 8, 16, 20],
])("requires every non-free square in winning line %#", (...line) => {
	const completed = {};
	for (const index of line) {
		expect(hasBingo(completed)).toBe(false);
		completed[index] = true;
	}
	expect(hasBingo(completed)).toBe(true);
});

it("does not count a line wrapping across two rows", () => {
	expect(hasBingo({ 3: true, 4: true, 5: true, 6: true, 7: true })).toBe(false);
});
