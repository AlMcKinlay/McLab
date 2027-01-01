import { newGame, play } from "./game";

const key = "tic-tac-toe.session.v1";

// Replay valid actions, never animation frames or arbitrary board data.
export function restore() {
	try {
		const saved = JSON.parse(localStorage.getItem(key));
		if (!Array.isArray(saved?.moves) || saved.moves.length > 15) return newGame();
		let game = newGame();
		for (const move of saved.moves) {
			const next = play(game, move);
			if (next === game) return newGame();
			game = { ...next, projectile: null };
		}
		return game;
	} catch {
		return newGame();
	}
}

export function save({moves}) {
	try {
		localStorage.setItem(key, JSON.stringify({moves}));
		return true;
	} catch {
		return false;
	}
}
