// @vitest-environment node
import assert from "node:assert/strict";
import { it, expect } from "vitest";
import { newGame, play, evaluateBoard, bulletAt } from "./game";

// Independent reference model: bit zero is the top left square.
const masks = [7, 56, 448, 73, 146, 292, 273, 84];

it("checks every reachable turn for both starters", () => {
	const seen = new Set();
	function visit(game, x, o, corners, turn) {
		const key = [x, o, corners, turn].join(":");
		if (seen.has(key)) return;
		seen.add(key);
		const lines = masks.filter(
			(mask) => (x & mask) === mask || (o & mask) === mask,
		);
		const winning = lines.reduce((bits, line) => bits | line, 0);
		const winner = winning ? (winning & x ? "X" : "O") : null;
		const draw = !winner && (x | o) === 511;
		const outcome = evaluateBoard(game.board);
		assert.equal(outcome.winner, winner);
		assert.equal(outcome.draw, draw);
		assert.equal(
			outcome.winningLine.reduce((bits, i) => bits | (1 << i), 0),
			winning,
		);
		assert.equal(game.currentPlayer, turn);

		for (let i = 0; i < 9; i++) {
			const bit = 1 << i;
			assert.equal(Boolean(bulletAt(game, i)), Boolean(corners & bit));
			assert.equal(game.board[i], x & bit ? "X" : o & bit ? "O" : null);
			const next = play(game, i);
			if (winner || draw || (x | o) & bit) {
				assert.equal(next, game);
				continue;
			}
			let a = x,
				b = o;
			if (corners & bit) {
				const row = i === 0 ? 7 : 448;
				a &= ~row;
				b &= ~row;
				assert.ok(next.projectile);
				for (let j = 0; j < 9; j++) assert.equal(play(next, j), next);
			} else {
				assert.equal(next.projectile, null);
				if (turn === "X") a |= bit;
				else b |= bit;
			}
			const terminal =
				(a | b) === 511 ||
				masks.some((mask) => (a & mask) === mask || (b & mask) === mask);
			const nextTurn = terminal ? turn : turn === "X" ? "O" : "X";
			visit({ ...next, projectile: null }, a, b, corners & ~bit, nextTurn);
		}
	}
	visit(newGame(), 0, 0, 257, "X");
	visit(newGame({ X: 1, O: 0, draws: 0 }), 0, 0, 257, "O");
	expect(seen.size).toBe(49986);
});
