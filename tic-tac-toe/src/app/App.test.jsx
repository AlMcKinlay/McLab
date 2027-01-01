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
	fireEvent.click(screen.getByText("Reset game"));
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
	fireEvent.click(screen.getByText("Reset game"));
	expect(screen.getByRole("status").textContent).toBe("Current player: X");
	expect(screen.getAllByRole("button", { name: /clear row/ })).toHaveLength(2);
});

function reduceMotion() {
	vi.stubGlobal("matchMedia", query => ({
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
