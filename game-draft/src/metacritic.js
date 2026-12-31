// Normalize a string for comparison (remove accents, lowercase, remove punctuation)
const normalizeString = (str) => {
	return str
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "") // Remove accents
		.replace(/[^\p{L}\p{N}\s]/gu, "") // Remove punctuation
		.replace(/\s+/g, " ") // Normalize whitespace
		.trim();
};

// Fetch Metacritic score for a game
// Uses Netlify function proxy to avoid CORS restrictions in production
// Returns an object with { score: number|null, isTbd: boolean }
export const fetchMetacriticScore = async (gameName) => {
	try {
		const functionsBase = import.meta.env.REACT_APP_FUNCTIONS_BASE || "";
		const proxyUrl = `${functionsBase}/.netlify/functions/metacritic-proxy?game=${encodeURIComponent(gameName)}`;

		const response = await fetch(proxyUrl, {
			headers: {
				Accept: "text/html",
			},
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const html = await response.text();

		return parseScores(html, gameName);
	} catch (error) {
		console.error(`Error fetching Metacritic score for "${gameName}":`, error);
		return { score: null, isTbd: false };
	}
};

const unavailable = { score: null, isTbd: false };

function parseScores(html, gameName) {
	const doc = new DOMParser().parseFromString(html, "text/html");
	const results = doc.querySelector(
		".c-search-results, .c-pageSiteSearch-results",
	);
	const query = normalizeString(gameName);
	if (!results || !query) return unavailable;

	// Only fall back to a single recognizable edition. A sequel or a
	// different release year must never win just by appearing first.
	const editions = [];
	for (const link of results.querySelectorAll('a[href*="/game/"]')) {
		const title = link.querySelector("[class*='search-item__title']") ?? link;
		const name = normalizeString(title.textContent);
		if (name === query) return readScore(link, results);
		if (
			name.startsWith(query + " ") &&
			/^(deluxe|ultimate|definitive|standard|complete|game of the year) edition$/.test(
				name.slice(query.length + 1),
			)
		) {
			editions.push(link);
		}
	}
	return editions.length === 1 ? readScore(editions[0], results) : unavailable;
}

function readScore(link, results) {
	const card =
		link.closest(
			'[data-testid="search-item"], .search-item, .c-search-item, [class*="c-productCard"], [class*="product_item"], .search-result',
		) ?? link.closest("div");
	if (!card || card === results || !results.contains(card)) return unavailable;

	if (
		card.querySelectorAll('a[href*="/game/"]').length > 1 &&
		!card.matches(".c-search-item, [data-testid='search-item']")
	)
		return unavailable;
	const scoreElement = card.querySelector(
		'.c-search-item__score span, .c-siteReviewScore, [data-testid="product-metascore"], [data-type="metascore"], [class*="metascore"]',
	);
	const label = card.querySelector(
		'[title*="Metascore" i], [aria-label*="Metascore" i]',
	);
	const values = [
		scoreElement?.textContent.trim(),
		label?.getAttribute("title"),
		label?.getAttribute("aria-label"),
	];
	for (const value of values) {
		const match = value?.match(/^(?:metascore\s+)?(100|\d{1,2}|tbd)$/i);
		if (match) {
			return match[1].toLowerCase() === "tbd"
				? { score: null, isTbd: true }
				: { score: Number(match[1]), isTbd: false };
		}
	}
	return unavailable;
}
