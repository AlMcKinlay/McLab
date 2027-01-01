import { afterEach, expect, it, vi } from "vitest";
import fetchJsonp from "fetch-jsonp";
import { regions } from "./regions";
import { loadPage, mergeEntries } from "./sales";

vi.mock("fetch-jsonp", () => ({ default: vi.fn() }));

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it("requests the next European page and ignores malformed records", async () => {
	fetchJsonp.mockResolvedValueOnce(
		Response.json({
			response: {
				numFound: 100,
				docs: [
					{
						title: "Game",
						fs_id: "7",
						price_sorting_f: 2,
						price_regular_f: 4,
						price_discount_percentage_f: 50,
					},
					{ title: "Missing" },
				],
			},
		}),
	);
	const data = await regions.Europe.load(1);
	expect(data.entries).toHaveLength(1);
	expect(data.skipped).toBe(1);
	expect(data.more).toBe(false);
	const [url, options] = fetchJsonp.mock.calls[0];
	expect(new URL(url).searchParams.get("start")).toBe("50");
	expect(options.jsonpCallback).toBe("json.wrf");
});

it("distinguishes a changed response shape from an empty result", async () => {
	fetchJsonp.mockResolvedValueOnce(Response.json({ response: {} }));
	await expect(regions.Europe.load(0)).rejects.toThrow();
});

it("maps US hits and honors the storefront page limit", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn().mockResolvedValue(
			Response.json({
				results: [
					{
						nbPages: 1,
						nbHits: 200,
						hits: [{ objectID: "us1", title: "Test", msrp: 10, salePrice: 4 }],
					},
				],
			}),
		),
	);
	const result = await regions.USA.load(0);
	expect(result.more).toBe(false);
	expect(result.entries[0]).toMatchObject({
		id: "us1",
		price: 4,
		discount: 60,
	});
});

it("rejects failed US requests", async () => {
	vi.stubGlobal("fetch", async () => new Response(null, { status: 403 }));
	await expect(regions.USA.load(0)).rejects.toThrow();
});

it("shares in-flight requests, evicts failures and refreshes expired pages", async () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	const load = vi
		.spyOn(regions.Europe, "load")
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValue({ entries: [] });
	await expect(loadPage("Europe", 3)).rejects.toThrow("offline");
	await Promise.all([loadPage("Europe", 3), loadPage("Europe", 3)]);
	await loadPage("Europe", 3);
	expect(load).toHaveBeenCalledTimes(2);
	vi.setSystemTime(Date.now() + 300001);
	await loadPage("Europe", 3);
	expect(load).toHaveBeenCalledTimes(3);
});

it("keeps distinct games with the same name and updates overlapping entries", () => {
	const game = { id: "a", title: "Same", price: 4 };
	const updated = { ...game, price: 3 };
	const other = { ...game, id: "b" };
	expect(mergeEntries([game], [updated, other])).toEqual([updated, other]);
});
