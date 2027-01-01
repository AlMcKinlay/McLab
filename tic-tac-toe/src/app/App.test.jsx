import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	localStorage.clear();
});

function clickCell(index) {
	fireEvent.click(document.querySelectorAll(".tic-cell")[index]);
}

it("cancels the old timer when resetting during a row clear", () => {
	vi.useFakeTimers();
	render(<App />);
	clickCell(0);
	act(() => vi.advanceTimersByTime(400));
	vi.stubGlobal("confirm", () => true);
	fireEvent.click(screen.getByText("Reset session"));
	clickCell(8);
	act(() => vi.advanceTimersByTime(250));
	clickCell(4);
	expect(screen.getByText("Current player: O")).toBeTruthy();
	act(() => vi.advanceTimersByTime(400));
	clickCell(4);
	expect(screen.getByText("Current player: X")).toBeTruthy();
	expect(screen.getByText("O")).toBeTruthy();
});

it("announces turns and wins and disables every action after a win", () => {
	render(<App />);
	expect(
		screen.getByRole("button", { name: "Row 1, column 1: clear row" }),
	).toBeTruthy();
	fireEvent.click(
		screen.getByRole("button", { name: "Row 2, column 1: empty" }),
	);
	expect(screen.getByRole("status").textContent).toBe("Current player: O");
	expect(
		screen.getByRole("button", { name: "Row 2, column 1: X" }).disabled,
	).toBe(true);
	[1, 4, 2, 5].forEach(clickCell);
	expect(screen.getByRole("status").textContent).toBe("Winner: X");
	expect(document.querySelectorAll(".tic-cell:disabled")).toHaveLength(9);
	vi.stubGlobal("confirm", () => true);
	fireEvent.click(screen.getByText("Reset session"));
	expect(screen.getByRole("status").textContent).toBe("Current player: X");
	expect(screen.getAllByRole("button", { name: /clear row/ })).toHaveLength(2);
});

function reduceMotion() {
	vi.stubGlobal("matchMedia", (query) => ({
		matches: query.includes("reduced-motion"),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	}));
}

it("allows the next turn immediately with reduced motion", () => {
	reduceMotion();
	render(<App />);
	clickCell(0);
	expect(document.querySelector(".bullet-projectile")).toBeNull();
	clickCell(4);
	expect(screen.getByText("O")).toBeTruthy();
});

it("restores a row clear mid-flight as a completed move", () => {
	render(<App />);
	[1, 4, 0].forEach(clickCell);
	cleanup();
	render(<App />);
	expect(screen.getByText("Current player: O")).toBeTruthy();
	expect(screen.getByText("O")).toBeTruthy();
	expect(screen.queryByText("X")).toBeNull();
	expect(
		screen.getByRole("button", { name: "Row 1, column 1: empty" }).disabled,
	).toBe(false);
});

it("rejects an impossible saved sequence", () => {
	localStorage.setItem(
		"tic-tac-toe.session.v1",
		JSON.stringify({ moves: [1, 1] }),
	);
	render(<App />);
	expect(screen.queryByText("X")).toBeNull();
	expect(screen.getByText("Current player: X")).toBeTruthy();
});

it("counts wins once across reloads, alternates starters and confirms a reset", () => {
	render(<App />);
	[3, 1, 4, 2, 5].forEach(clickCell);
	cleanup();
	render(<App />);
	expect(screen.getByText("X wins: 1")).toBeTruthy();
	fireEvent.click(screen.getByText("Rematch"));
	expect(screen.getByText("Current player: O")).toBeTruthy();
	[3, 1, 4, 2, 5].forEach(clickCell);
	expect(screen.getByText("O wins: 1")).toBeTruthy();
	fireEvent.click(screen.getByText("Rematch"));
	expect(screen.getByText("Current player: X")).toBeTruthy();
	vi.stubGlobal(
		"confirm",
		vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true),
	);
	fireEvent.click(screen.getByText("Reset session"));
	expect(screen.getByText("X wins: 1")).toBeTruthy();
	fireEvent.click(screen.getByText("Reset session"));
	expect(screen.getByText("X wins: 0")).toBeTruthy();
	expect(screen.getByText("O wins: 0")).toBeTruthy();
});

it("counts a draw and starts the rematch with O", () => {
	reduceMotion();
	render(<App />);
	[0, 8, 0, 1, 2, 4, 3, 5, 7, 6, 8].forEach(clickCell);
	expect(screen.getByText("Draws: 1")).toBeTruthy();
	fireEvent.click(screen.getByText("Rematch"));
	expect(screen.getByText("Current player: O")).toBeTruthy();
});

it.each([
	[0, 1, 2],
	[8, 7, 6],
])("clears marks in travel order from corner %i", (corner, near, far) => {
	vi.useFakeTimers();
	render(<App />);
	[near, far, corner].forEach(clickCell);
	expect(screen.getByText("X").style.getPropertyValue("--distance")).toBe("1");
	expect(screen.getByText("O").style.getPropertyValue("--distance")).toBe("2");
	act(() => vi.advanceTimersByTime(650));
	expect(document.querySelectorAll(".clearing-mark")).toHaveLength(0);
});
