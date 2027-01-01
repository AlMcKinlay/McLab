import styled, { css } from "styled-components";
import { FREE_SPACE, winningSquares, isMarked } from "../utils/lines";

const marked = css`
	background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' version='1.1' preserveAspectRatio='none' viewBox='0 0 100 100'><path d='M100 0 L0 100 ' stroke='white' stroke-width='3'/><path d='M0 0 L100 100 ' stroke='white' stroke-width='3'/></svg>") !important;
	background-repeat: no-repeat;
	background-position: center center;
	background-size:
		100% 100%,
		auto;
	background-color: var(--color-success) !important;
	color: var(--text-contrast);
	border-color: var(--color-success-hover) !important;
`;

const BingoCard = styled.div`
	display: grid;
	grid-template-columns: repeat(5, minmax(0, 1fr));
	grid-auto-rows: minmax(4rem, auto);
	gap: clamp(3px, 1vw, 12px);
	width: 100%;
	height: 100%;

	& > button {
		font-family: inherit;
		color: inherit;
		display: grid;
		align-items: center;
		justify-items: center;
		overflow: hidden;
		border: 2px solid var(--border-primary);
		border-radius: 6px;
		background: var(--bg-card);
		padding: clamp(3px, 1.5vw, 1rem);
		min-width: 0;
		white-space: normal;
		overflow-wrap: anywhere;
		cursor: pointer;
		transition: all 0.2s;
		font-weight: 600;
		font-size: clamp(0.75rem, 2.4vw, 0.95rem);
		text-align: center;
		word-break: break-word;
		min-height: 80px;
	}

	& > button:not(:disabled):hover {
		border-color: var(--color-info);
		box-shadow: var(--shadow-lg);
		background: var(--bg-secondary);
	}
`;

const Square = styled.button`
	&[data-winning] {
		box-shadow: inset 0 0 0 3px var(--text-contrast);
		outline: 2px solid var(--color-success);
	}
	&:disabled {
		cursor: default;
	}
	&[aria-pressed="true"] {
		${marked}
	}
`;

const BingoPlaceholder = styled.div`
	display: grid;
	justify-items: center;
	align-items: center;
`;

const Wrapper = styled.div`
	display: grid;
`;

function Board({
	args,
	completed,
	complete,
	clearChecked,
	needMore,
	onCreateNew,
	freeSpaceText = "Free space",
}) {
	const winning = winningSquares(completed);
	let entries = [];
	if (args.length >= 24) {
		entries = args.slice(0, 24);
		entries.splice(FREE_SPACE, 0, freeSpaceText);
	}
	return (
		<Wrapper>
			{entries.length > 0 ? (
				<>
					<BingoCard>
						{entries.map((entry, index) => (
							<Square
								key={index}
								type="button"
								data-winning={winning.has(index) || undefined}
								disabled={index === FREE_SPACE}
								aria-pressed={isMarked(completed, index)}
								onClick={() => complete(index)}
							>
								{entry}
							</Square>
						))}
					</BingoCard>
					{winning.size > 0 && <p role="status">Bingo!</p>}
					<div
						style={{
							display: "flex",
							gap: "0.5rem",
							marginTop: "1rem",
							width: "100%",
						}}
					>
						<button
							className="btn btn-secondary"
							onClick={clearChecked}
							style={{ flex: 1 }}
						>
							Clear Checked
						</button>
						{onCreateNew && (
							<a
								href={onCreateNew}
								className="btn btn-secondary"
								style={{ flex: 1, textDecoration: "none", textAlign: "center" }}
							>
								Create New Board
							</a>
						)}
					</div>
				</>
			) : (
				<BingoPlaceholder>
					{needMore ? (
						<div>You need more stuff</div>
					) : (
						<div>Press "Generate" to create</div>
					)}
				</BingoPlaceholder>
			)}
		</Wrapper>
	);
}

export default Board;
