import { useCallback, useState } from "react";
import { pokemonId } from "shared-utils/pokemon.js";

function mergeSelection(current, additions) {
	const byId = new Map(current.map((item) => [item.id, item]));
	for (const item of additions) {
		const id = pokemonId(item);
		if (id && !byId.has(id)) byId.set(id, { ...item, id });
	}
	return [...byId.values()].sort((a, b) => a.id - b.id);
}

export const useSelected = () => {
	const [selected, setSelected] = useState([]);
	const selectMany = (items) =>
		setSelected((previous) => mergeSelection(previous, items));
	const select = (item) => selectMany([item]);
	const remove = (id) =>
		setSelected((previous) => previous.filter((item) => item.id !== id));
	const clear = () => setSelected([]);
	const replace = useCallback(
		(items) => setSelected(mergeSelection([], items)),
		[],
	);
	return [selected, select, remove, clear, selectMany, replace];
};
