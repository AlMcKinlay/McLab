import { expect, it, vi } from "vitest";
import { getPokedex } from "./getPokemon";

it("bounds concurrent requests and releases slots after errors", async () => {
	let active = 0;
	let peak = 0;
	vi.stubGlobal("fetch", async (url) => {
		peak = Math.max(peak, ++active);
		await Promise.resolve();
		active--;
		return Response.json({}, {status: url.endsWith("/1") ? 503 : 200});
	});
	try {
		const results = await Promise.allSettled(Array.from({length:12}, (_,i) => getPokedex(i)));
		expect(peak).toBe(4);
		expect(results.filter(r => r.status === "fulfilled")).toHaveLength(11);
	} finally {
		vi.unstubAllGlobals();
	}
});
