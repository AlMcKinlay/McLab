import { afterEach, describe, expect, it, vi } from "vitest";
import { applyTheme, decodeFromURL, encodeToURL, initializeTheme } from "./utils";

describe("shared links", () => {
	it("reads existing unpadded links", () => {
		expect(decodeFromURL("eyJhIjoxfQ")).toEqual({ a: 1 });
	});

	it("preserves the original Latin-1 encoding for existing links", () => {
		const data = { name: "Pokémon" };
		const link = "eyJuYW1lIjoiUG9r6W1vbiJ9";
		expect(encodeToURL(data)).toBe(link);
		expect(decodeFromURL(link)).toEqual(data);
	});

	it("round-trips emoji, non-Latin scripts and literal escape sequences", () => {
		const data = [{ name: "Zoë 🎮", games: ["東京", "مرحبا", "\\u2603"] }];
		const encoded = encodeToURL(data);
		expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(decodeFromURL(encoded)).toEqual(data);
	});

	it("round-trips nested data without query-string delimiters", () => {
		const data = [{ name: "Pokémon", games: ["???", ">>>", "A&B"] }];
		const encoded = encodeToURL(data);
		expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(decodeFromURL(encoded)).toEqual(data);
	});

	it.each(["!", "bm90IGpzb24", ""])("rejects invalid payload %j", (value) => {
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			expect(decodeFromURL(value)).toBeNull();
		} finally {
			log.mockRestore();
		}
	});
});

describe("theme", () => {
	afterEach(() => {
		document.body.replaceChildren();
		document.documentElement.removeAttribute("data-theme");
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	it.each([true, false])("uses system dark preference %s without a button", (matches) => {
		vi.stubGlobal("matchMedia", () => ({ matches, addEventListener: vi.fn() }));
		initializeTheme();
		expect(document.documentElement.dataset.theme).toBe(matches ? "dark" : "light");
	});

	it("respects a saved preference and persists both toggle directions", () => {
		const button = document.createElement("button");
		button.id = "themeToggle";
		document.body.append(button);
		vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn() }));
		applyTheme("dark");
		initializeTheme();
		expect(button.textContent).toBe("☀️");
		button.click();
		expect(document.documentElement.dataset.theme).toBe("light");
		expect(localStorage.getItem("theme")).toBe("light");
		expect(button.textContent).toBe("🌙");
		button.click();
		expect(localStorage.getItem("theme")).toBe("dark");
	});
});
