import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { loadBoards, STORAGE_KEYS } from "./utils/boardUtils";
import App from "./App";

const items = Array.from({ length: 24 }, (_, i) => "Square " + i);

function open(url = "/bingo/") {
	cleanup();
	history.replaceState(null, "", url);
	render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}

function fill(label, value) {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function click(text) {
	fireEvent.click(screen.getByText(text));
}

afterEach(() => {
	vi.restoreAllMocks();
	cleanup();
	localStorage.clear();
	document.documentElement.removeAttribute("data-theme");
	history.replaceState(null, "", "/");
});

it("requires 24 nonblank entries", () => {
	open();
	fill("Bingo Items:", [...items.slice(1), "  "].join("\n"));
	click("Generate Board");
	expect(screen.getByText(/at least 24/)).toBeTruthy();
	expect(loadBoards()).toEqual([]);
});

it("draws 24 entries without replacement and caps batches at ten", () => {
	open();
	const pool = [...items, "extra"];
	fill("Bingo Items:", pool.join("\n"));
	fill("Quantity:", "11");
	fill("Board Name:", "[Quiz");
	click("Generate Board");
	expect(loadBoards()).toHaveLength(10);
	for (const board of loadBoards()) {
		expect(board.items).toHaveLength(24);
		expect(new Set(board.items).size).toBe(24);
		expect(board.items.every((item) => pool.includes(item))).toBe(true);
	}
	open();
	fill("Bingo Items:", items.join("\n"));
	fill("Board Name:", "[Quiz");
	click("Generate Board");
	expect(loadBoards()[0].name).toBe("[Quiz 11");
});

it("round-trips Unicode, preserves progress after rename and clears it on deletion", () => {
	open();
	fill("Bingo Items:", [...items.slice(1), "雪"].join("\n"));
	fill("Board Name:", "Quiz 🎉");
	fill("Free Space Text:", "⭐");
	click("Generate Board");
	open(screen.getByText("Open").href);
	expect(screen.getByText("Quiz 🎉 1")).toBeTruthy();
	expect(screen.getByText("⭐")).toBeTruthy();
	click("雪");
	open();
	click("Rename");
	fireEvent.change(screen.getByDisplayValue("Quiz 🎉 1"), {
		target: { value: "Renamed" },
	});
	click("Save");
	open(screen.getByText("Open").href);
	expect(screen.getByText("Renamed")).toBeTruthy();
	expect(screen.getByText("雪").getAttribute("aria-pressed")).toBe("true");
	expect(loadBoards()).toHaveLength(1);
	expect(
		Object.keys(localStorage).filter((k) =>
			k.startsWith(STORAGE_KEYS.BOARD_PREFIX),
		),
	).toHaveLength(1);
	open();
	click("Delete");
	expect(loadBoards()).toEqual([]);
	expect(
		Object.keys(localStorage).some((k) =>
			k.startsWith(STORAGE_KEYS.BOARD_PREFIX),
		),
	).toBe(false);
});

it.each([items, { items, name: "Classic", freeSpaceText: "Bonus" }])(
	"opens legacy link %# and restores its original progress key",
	(data) => {
		const key = STORAGE_KEYS.BOARD_PREFIX + btoa(JSON.stringify(items));
		localStorage.setItem(key, JSON.stringify({ 0: true }));
		open("/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify(data))));
		expect(screen.getByText(data.freeSpaceText || "Free space")).toBeTruthy();
		expect(JSON.parse(localStorage.getItem(key))).toEqual({ 0: true });
		click("Clear Checked");
		expect(JSON.parse(localStorage.getItem(key))).toEqual({});
	},
);

it.each([{}, items.slice(1), { items, name: {} }, [...items.slice(1), null]])(
	"rejects malformed board %#",
	(data) => {
		open("/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify(data))));
		expect(screen.getByText(/board link is invalid/)).toBeTruthy();
		expect(screen.getByText("Generate Board")).toBeTruthy();
		expect(loadBoards()).toEqual([]);
	},
);

it("counts the free space, restores a win and resets only the player marks", () => {
	const url =
		"/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify(items)));
	open(url);
	expect(screen.getByText("Free space").disabled).toBe(true);
	for (const index of [0, 6, 17]) click(items[index]);
	expect(screen.queryByRole("status")).toBeNull();
	click(items[23]);
	expect(screen.getByRole("status").textContent).toBe("Bingo!");
	open(url);
	expect(screen.getByRole("status").textContent).toBe("Bingo!");
	click("Clear Checked");
	expect(screen.queryByRole("status")).toBeNull();
	expect(screen.getByText("Free space").disabled).toBe(true);
	expect(screen.getByText(items[0]).disabled).toBe(false);
});

it("offers the board URL when clipboard access is unavailable", async () => {
	open();
	fill("Bingo Items:", items.join("\n"));
	click("Generate Board");
	click("Share");
	const field = await screen.findByLabelText("Copy board link");
	expect(field.value).toBe(screen.getByText("Open").href);
});

it("undoes a win without losing the other marks on reload", () => {
	const url =
		"/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify(items)));
	open(url);
	items.slice(0, 5).forEach(click);
	expect(screen.getByRole("status")).toBeTruthy();
	click(items[1]);
	open(url);
	expect(screen.queryByRole("status")).toBeNull();
	expect(screen.getByText(items[1]).getAttribute("aria-pressed")).toBe("false");
	click(items[1]);
	expect(screen.getByRole("status")).toBeTruthy();
});

it("counts case and whitespace variants and the free space only once", () => {
	open();
	fill("Free Space Text:", "Bonus");
	fill("Bingo Items:", [...items.slice(1), " SQUARE   1 ", "bonus"].join("\n"));
	click("Generate Board");
	expect(screen.getByText(/24 distinct/)).toBeTruthy();
	expect(loadBoards()).toEqual([]);
});

it("isolates identical layouts by ID and shares each board's progress across reloads", () => {
	const link = (id) =>
		"/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify({ id, items })));
	const first = link("board-" + crypto.randomUUID());
	const second = link("board-" + crypto.randomUUID());
	open(first);
	click(items[0]);
	open(second);
	expect(screen.getByText(items[0]).getAttribute("aria-pressed")).toBe("false");
	expect(loadBoards()).toHaveLength(2);
	open(first);
	expect(screen.getByText(items[0]).getAttribute("aria-pressed")).toBe("true");
});

it("highlights both winning lines and removes only the broken one", () => {
	open("/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify(items))));
	[0, 1, 2, 3, 4, 5, 10, 14, 19].forEach((index) => click(items[index]));
	expect(document.querySelectorAll("[data-winning]")).toHaveLength(9);
	click(items[1]);
	expect(document.querySelectorAll("[data-winning]")).toHaveLength(5);
	expect(screen.getByText(items[0]).hasAttribute("data-winning")).toBe(true);
});

it("restores an unfinished draft and clears it independently of history", () => {
	open();
	fill("Bingo Items:", items.join("\n"));
	click("Generate Board");
	fill("Bingo Items:", "one\ntwo");
	fill("Board Name:", "Draft");
	fill("Free Space Text:", "Centre");
	fill("Quantity:", "3");
	open();
	expect(screen.getByLabelText("Bingo Items:").value).toBe("one\ntwo");
	expect(screen.getByLabelText("Board Name:").value).toBe("Draft");
	expect(screen.getByLabelText("Free Space Text:").value).toBe("Centre");
	expect(screen.getByLabelText("Quantity:").value).toBe("3");
	click("Clear Draft");
	open();
	expect(screen.getByLabelText("Bingo Items:").value).toBe("");
	expect(loadBoards()).toHaveLength(1);
});

it("keeps generation usable when browser storage is blocked", async () => {
	vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
		throw new DOMException("Blocked", "SecurityError");
	});
	open();
	await screen.findByRole("alert");
	fill("Bingo Items:", items.join("\n"));
	click("Generate Board");
	expect(screen.getByText("Open")).toBeTruthy();
});

it("continues play after a storage quota failure", async () => {
	vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
		throw new DOMException("Full", "QuotaExceededError");
	});
	open("/bingo/?board=" + encodeURIComponent(btoa(JSON.stringify(items))));
	await screen.findByRole("alert");
	click(items[0]);
	expect(screen.getByText(items[0]).getAttribute("aria-pressed")).toBe("true");
});
