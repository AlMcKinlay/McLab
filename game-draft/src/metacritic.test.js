import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchMetacriticScore } from "./metacritic";

beforeEach(() => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function card(title, scoreMarkup) {
	return `<div class="c-search-item">
		<a href="/game/example/"><span class="c-search-item__title">${title}</span></a>
		${scoreMarkup}
	</div>`;
}

it("matches accents and punctuation but skips the wrong release year", async () => {
	const html = `<section class="c-pageSiteSearch-results">
		${card("Pokémon: Red (1996)", '<span class="c-siteReviewScore">91</span>')}
		${card("Pokémon: Red (2026)", '<div class="c-search-item__score"><span>82</span></div>')}
	</section>`;
	fetch.mockResolvedValue(new Response(html));
	expect(await fetchMetacriticScore("pokemon   red 2026")).toEqual({
		score: 82,
		isTbd: false,
	});
});

it.each([
	['<span class="c-siteReviewScore">TBD</span>', null, true],
	['<span aria-label="Metascore 78"></span>', 78, false],
	['<span title="Metascore TBD"></span>', null, true],
	["", null, false],
])("reads legacy score markup %s", async (markup, score, isTbd) => {
	fetch.mockResolvedValue(
		new Response(`<section class="c-search-results">
		${card("Example: Deluxe Edition", markup)}
	</section>`),
	);
	expect(await fetchMetacriticScore("Example")).toEqual({ score, isTbd });
});

it("does not borrow the score of an unrelated game", async () => {
	fetch.mockResolvedValue(
		new Response(`<section class="c-search-results">
		${card("Other", '<span class="c-siteReviewScore">93</span>')}
	</section>`),
	);
	expect(await fetchMetacriticScore("Example")).toEqual({
		score: null,
		isTbd: false,
	});
});

it("handles proxy failure and keeps special characters in the game parameter", async () => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	fetch.mockResolvedValue(new Response(null, { status: 503 }));
	const name = "A & B #2";
	expect(await fetchMetacriticScore(name)).toEqual({
		score: null,
		isTbd: false,
	});
	const url = new URL(fetch.mock.calls[0][0], location.href);
	expect(url.searchParams.get("game")).toBe(name);
});

it("prefers an exact title over earlier sequels and editions", async () => {
	fetch.mockResolvedValue(
		new Response(`<div class="c-search-results">
		${card("Hades II", '<span class="c-siteReviewScore">95</span>')}
		${card("Hades Deluxe Edition", '<span class="c-siteReviewScore">85</span>')}
		${card("Hades", '<span class="c-siteReviewScore">93</span>')}
	</div>`),
	);
	expect(await fetchMetacriticScore("Hades")).toEqual({
		score: 93,
		isTbd: false,
	});
});

it.each([
	["Hades II", '<span class="c-siteReviewScore">95</span>'],
	["Hades", "<span>47</span>"],
	["Hades", '<span class="c-siteReviewScore">101</span>'],
	["Hades", '<span class="c-siteReviewScore">12 reviews</span>'],
])("rejects a wrong title or unreliable score: %s %s", async (name, markup) => {
	fetch.mockResolvedValue(
		new Response(`<div class="c-search-results">${card(name, markup)}</div>`),
	);
	expect(await fetchMetacriticScore("Hades")).toEqual({
		score: null,
		isTbd: false,
	});
});
