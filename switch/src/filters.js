export const defaults = {
	platform: "Switch",
	limit: 5,
	discount: 0,
	order: "cheapest",
	search: "",
};

const orders = {
	cheapest: "price_sorting_f asc",
	priciest: "price_sorting_f desc",
	discount: "price_discount_percentage_f desc,price_sorting_f asc",
};

const platforms = {
	Switch: "system_type:nintendoswitch AND -system_type:nintendoswitch2",
	"Switch 2": "system_type:nintendoswitch2",
	Both: "system_type:nintendoswitch",
};

export function europeanQuery(filters = defaults) {
	// Only pass literal words to Solr. Require each word within the title.
	const words = filters.search.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
	const conditions = [
		...words.map((word) => `title:*${word}*`),
		"type:GAME",
		"price_has_discount_b:true",
		"sorting_title:*",
		platforms[filters.platform],
		`price_sorting_f:[0 TO ${filters.limit ? (filters.limit - 0.01).toFixed(2) : "*"}]`,
		`price_discount_percentage_f:[${filters.discount} TO 100]`,
	];
	return {
		fq: conditions.join(" AND "),
		sort: orders[filters.order] + ",fs_id asc",
	};
}
