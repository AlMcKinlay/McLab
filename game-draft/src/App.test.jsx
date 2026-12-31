import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { encodeToURL } from "shared-utils";
import App from "./App";

const saved = [{ id: 1, name: "Jo", games: ["A", "B", "C", "D", "E"] }];
const shared = [{ id: 2, name: "Sam 🎮", games: ["F", "G", "H", "I", "J"] }];

afterEach(() => {
	cleanup();
	localStorage.clear();
	history.replaceState(null, "", "/");
	document.documentElement.removeAttribute("data-theme");
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function openDraft(data) {
	localStorage.setItem("gameDraftData", JSON.stringify(saved));
	history.replaceState(
		null,
		"",
		data ? `/game-draft/?data=${encodeToURL(data)}` : "/game-draft/",
	);
	render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}

function click(name) {
	fireEvent.click(screen.getByRole("button", { name }));
}

function player() {
	return screen.getByPlaceholderText("Player name").value;
}

it("previews a shared draft without replacing the local draft", () => {
	openDraft(shared);
	click("View Without Saving");
	expect(player()).toBe("Sam 🎮");
	expect(JSON.parse(localStorage.getItem("gameDraftData"))).toEqual(saved);
	click("Exit View-Only");
	expect(player()).toBe("Jo");
});

it("persists an explicit overwrite and removes the share parameter", () => {
	openDraft(shared);
	click("Overwrite Saved Data");
	expect(player()).toBe("Sam 🎮");
	expect(location.search).toBe("");
	expect(JSON.parse(localStorage.getItem("gameDraftData"))).toEqual(shared);
	cleanup();
	render(<App />);
	expect(player()).toBe("Sam 🎮");
});

it("restores saved picks and displays partial totals when scores are unavailable", async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.stubGlobal("fetch", async (url) => {
		const title = new URL(url, location.href).searchParams.get("game");
		const score = { A: 90, B: 80, C: 70, D: "TBD", E: "" }[title];
		return new Response(`<section class="c-search-results"><div class="c-search-item">
			<a href="/game/example/">${title}</a><span class="c-siteReviewScore">${score}</span>
		</div></section>`);
	});
	openDraft();
	click("Calculate Scores");
	expect(await screen.findByText("240")).toBeTruthy();
	expect(screen.getByText(/1 game\(s\) marked as TBD/).textContent).toContain(
		"1 game score(s) could not be fetched",
	);
	click(/Back to Edit/);
	expect(screen.getByPlaceholderText("Game 5").value).toBe("E");
});

it("clears the saved draft when the last player is removed", () => {
	openDraft();
	click("Remove player");
	expect(localStorage.getItem("gameDraftData")).toBeNull();
	cleanup();
	render(<App />);
	expect(screen.queryByPlaceholderText("Player name")).toBeNull();
});

it.each([
	{ name: null },
	{ games: ["only one"] },
	{ games: ["A", "B", "C", null, "E"] },
	{ id: null },
])("keeps saved data when a shared player is invalid: %j", (changes) => {
	openDraft([{ ...shared[0], ...changes }]);
	expect(screen.getByText("Shared link data is invalid.")).toBeTruthy();
	expect(player()).toBe("Jo");
	expect(JSON.parse(localStorage.getItem("gameDraftData"))).toEqual(saved);
});

it("offers a usable URL when the clipboard is unavailable", async () => {
	openDraft();
	click("Share Link");
	const field = await screen.findByLabelText("Copy this share link");
	expect(new URL(field.value).searchParams.get("data")).toBe(
		encodeToURL(saved),
	);
});

it("migrates the old theme and toggles once per click", () => {
	localStorage.setItem("gameDraftTheme", "dark");
	openDraft();
	expect(document.documentElement.dataset.theme).toBe("dark");
	click("Toggle theme");
	expect(localStorage.getItem("theme")).toBe("light");
});
