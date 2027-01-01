import { expect, it } from "vitest";
import { americanPrice, europeanPrice } from "./prices";

const deal = { price_sorting_f: 0.89, price_discount_percentage_f: 82 };

it("uses the original price even when the percentage was rounded", () => {
	expect(europeanPrice({ ...deal, price_regular_f: 4.99 }).original).toBe(4.99);
});

it("estimates missing regular prices to the penny", () => {
	expect(europeanPrice(deal).original).toBe(4.94);
});

it("does not divide by zero for a free game", () => {
	expect(
		europeanPrice({ price_sorting_f: 0, price_discount_percentage_f: 100 })
			.original,
	).toBeNull();
});

it("calculates the US discount from MSRP", () => {
	expect(americanPrice({ salePrice: 5, msrp: 20 }).discount).toBe(75);
});

it.each([0, null, -5, "20"])("rejects invalid MSRP %j", (msrp) => {
	expect(americanPrice({ salePrice: 0, msrp })).toBeNull();
});
