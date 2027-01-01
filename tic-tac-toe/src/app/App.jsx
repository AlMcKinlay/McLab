import {restore, save} from "./session";
import { useEffect, useState } from "react";
import { initializeTheme } from "shared-utils";
import "./App.css";

import { newGame, evaluateBoard, bulletAt, play } from "./game";

const BULLET_DURATION_MS = 650;

function App() {
	const [game, setGame] = useState(restore);
	const [saved, setSaved] = useState(true);
	useEffect(() => { setSaved(save(game)); }, [game]);
	const { board, currentPlayer, projectile } = game;
	const { winner, winningLine, draw: isDraw } = evaluateBoard(board);

	useEffect(initializeTheme, []);
	useEffect(() => {
		if (!projectile) return;
		const timer = setTimeout(() => {
			setGame((previous) => ({ ...previous, projectile: null }));
		}, BULLET_DURATION_MS);
		return () => clearTimeout(timer);
	}, [projectile]);

	const statusMessage = winner
		? `Winner: ${winner}`
		: isDraw
			? "Draw"
			: `Current player: ${currentPlayer}`;

	return (
		<div className="tic-app">
			<button
				className="theme-toggle"
				id="themeToggle"
				aria-label="Toggle dark mode"
			>
				☀️
			</button>
			<header className="tic-header">
				<h1>Tic Tac Toe: Bullet Bill</h1>
				<p className="tic-subtitle">
					Choose a corner with a projectile to clear its row. Each corner works
					once and uses your turn.
				</p>
			</header>

			<main className="tic-main">
				<div className="tic-panel">
					<div className="tic-status" role="status">
						{statusMessage}
					</div>
					<div
						className="tic-board"
						role="group"
						aria-label="Tic tac toe board"
					>
						{board.map((cell, index) => {
							const isWinningCell = winningLine.includes(index);
							const hasBullet = bulletAt(game, index);
							const isDisabled = Boolean(
								cell || winner || isDraw || projectile,
							);
							const triggerCellAction = () => {
								const instant = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
								setGame(previous => {
									const next = play(previous, index);
									return instant ? {...next, projectile:null} : next;
								});
							};

							return (
								<button
									key={index}
									type="button"
									disabled={isDisabled}
									aria-label={`Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}: ${hasBullet ? "clear row" : (cell ?? "empty")}`}
									className={`tic-cell ${isWinningCell ? "winning" : ""} ${isDisabled ? "disabled" : ""}`}
									onClick={triggerCellAction}
								>
									<span>{cell}</span>
									{hasBullet ? (
										<span className={`bullet-corner ${hasBullet.direction}`}>
											<img
												className="bullet-image"
												src={`${import.meta.env.BASE_URL}bullet-bill.png`}
												alt=""
												aria-hidden="true"
											/>
										</span>
									) : null}
								</button>
							);
						})}

						{projectile ? (
							<div
								key={projectile.id}
								className={`bullet-projectile ${projectile.direction}`}
								style={{
									"--bullet-row": projectile.row,
									"--bullet-col": projectile.col,
								}}
							>
								<img
									className="bullet-image"
									src={`${import.meta.env.BASE_URL}bullet-bill.png`}
									alt=""
									aria-hidden="true"
								/>
							</div>
						) : null}
					</div>

					{!saved && <p role="alert">Storage unavailable. Refreshing may lose your game.</p>}
					<div className="tic-actions">
						<button
							type="button"
							className="btn btn-primary"
							onClick={() => setGame(newGame())}
						>
							Reset game
						</button>
					</div>
				</div>
			</main>
		</div>
	);
}

export default App;
