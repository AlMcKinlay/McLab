import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { loadPage } from "./sales";
import { regions } from "./regions";
import App from "./App";

vi.mock("./sales", async (importOriginal) => ({
	...(await importOriginal()),
	loadPage: vi.fn(),
}));

const configured = regions.USA.available;
const deal = {
	id: "1",
	title: "Example",
	price: 1.25,
	original: 5,
	discount: 75,
};
const page = { entries: [deal], more: false, skipped: 0 };

afterEach(() => {
	cleanup();
	regions.USA.available = configured;
	loadPage.mockReset();
});

it("shows an empty result once without a fetch loop", async () => {
	loadPage.mockResolvedValue({ ...page, entries: [] });
	render(<App />);
	expect(await screen.findByText("No deals found.")).toBeTruthy();
	expect(loadPage).toHaveBeenCalledTimes(1);
});

it("keeps loaded prices and retries just the failed page", async () => {
	loadPage
		.mockResolvedValueOnce({ ...page, more: true })
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValueOnce({
			...page,
			entries: [{ ...deal, id: "2", title: "Next" }],
		});
	render(<App />);
	expect(screen.getByText("Loading deals…")).toBeTruthy();
	fireEvent.click(await screen.findByText("Load more"));
	await screen.findByRole("alert");
	expect(screen.getByText("£1.25")).toBeTruthy();
	fireEvent.click(screen.getByText("Retry"));
	await screen.findByText("Next");
	expect(loadPage.mock.calls.map((call) => call.slice(0, 2))).toEqual([
		["Europe", 0],
		["Europe", 1],
		["Europe", 1],
	]);
	expect(screen.queryByText("Load more")).toBeNull();
});

it("ignores late European responses after switching to US deals", async () => {
	regions.USA.available = true;
	const pending = Promise.withResolvers();
	loadPage.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(page);
	render(<App />);
	fireEvent.change(screen.getByLabelText("Region"), {
		target: { value: "USA" },
	});
	await screen.findByText("$1.25");
	await act(async () => pending.resolve({ ...page, entries: [] }));
	expect(screen.getByText("$1.25")).toBeTruthy();
});

it("offers the US store without sending an unconfigured request", async () => {
	regions.USA.available = false;
	loadPage.mockResolvedValue(page);
	render(<App />);
	await screen.findByText("Example");
	fireEvent.change(screen.getByLabelText("Region"), {
		target: { value: "USA" },
	});
	expect(screen.getByRole("link").href).toBe(
		"https://www.nintendo.com/us/store/sales-and-deals/",
	);
	expect(screen.queryByText("Loading deals…")).toBeNull();
	expect(loadPage).toHaveBeenCalledTimes(1);
});

it("resets pagination and deal counts when switching platforms", async () => {
	loadPage
		.mockResolvedValueOnce({ ...page, more: true, total: 51 })
		.mockResolvedValueOnce(page)
		.mockResolvedValueOnce({ ...page, total: 1 });
	render(<App />);
	fireEvent.click(await screen.findByText("Load more"));
	await screen.findByText("Example");
	fireEvent.change(screen.getByLabelText("Platform"), {
		target: { value: "Switch 2" },
	});
	await screen.findByText("Showing 1 of 1 deals");
	expect(loadPage).toHaveBeenLastCalledWith(
		"Europe",
		0,
		expect.objectContaining({ platform: "Switch 2" }),
	);
});

it("submits and clears title searches without losing other filters", async () => {
	loadPage.mockResolvedValue(page);
	render(<App />);
	await screen.findByText("Example");
	fireEvent.change(screen.getByLabelText("Sale price"), {
		target: { value: "10" },
	});
	fireEvent.change(screen.getByLabelText("Minimum discount"), {
		target: { value: "50" },
	});
	fireEvent.change(screen.getByLabelText("Sort by"), {
		target: { value: "discount" },
	});
	const calls = loadPage.mock.calls.length;
	fireEvent.change(screen.getByLabelText("Game title"), {
		target: { value: "Farm" },
	});
	expect(loadPage.mock.calls).toHaveLength(calls);
	fireEvent.click(screen.getByText("Search"));
	await screen.findByText("Example");
	expect(loadPage).toHaveBeenLastCalledWith(
		"Europe",
		0,
		expect.objectContaining({
			limit: 10,
			discount: 50,
			order: "discount",
			search: "Farm",
		}),
	);
	fireEvent.click(screen.getByText("Clear search"));
	await screen.findByText("Example");
	expect(loadPage).toHaveBeenLastCalledWith(
		"Europe",
		0,
		expect.objectContaining({ limit: 10, search: "" }),
	);
});
