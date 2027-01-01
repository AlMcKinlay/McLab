import { afterEach, expect, it, vi } from "vitest";
import { getAllPokemon } from "./pokemon";

const results = [{ name: "mew", url: "/pokemon/151/" }];

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	localStorage.clear();
});

it("shares in-flight and fresh data, then falls back offline and retries", async () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	const request = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ results }))
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValueOnce(Response.json({ results }));
	vi.stubGlobal("fetch", request);
	await Promise.all([getAllPokemon(), getAllPokemon()]);
	expect(await getAllPokemon()).toEqual(results);
	expect(request).toHaveBeenCalledTimes(1);
	vi.setSystemTime(Date.now() + 86400001);
	expect(await getAllPokemon()).toEqual(results);
	await getAllPokemon();
	expect(request).toHaveBeenCalledTimes(3);
});

it("follows species pages without adding separate forms", async () => {
	const next = "https://pokeapi.co/api/v2/pokemon-species?offset=1&limit=1";
	const extra = { name: "deoxys", url: "/pokemon-species/386/" };
	const request = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ results, next, count: 2 }))
		.mockResolvedValueOnce(
			Response.json({ results: [extra], next: null, count: 2 }),
		);
	vi.stubGlobal("fetch", request);
	expect(await getAllPokemon()).toEqual([...results, extra]);
	expect(request.mock.calls[0][0]).toContain("/pokemon-species?");
	expect(request.mock.calls[1][0]).toBe(next);
});
