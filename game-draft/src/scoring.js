import { fetchMetacriticScore } from "./metacritic";

async function scoreGame(name, lookup) {
	if (!name.trim()) {
		return { name, score: 0, displayScore: 0, fetched: false, isTbd: false };
	}

	const { score, isTbd } = await lookup(name);
	return {
		name,
		score: score ?? 0,
		displayScore: isTbd ? "TBD" : (score ?? "X"),
		fetched: score !== null,
		isTbd,
	};
}

export async function scoreDraft(users, lookup = fetchMetacriticScore) {
	// Share in-flight requests across players, but refresh on each calculation.
	const requests = new Map();
	function lookupOnce(name) {
		const key = name.trim().toLowerCase();
		if (!requests.has(key)) requests.set(key, lookup(name.trim()));
		return requests.get(key);
	}

	const results = await Promise.all(
		users.map(async ({ id, name, games }) => {
			const scores = await Promise.all(
				games.map((game) => scoreGame(game, lookupOnce)),
			);
			return {
				id,
				name,
				games: scores,
				totalScore: scores.reduce((sum, game) => sum + game.score, 0),
			};
		}),
	);

	const games = results.flatMap((user) => user.games);
	return {
		results,
		tbdCount: games.filter((game) => game.isTbd).length,
		failedCount: games.filter(
			(game) => game.name.trim() && !game.fetched && !game.isTbd,
		).length,
	};
}
