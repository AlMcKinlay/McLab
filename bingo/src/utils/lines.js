export const FREE_SPACE = 12;
const offsets = [0, 1, 2, 3, 4];
const lines = [
	...offsets.map((row) => offsets.map((col) => row * 5 + col)),
	...offsets.map((col) => offsets.map((row) => row * 5 + col)),
	[0, 6, 12, 18, 24],
	[4, 8, 12, 16, 20],
];

export function isMarked(completed, index) {
	return index === FREE_SPACE || completed[index] === true;
}

export function winningSquares(completed) {
	return new Set(
		lines
			.filter((line) => line.every((index) => isMarked(completed, index)))
			.flat(),
	);
}
