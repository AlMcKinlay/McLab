import { expect, it, vi } from "vitest";
import { scoreDraft } from "./scoring";

it("totals each player's picks separately and distinguishes zero, TBD and missing scores", async () => {
	const players = [
		{ id: 1, name: "Jo", games: ["A", "B", "Zero", "Future", "Unknown"] },
		{ id: 2, name: "Sam", games: ["B", "Future"] },
	];
	const scores = { A: 90, B: 75, Zero: 0 };
	const draft = await scoreDraft(players, async (name) => ({
		score: scores[name] ?? null,
		isTbd: name === "Future",
	}));

	expect(
		draft.results.map(({ name, totalScore }) => [name, totalScore]),
	).toEqual([
		["Jo", 165],
		["Sam", 75],
	]);
	expect(draft.results[0].games.map((game) => game.displayScore)).toEqual([
		90,
		75,
		0,
		"TBD",
		"X",
	]);
	expect(draft.tbdCount).toBe(2);
	expect(draft.failedCount).toBe(1);
});

it("skips blank picks without reporting a failed lookup", async () => {
	const lookup = vi.fn();
	const draft = await scoreDraft(
		[{ id: 1, name: "Jo", games: ["  "] }],
		lookup,
	);
	expect(lookup).not.toHaveBeenCalled();
	expect(draft.results[0].totalScore).toBe(0);
	expect(draft.failedCount).toBe(0);
});

it("shares lookups within a calculation but refreshes on the next run", async () => {
	const lookup = vi.fn().mockResolvedValue({ score: 81, isTbd: false });
	const users = [{ games: [" Hades "] }, { games: ["hades"] }];
	const { results } = await scoreDraft(users, lookup);
	expect(lookup).toHaveBeenCalledTimes(1);
	expect(results.map((user) => user.totalScore)).toEqual([81, 81]);
	await scoreDraft(users, lookup);
	expect(lookup).toHaveBeenCalledTimes(2);
});
