const BOARD_SIZE = 3;

const WINNING_LINES = [
	[0, 1, 2],
	[3, 4, 5],
	[6, 7, 8],
	[0, 3, 6],
	[1, 4, 7],
	[2, 5, 8],
	[0, 4, 8],
	[2, 4, 6],
];

const corners = [
	{
		id: "topLeft",
		row: 0,
		col: 0,
		direction: "left",
	},
	{
		id: "bottomRight",
		row: 2,
		col: 2,
		direction: "right",
	},
];

export function newGame(scores = { X: 0, O: 0, draws: 0 }) {
	return {
		scores,
		moves: [],
		board: Array(BOARD_SIZE ** 2).fill(null),
		currentPlayer: (scores.X + scores.O + scores.draws) % 2 ? "O" : "X",
		bullets: corners,
		projectile: null,
	};
}

export function evaluateBoard(board) {
	const lines = WINNING_LINES.filter(
		([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c],
	);
	const winningLine = [...new Set(lines.flat())];
	const winner = board[winningLine[0]] ?? null;
	return { winner, winningLine, draw: !winner && board.every(Boolean) };
}

export function bulletAt(game, index) {
	return game.bullets.find(
		(bullet) => bullet.row * BOARD_SIZE + bullet.col === index,
	);
}

export function play(game, index) {
	const { board, currentPlayer, bullets, projectile } = game;
	if (
		!Number.isInteger(index) ||
		index < 0 ||
		index >= board.length ||
		board[index] ||
		projectile ||
		evaluateBoard(board).winner
	)
		return game;

	const next = [...board];
	const bullet = bulletAt(game, index);
	if (bullet) {
		const start = bullet.row * BOARD_SIZE;
		next.fill(null, start, start + BOARD_SIZE);
	} else {
		next[index] = currentPlayer;
	}
	const { winner, draw } = evaluateBoard(next);
	return {
		scores: game.scores,
		moves: [...game.moves, index],
		board: next,
		currentPlayer:
			winner || draw ? currentPlayer : currentPlayer === "X" ? "O" : "X",
		bullets: bullet ? bullets.filter((item) => item !== bullet) : bullets,
		projectile: bullet ? { ...bullet, previousBoard: board } : null,
	};
}

// Stored scores cover earlier rounds only. Include this board exactly once.
export function totals(game) {
	const { winner, draw } = evaluateBoard(game.board);
	const scores = { ...game.scores };
	if (winner) scores[winner]++;
	if (draw) scores.draws++;
	return scores;
}
