import { expect, it } from "vitest";
import { newGame, play, evaluateBoard, bulletAt } from "./game";

it.each([
	[0, 1, 2],
	[3, 4, 5],
	[6, 7, 8],
	[0, 3, 6],
	[1, 4, 7],
	[2, 5, 8],
	[0, 4, 8],
	[2, 4, 6],
])("detects winning line %# for either player", (...line) => {
	for (const player of ["X", "O"]) {
		const board = newGame().board;
		for (const index of line) board[index] = player;
		expect(evaluateBoard(board)).toEqual({
			winner: player,
			winningLine: line,
			draw: false,
		});
	}
});

it("highlights both lines when the last move wins twice instead of drawing", () => {
	const result = evaluateBoard([..."XOXOXOXOX"]);
	expect(result.winner).toBe("X");
	expect(result.draw).toBe(false);
	expect(result.winningLine.sort()).toEqual([0, 2, 4, 6, 8]);
});

it("alternates legal moves and ignores invalid or occupied cells", () => {
	const first = play(newGame(), 1);
	for (const index of [-1, 1, 9, 2.5]) expect(play(first, index)).toBe(first);
	expect(play(first, 2).board.slice(1, 3)).toEqual(["X", "O"]);
	expect(first.board[2]).toBeNull();
});

it("locks marks and row clears after a win", () => {
	const game = [3, 1, 4, 2, 5].reduce(play, newGame());
	expect(evaluateBoard(game.board).winner).toBe("X");
	expect(play(game, 0)).toBe(game);
	expect(play(game, 6)).toBe(game);
});

it.each([
	[0, 1, 2],
	[8, 6, 7],
])("clears only the row at corner %i and spends one turn", (corner, a, b) => {
	const before = [a, b, 4].reduce(play, newGame());
	const after = play(before, corner);
	expect(after.board.filter(Boolean)).toEqual(["X"]);
	expect(after.board[4]).toBe("X");
	expect(after.currentPlayer).toBe("X");
	expect(bulletAt(after, corner)).toBeUndefined();
	expect(after.bullets).toHaveLength(1);
	expect(play(after, a)).toBe(after);
	expect(play(after, 8 - corner)).toBe(after);
	expect(play({ ...after, projectile: null }, corner).board[corner]).toBe("X");
});

it("allows a draw after both corner actions have been spent", () => {
	let game = newGame();
	for (const index of [0, 8]) game = { ...play(game, index), projectile: null };
	game = [0, 1, 2, 4, 3, 5, 7, 6, 8].reduce(play, game);
	expect(evaluateBoard(game.board)).toEqual({
		winner: null,
		draw: true,
		winningLine: [],
	});
	expect(play(game, 0)).toBe(game);
});
