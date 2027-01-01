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
