export const defaults = { platform: "Switch" };

const platforms = {
	Switch: "system_type:nintendoswitch AND -system_type:nintendoswitch2",
	"Switch 2": "system_type:nintendoswitch2",
	Both: "system_type:nintendoswitch",
};

export function europeanQuery(filters = defaults) {
	const conditions = [
		"type:GAME",
		"price_has_discount_b:true",
		"sorting_title:*",
		platforms[filters.platform],
		"price_lowest_f:[0 TO 4.99]",
	];
	return {
		fq: conditions.join(" AND "),
		sort: "price_sorting_f asc,fs_id asc",
	};
}
