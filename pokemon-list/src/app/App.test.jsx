import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";

const storageKey = "pokemon-list-maker.saved-lists.v1";
const catalog = [
	{ name: "mr-mime", url: "/pokemon/122/" },
	{ name: "mew", url: "/pokemon/151" },
];
beforeEach(() => {
	vi.stubGlobal("fetch", async (url) => {
		if (url.includes("/pokemon-species?"))
			return Response.json({ results: catalog });
		if (url.endsWith("/type"))
			return Response.json({
				results: [{ name: "psychic" }, { name: "fairy" }],
			});
		if (url.includes("/type/")) {
			const members = url.endsWith("fairy") ? catalog.slice(0, 1) : catalog;
			return Response.json({
				pokemon: members.map((pokemon) => ({ pokemon })),
			});
		}
		return Response.json({ results: [] });
	});
});
afterEach(() => {
	cleanup();
	localStorage.clear();
	vi.unstubAllGlobals();
});
function click(name) {
	fireEvent.click(screen.getByRole("button", { name }));
}
function builder() {
	render(<App />);
	click("Create new list");
}

it("intersects types and filters names without auto-selecting the catalogue", async () => {
	builder();
	click("Manual");
	await screen.findByText("mew (151)");
	expect(screen.getByText("Save List").disabled).toBe(true);
	click("psychic");
	click("fairy");
	await screen.findByText("mr-mime (122)");
	expect(screen.queryByText("mew (151)")).toBeNull();
	fireEvent.change(screen.getByPlaceholderText("Name..."), {
		target: { value: "Mr. Mime" },
	});
	click("Select all visible");
	expect(screen.getAllByText("mr-mime (122)")).toHaveLength(2);
	click(/mr-mime/);
	expect(screen.getByText("Save List").disabled).toBe(true);
});

it("imports Dex Sort output, removes duplicates and persists view and progress", async () => {
	builder();
	click("Text");
	const button = screen.getByText("Import names");
	await waitFor(() => expect(button.disabled).toBe(false));
	fireEvent.change(screen.getByRole("textbox"), {
		target: { value: "Mew | dex: 151 | box: 6\nMr. Mime, MEW, unknown" },
	});
	click("Import names");
	expect(screen.getByText(/Not found: unknown/)).toBeTruthy();
	fireEvent.click(screen.getByLabelText("Group by box"));
	click("Save List");
	click("Save");
	const [list] = JSON.parse(localStorage.getItem(storageKey));
	expect(list.boxView).toBe(false);
	expect(list.pokemon.map((item) => item.id)).toEqual(["122", "151"]);
	click(/List 1/);
	click("Select all");
	cleanup();
	render(<App />);
	expect(screen.getByText("2/2 complete")).toBeTruthy();
	click(/List 1/);
	click("Clear all");
	expect(JSON.parse(localStorage.getItem(storageKey))[0].checkedIds).toEqual(
		[],
	);
});

it("ignores malformed saved records", () => {
	localStorage.setItem(storageKey, JSON.stringify([null, { name: "broken" }]));
	render(<App />);
	expect(screen.getByText("No saved lists yet.")).toBeTruthy();
});

it("allows switching back to national order while a game is selected", async () => {
	vi.stubGlobal("fetch", async (url) => {
		if (url.includes("/version?"))
			return Response.json({ results: [{ name: "red", url: "/version/1/" }] });
		if (url.endsWith("/version/red"))
			return Response.json({ version_group: { name: "red-blue" } });
		if (url.endsWith("/version-group/red-blue"))
			return Response.json({ pokedexes: [{ name: "kanto" }] });
		if (url.endsWith("/pokedex/kanto"))
			return Response.json({
				name: "kanto",
				pokemon_entries: [
					{ pokemon_species: { name: "mew" }, entry_number: 1 },
					{ pokemon_species: { name: "mr-mime" }, entry_number: 2 },
				],
			});
		return Response.json({ results: catalog });
	});
	builder();
	await screen.findByText("Red");
	fireEvent.change(screen.getByLabelText("Game:"), {
		target: { value: "red" },
	});
	await screen.findByText("mew (1)");
	fireEvent.change(screen.getByLabelText("Sort output:"), {
		target: { value: "national" },
	});
	expect(screen.getByText("mew (151)")).toBeTruthy();
});

it("shows a catalogue error and blocks import when offline", async () => {
	vi.stubGlobal("fetch", async () => {
		throw new Error("offline");
	});
	builder();
	click("Text");
	await screen.findByText(/Could not load Pokémon data/);
	expect(screen.getByText("Import names").disabled).toBe(true);
});

it("keeps a manual selection when switching tabs or failing to load a game", async () => {
	const fallback = fetch;
	vi.stubGlobal("fetch", async (url) => {
		if (url.includes("/version?"))
			return Response.json({ results: [{ name: "red", url: "/version/1/" }] });
		if (url.endsWith("/version/red"))
			return new Response(null, { status: 503 });
		return fallback(url);
	});
	builder();
	click("Manual");
	fireEvent.click(await screen.findByText("mew (151)"));
	click("Game");
	await screen.findByText("Red");
	expect(screen.getByText("mew (151)")).toBeTruthy();
	const choose = () =>
		fireEvent.change(screen.getByLabelText("Game:"), {
			target: { value: "red" },
		});
	vi.stubGlobal("confirm", () => false);
	choose();
	expect(screen.getByLabelText("Game:").value).toBe("");
	vi.stubGlobal("confirm", () => true);
	choose();
	await screen.findByText(/Could not load the game dex/);
	expect(screen.getByText("mew (151)")).toBeTruthy();
});

it("reopens a saved regional box with its original numbers", () => {
	localStorage.setItem(
		storageKey,
		JSON.stringify([
			{
				id: "test",
				name: "Kanto",
				sortMode: "regional",
				boxView: true,
				pokemon: [
					{ id: "151", name: "mew", number: 1, dexGroupName: "central-kanto" },
				],
			},
		]),
	);
	render(<App />);
	click(/Kanto/);
	expect(screen.getByText("Central Kanto 1")).toBeTruthy();
	expect(screen.getByText("mew (1)")).toBeTruthy();
});

it("imports old form names from both export formats without duplicating species", async () => {
	vi.stubGlobal("fetch", async (url) =>
		Response.json({
			results: url.includes("/pokemon-species?")
				? [{ name: "maushold", url: "/pokemon-species/925/" }]
				: [],
		}),
	);
	builder();
	click("Text");
	await waitFor(() => expect(screen.getByText("Import names").disabled).toBe(false));
	fireEvent.change(screen.getByRole("textbox"), {
		target: {
			value: "maushold-family-of-four (925)\nmaushold-family-of-four | dex: 925 | box: 31\nmaushold",
		},
	});
	click("Import names");
	expect(screen.getByText("Imported 1 Pokémon.")).toBeTruthy();
	expect(screen.getByText("maushold (925)")).toBeTruthy();
});
