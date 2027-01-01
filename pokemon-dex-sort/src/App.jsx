import { useCopy } from "shared-utils/useCopy.js";
import { useEffect, useMemo, useState } from "react";
import "shared-utils/theme-variables.css";
import "shared-utils/shared-styles.css";
import "./App.css";
import { initializeTheme } from "shared-utils";

import {
	getAllPokemon,
	pokemonId,
	pokemonNameKey,
} from "shared-utils/pokemon.js";
import { sortNames } from "./sort";

function App() {
	const [input, setInput] = useState("");
	const [output, setOutput] = useState("");
	const [unknownNames, setUnknownNames] = useState([]);
	const [status, setStatus] = useState({ loading: true, error: null });
	const [nameToDex, setNameToDex] = useState(new Map());

	useEffect(() => {
		initializeTheme();
	}, []);

	useEffect(() => {
		let isMounted = true;

		getAllPokemon()
			.then((pokemon) => {
				if (!isMounted) return;
				setNameToDex(
					new Map(
						pokemon.map((item) => [
							pokemonNameKey(item.name),
							Number(pokemonId(item)),
						]),
					),
				);
				setStatus({ loading: false, error: null });
			})
			.catch(() => {
				if (!isMounted) return;
				setStatus({
					loading: false,
					error: "Could not load Pokémon data. Please refresh and try again.",
				});
			});

		return () => {
			isMounted = false;
		};
	}, []);

	const inputNames = useMemo(
		() =>
			input
				.split("\n")
				.map((name) => name.trim())
				.filter(Boolean),
		[input],
	);

	const handleSort = () => {
		const { output, unknown } = sortNames(inputNames, nameToDex);
		setOutput(output);
		setUnknownNames(unknown);
	};

	const handleClear = () => {
		setInput("");
		setOutput("");
		setUnknownNames([]);
	};

	const [handleCopy, copied] = useCopy(output);

	return (
		<div className="App">
			<button
				className="theme-toggle"
				id="themeToggle"
				aria-label="Toggle dark mode"
			>
				☀️
			</button>
			<header className="App-header">Pokémon Dex Sort</header>

			<main className="main">
				<p className="small">
					Paste Pokémon names (one per line), then sort by National Dex order.
				</p>

				{status.error && <div className="message error">{status.error}</div>}
				{status.loading && !status.error && (
					<div className="message">Loading Pokémon dataset…</div>
				)}

				<div className="input-grid">
					<section className="panel">
						<label htmlFor="pokemon-input">Input Names</label>
						<textarea
							id="pokemon-input"
							className="game-input"
							placeholder="pikachu&#10;bulbasaur&#10;mew"
							value={input}
							onChange={(event) => {setInput(event.target.value); setOutput(""); setUnknownNames([]);}}
						/>
					</section>

					<section className="panel">
						<label htmlFor="pokemon-output">Sorted Output</label>
						<textarea
							id="pokemon-output"
							className="game-input"
							value={output}
							readOnly
							placeholder="name | dex: # | box: #"
						/>
					</section>
				</div>

				<div className="actions">
					<button
						type="button"
						className="btn btn-primary"
						onClick={handleSort}
						disabled={
							status.loading || Boolean(status.error) || !inputNames.length
						}
					>
						Sort by National Dex
					</button>
					<button
						type="button"
						className="btn btn-secondary"
						onClick={handleCopy}
						disabled={!output}
					>
						Copy Output
					</button>
					<button
						type="button"
						className="btn btn-secondary"
						onClick={handleClear}
					>
						Clear
					</button>
				</div>

				{copied !== null && <p role="status">{copied ? "Copied." : "Copy failed. Select the sorted output and copy it manually."}</p>}
				<div className="small">Input entries: {inputNames.length}</div>

				{unknownNames.length > 0 && (
					<div className="message error">
						Unknown names ({unknownNames.length}): {unknownNames.join(", ")}
					</div>
				)}
			</main>
		</div>
	);
}

export default App;
