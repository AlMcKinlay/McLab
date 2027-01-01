import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { pokemonNameKey } from "shared-utils/pokemon.js";
import App from "./App";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	localStorage.clear();
});

it.each([
	[" Mr.   Mime ", "mr-mime"],
	["Farfetch’d", "farfetchd"],
	["Flabébé", "flabebe"],
	["Nidoran♀", "nidoran-f"],
	["Type: Null", "type-null"],
])("normalizes %s for API lookup", (name, key) => {
	expect(pokemonNameKey(name)).toBe(key);
});

it("uses API identifiers, keeps duplicates stable and separates unknown names", async () => {
	vi.stubGlobal("fetch", async () =>
		Response.json({
			results: [
				{ name: "nidoqueen", url: "/pokemon/31/" },
				{ name: "nidorina", url: "/pokemon/30" },
			],
		}),
	);
	render(<App />);
	const output = screen.getByLabelText("Sorted Output");
	fireEvent.change(screen.getByLabelText("Input Names"), {
		target: { value: "Nidoqueen\n\nNidorina\n Missing \nNIDORINA" },
	});
	await screen.findByText("Input entries: 4");
	fireEvent.click(screen.getByText("Sort by National Dex"));
	expect(output.value).toBe(
		"Nidorina | dex: 30 | box: 1\nNIDORINA | dex: 30 | box: 1\nNidoqueen | dex: 31 | box: 2",
	);
	expect(screen.getByText("Unknown names (1): Missing")).toBeTruthy();
	fireEvent.click(screen.getByText("Copy Output"));
	await screen.findByText(/Copy failed/);
	fireEvent.change(screen.getByLabelText("Input Names"), {target:{value:"new"}});
	expect(screen.getByText("Copy Output").disabled).toBe(true);
	expect(output.value).toBe("");
	fireEvent.click(screen.getByText("Clear"));
	expect(output.value).toBe("");
	expect(screen.queryByText(/Unknown names/)).toBeNull();
});

it.each([503, 200])(
	"disables sorting after an unusable response (%i)",
	async (status) => {
		vi.stubGlobal("fetch", async () => Response.json({}, { status }));
		render(<App />);
		await screen.findByText(/Could not load/);
		fireEvent.change(screen.getByLabelText("Input Names"), {
			target: { value: "mew" },
		});
		expect(screen.getByText("Sort by National Dex").disabled).toBe(true);
	},
);

it("sorts legacy forms alongside species without dropping distinct input lines", async () => {
	vi.stubGlobal("fetch", async () =>
		Response.json({
			results: [{ name: "deoxys", url: "/pokemon-species/386/" }],
		}),
	);
	render(<App />);
	fireEvent.change(screen.getByLabelText("Input Names"), {
		target: { value: "Deoxys Normal\ndeoxys\ndeoxys-speed" },
	});
	await screen.findByText("Input entries: 3");
	fireEvent.click(screen.getByText("Sort by National Dex"));
	expect(screen.getByLabelText("Sorted Output").value).toBe(
		"Deoxys Normal | dex: 386 | box: 13\ndeoxys | dex: 386 | box: 13",
	);
	expect(screen.getByText("Unknown names (1): deoxys-speed")).toBeTruthy();
});
