import Boxes from "./Boxes";
import { displayItems } from "../output";
import PokemonCard from "./PokemonCard";

function OutputList({
	selected,
	unselectPokemon,
	groupByBox,
	sortMode,
	regionalDexMap,
}) {
	const regional = sortMode === "regional";
	const items = displayItems(selected, regional ? regionalDexMap : null);
	if (groupByBox) {
		return (
			<Boxes
				items={items}
				regional={regional}
				renderCell={(pokemon) => (
					<button
						key={pokemon.id}
						type="button"
						className="box-cell"
						onClick={() => unselectPokemon(pokemon.id)}
					>
						<PokemonCard
							id={pokemon.id}
							name={pokemon.name}
							displayNumber={pokemon.number}
						/>
					</button>
				)}
			/>
		);
	}

	return (
		<ul className="pokemon-list">
			{items.map((pokemon) => (
				<li
					key={pokemon.id}
					className="pokemon-grid-item"
					onClick={() => unselectPokemon(pokemon.id)}
				>
					<PokemonCard
						id={pokemon.id}
						name={pokemon.name}
						displayNumber={pokemon.number}
					></PokemonCard>
				</li>
			))}
		</ul>
	);
}

export default OutputList;
