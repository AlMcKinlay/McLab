import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

beforeEach(() => {
	vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn() }));
});

afterEach(() => {
	cleanup();
	localStorage.clear();
	document.documentElement.removeAttribute("data-theme");
	history.replaceState(null, "", "/");
	vi.unstubAllGlobals();
});

function click(name) {
	fireEvent.click(screen.getByRole("button", { name }));
}

function enter(value) {
	fireEvent.change(screen.getByRole("textbox"), { target: { value } });
}

function start(items) {
	render(<App />);
	enter(items.join("\n"));
	click("Add Items");
	click(/^Start Ranking/);
}

function ranking() {
	return Array.from(document.querySelectorAll(".ranking-name"), (node) => node.textContent);
}

it.each([
	["A", "B", "C", "D"],
	["D", "C", "B", "A"],
	["C", "A", "D", "B"],
])("orders four items starting with %s using at most five comparisons", (...items) => {
	start(items);
	let comparisons = 0;
	while (screen.queryByText("Which is better?")) {
		const choices = screen.getAllByRole("button", { name: /^[A-D]$/ });
		expect(choices).toHaveLength(2);
		const winner = choices.map((button) => button.textContent).sort()[0];
		comparisons += 1;
		expect(comparisons).toBeLessThanOrEqual(5);
		click(winner);
	}
	expect(ranking()).toEqual(["A", "B", "C", "D"]);
	expect(screen.getByText(new RegExp(`Manual comparisons: ${comparisons} of 6`))).toBeTruthy();
});

it("restores a saved ranking and inserts a new item without reordering the original pair", () => {
	start(["C", "A"]);
	click("A");
	cleanup();
	render(<App />);
	click("View");
	expect(ranking()).toEqual(["A", "C"]);
	click("Add More Items");
	enter("B");
	click("Continue Ranking With New Items");
	click("B");
	click("A");
	expect(ranking()).toEqual(["A", "B", "C"]);
	expect(screen.getByText("Saved rankings available: 2")).toBeTruthy();
});

it("opens a shared list and lets the recipient reverse its ranking", () => {
	const share = btoa(JSON.stringify({ items: ["A", "B"] })).replace(/=+$/, "");
	history.replaceState(null, "", "/ranker/?share=" + share);
	render(<App />);
	expect(ranking()).toEqual(["A", "B"]);
	click("Rank This List Myself");
	click("B");
	expect(ranking()).toEqual(["B", "A"]);
});

it("keeps the entry form usable when saved data and the link are malformed", () => {
	localStorage.setItem("ranker.savedResults.v1", "{");
	history.replaceState(null, "", "/ranker/?share=!");
	start(["A", "B"]);
	click("A");
	expect(ranking()).toEqual(["A", "B"]);
});
