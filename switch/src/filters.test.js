import { expect, it } from "vitest";
import { defaults, europeanQuery } from "./filters";

it("excludes Switch 2 editions from the original Switch catalogue", () => {
	expect(europeanQuery().fq).toContain("-system_type:nintendoswitch2");
	expect(europeanQuery({ ...defaults, platform: "Switch 2" }).fq).toContain(
		"AND system_type:nintendoswitch2",
	);
	expect(europeanQuery({ ...defaults, platform: "Both" }).fq).not.toContain(
		"nintendoswitch2",
	);
});

it("applies strict price caps and inclusive minimum discounts", () => {
	expect(europeanQuery().fq).toContain("price_sorting_f:[0 TO 4.99]");
	const { fq } = europeanQuery({ ...defaults, limit: 10, discount: 50 });
	expect(fq).toContain("price_sorting_f:[0 TO 9.99]");
	expect(fq).toContain("price_discount_percentage_f:[50 TO 100]");
	expect(europeanQuery({ ...defaults, limit: 0 }).fq).toContain(
		"price_sorting_f:[0 TO *]",
	);
});

it.each([
	["cheapest", "price_sorting_f asc"],
	["priciest", "price_sorting_f desc"],
	["discount", "price_discount_percentage_f desc,price_sorting_f asc"],
])("uses stable server-side ordering for %s", (order, sort) => {
	expect(europeanQuery({ ...defaults, order }).sort).toBe(sort + ",fs_id asc");
});

it("keeps punctuation out of the query and matches all title fragments", () => {
	const { fq } = europeanQuery({ ...defaults, search: "Farm: (Tycoon!)" });
	expect(fq).toContain("title:*farm* AND title:*tycoon*");
});
