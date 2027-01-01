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
