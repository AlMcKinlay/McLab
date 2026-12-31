import { useState, useEffect } from "react";
import { scoreDraft } from "./scoring";
import { initializeTheme } from "shared-utils";
import { useDraft } from "./useDraft";
import "shared-utils/theme-variables.css";
import "shared-utils/shared-styles.css";
import "./App.css";

function App() {
	const {
		users,
		setUsers,
		pending,
		invalid,
		openShared,
		viewOnly,
		exitPreview,
		share,
		shareStatus,
	} = useDraft();
	const [results, setResults] = useState(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(
		invalid ? "Shared link data is invalid." : null,
	);
	useEffect(() => {
		const legacy = localStorage.getItem("gameDraftTheme");
		if (legacy && !localStorage.getItem("theme")) {
			localStorage.setItem("theme", legacy);
			localStorage.removeItem("gameDraftTheme");
		}
		return initializeTheme();
	}, []);

	// Add a new user
	const addUser = () => {
		const newUser = {
			id: Date.now(),
			name: "",
			games: ["", "", "", "", ""],
		};
		setUsers([...users, newUser]);
	};

	// Remove a user
	const removeUser = (id) => {
		setUsers(users.filter((u) => u.id !== id));
	};

	// Update user name
	const updateUserName = (id, name) => {
		setUsers(users.map((u) => (u.id === id ? { ...u, name } : u)));
	};

	// Update a game for a user
	const updateUserGame = (userId, gameIndex, gameName) => {
		setUsers(
			users.map((u) => {
				if (u.id === userId) {
					const newGames = [...u.games];
					newGames[gameIndex] = gameName;
					return { ...u, games: newGames };
				}
				return u;
			}),
		);
	};

	// Fetch all scores and calculate results
	const handleCalculateScores = async () => {
		setError(null);
		setLoading(true);

		try {
			const { results, tbdCount, failedCount } = await scoreDraft(users);
			setResults(results);

			// Build error message
			let errorMessage = "";
			if (tbdCount > 0) {
				errorMessage += `${tbdCount} game(s) marked as TBD. `;
			}
			if (failedCount > 0) {
				errorMessage += `${failedCount} game score(s) could not be fetched from Metacritic. `;
			}
			if (errorMessage) {
				setError(errorMessage);
			}
		} catch (err) {
			setError("Error fetching Metacritic scores. Please try again.");
			console.error(err);
		} finally {
			setLoading(false);
		}
	};

	// Check if all fields are filled
	const allFieldsFilled = users.every(
		(u) => u.name.trim() && u.games.every((g) => g.trim()),
	);

	return (
		<div className="app-container">
			<button
				className="theme-toggle"
				id="themeToggle"
				aria-label="Toggle theme"
			/>

			<h1>Game Draft Scorer</h1>

			{!results && (
				<div className="form-section">
					<h2>Enter Players & Games</h2>

					{pending && (
						<div className="share-prompt">
							<p>
								This link contains shared data. You already have saved data.
								What would you like to do?
							</p>
							<div className="share-prompt-actions">
								<button
									onClick={() => openShared(false)}
									className="btn btn-primary"
								>
									Overwrite Saved Data
								</button>
								<button
									onClick={() => openShared(true)}
									className="btn btn-secondary"
								>
									View Without Saving
								</button>
							</div>
						</div>
					)}

					{viewOnly && (
						<div className="share-message">
							Viewing shared data. Your saved data has not been changed.
							<button onClick={exitPreview} className="btn btn-secondary">
								Exit View-Only
							</button>
						</div>
					)}

					{!pending && (
						<>
							{" "}
							<div className="users-list">
								{users.map((user) => (
									<div key={user.id} className="user-card">
										<div className="user-header">
											<input
												type="text"
												placeholder="Player name"
												value={user.name}
												onChange={(e) =>
													updateUserName(user.id, e.target.value)
												}
												readOnly={viewOnly}
												className="user-name-input"
											/>
											<button
												disabled={viewOnly}
												onClick={() => removeUser(user.id)}
												className="remove-btn"
												aria-label="Remove player"
											>
												✕
											</button>
										</div>

										<div className="games-list">
											{user.games.map((game, idx) => (
												<input
													key={idx}
													type="text"
													placeholder={`Game ${idx + 1}`}
													value={game}
													onChange={(e) =>
														updateUserGame(user.id, idx, e.target.value)
													}
													readOnly={viewOnly}
													className="game-input"
												/>
											))}
										</div>
									</div>
								))}
							</div>
							<div className="button-group">
								<button
									disabled={viewOnly}
									onClick={addUser}
									className="btn btn-secondary"
								>
									+ Add Player
								</button>

								<button
									onClick={share}
									disabled={users.length === 0}
									className="btn btn-secondary"
								>
									Share Link
								</button>

								<button
									onClick={handleCalculateScores}
									disabled={!allFieldsFilled || loading || users.length === 0}
									className="btn btn-primary"
								>
									{loading ? "Calculating..." : "Calculate Scores"}
								</button>
							</div>
						</>
					)}
					{shareStatus && (
						<div className="share-message">
							{!shareStatus.copied ? (
								<label>
									Copy this share link{" "}
									<input
										readOnly
										value={shareStatus.url}
										onFocus={(e) => e.target.select()}
									/>
								</label>
							) : (
								"Share link copied to clipboard."
							)}
						</div>
					)}

					{error && <div className="error-message">{error}</div>}
				</div>
			)}

			{results && (
				<div className="results-section">
					<h2>Results</h2>

					{error && <div className="error-message">{error}</div>}

					<div className="results-list">
						{results.map((user) => (
							<div key={user.id} className="result-card">
								<h3 title={user.name}>{user.name}</h3>
								<div className="game-scores">
									{user.games.map((game, idx) => (
										<div key={idx} className="game-score-row">
											<span className="game-name" title={game.name}>
												{game.name}
											</span>
											<span className="game-score">
												{game.displayScore !== undefined
													? game.displayScore
													: game.score}
											</span>
										</div>
									))}
								</div>
								<div className="user-total">
									<strong>Total:</strong>
									<strong className="total-score">{user.totalScore}</strong>
								</div>
							</div>
						))}
					</div>

					<button
						onClick={() => {
							setResults(null);
							setError(null);
						}}
						className="btn btn-secondary"
					>
						← Back to Edit
					</button>
				</div>
			)}
		</div>
	);
}

export default App;
