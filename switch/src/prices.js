export function europeanPrice(game) {
	const price = game.price_sorting_f;
	const discount = game.price_discount_percentage_f;
	if (
		!Number.isFinite(price) ||
		price < 0 ||
		!Number.isFinite(discount) ||
		discount <= 0 ||
		discount > 100
	)
		return null;

	// Reported percentages are rounded, so prefer the actual regular price.
	const original =
		game.price_regular_f ??
		(discount < 100
			? Math.round((price * 10000) / (100 - discount)) / 100
			: null);
	if (original !== null && (!Number.isFinite(original) || original < price))
		return null;
	return {
		platform: game.system_names_txt?.join?.(", "),
		id: game.fs_id ?? game.url,
		title: game.title,
		url: game.url?.startsWith("/en-gb/")
			? "https://www.nintendo.com" + game.url
			: null,
		price,
		original,
		discount,
	};
}

export function americanPrice(game) {
	const { salePrice: price, msrp: original } = game;
	if (
		!Number.isFinite(price) ||
		!Number.isFinite(original) ||
		price < 0 ||
		original <= price
	)
		return null;
	return {
		id: game.objectID,
		title: game.title,
		price,
		original,
		discount: (1 - price / original) * 100,
	};
}
