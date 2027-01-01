import { emptyDraft, loadDraft, saveDraft } from "../utils/draft";
import { useState, useEffect } from "react";
import styled from "styled-components";
import {
	generateBoardId,
	progressId,
	createShareUrl,
	loadBoards,
	saveBoards,
	deleteBoardProgress,
} from "../utils/boardUtils";
import PageHeader from "../components/PageHeader";
import Notification from "../components/Notification";
import BoardItemComponent from "../components/BoardItem";

const Args = styled.textarea``;

const BoardHistory = styled.div`
	margin-top: 2rem;
	border-top: 1px solid var(--border-primary);
	padding-top: 2rem;
`;

function drawItems(pool) {
	const items = [...pool];
	for (let i = 0; i < 24; i++) {
		const j = i + Math.floor(Math.random() * (items.length - i));
		[items[i], items[j]] = [items[j], items[i]];
	}
	return items.slice(0, 24);
}

function GeneratorPage() {
	const [draft, setDraft] = useState(loadDraft);
	const { args, name, quantity, freeSpaceText } = draft;
	const updateDraft = (changes) =>
		setDraft((current) => ({ ...current, ...changes }));
	useEffect(() => {
		saveDraft(draft);
	}, [draft]);
	const [boards, setBoards] = useState(loadBoards);
	const [editingId, setEditingId] = useState(null);
	const [editingName, setEditingName] = useState("");
	const [notification, setNotification] = useState(null);

	useEffect(() => {
		saveBoards(boards);
	}, [boards]);

	const handleGenerateBoard = () => {
		const centre = freeSpaceText.trim() || "Free space";
		const key = (text) => text.normalize().toLowerCase().replace(/\s+/g, " ");
		const seen = new Set([key(centre)]);
		const pool = [];
		for (const line of args.split("\n")) {
			const item = line.trim();
			if (!item || seen.has(key(item))) continue;
			seen.add(key(item));
			pool.push(item);
		}
		if (pool.length < 24) {
			setNotification({
				message: "You need at least 24 distinct items besides the free space",
				type: "error",
			});
			setTimeout(() => setNotification(null), 3000);
			return;
		}

		const baseName = name.trim() || "Board";
		const newBoards = [];

		const prefix = baseName + " ";
		const highest = boards.reduce((max, board) => {
			if (!board.name?.startsWith(prefix)) return max;
			const suffix = board.name.slice(prefix.length);
			return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
		}, 0);

		for (let i = 0; i < quantity; i++) {
			const boardName = prefix + (highest + i + 1);
			const boardId = generateBoardId();
			const items = drawItems(pool);
			const newBoard = {
				id: boardId,
				name: boardName,
				items,
				freeSpaceText: centre,
				createdAt: new Date().toISOString(),
				shareUrl: createShareUrl(items, boardName, centre, boardId),
			};
			newBoards.push(newBoard);
		}

		setBoards([...newBoards, ...boards]);
	};

	const handleDeleteBoard = (boardId) => {
		const removed = boards.find((board) => board.id === boardId);
		const remaining = boards.filter((board) => board.id !== boardId);
		setBoards(remaining);
		const key = progressId(removed);
		if (!remaining.some((board) => progressId(board) === key))
			deleteBoardProgress(key);
	};

	const handleRenameBoard = (boardId, currentName) => {
		setEditingId(boardId);
		setEditingName(currentName);
	};

	const handleSaveRename = (boardId) => {
		if (editingName.trim()) {
			setBoards(
				boards.map((b) =>
					b.id === boardId
						? {
								...b,
								name: editingName.trim(),
								shareUrl: createShareUrl(
									b.items,
									editingName.trim(),
									b.freeSpaceText,
									b.id,
								),
							}
						: b,
				),
			);
		}
		setEditingId(null);
		setEditingName("");
	};

	const handleCancelRename = () => {
		setEditingId(null);
		setEditingName("");
	};

	return (
		<div className="App">
			<Notification message={notification?.message} type={notification?.type} />
			<PageHeader title="Bingo Generator" />
			<div className="input-section">
				<h2 style={{ margin: 0 }}>Create Bingo Boards</h2>
				<div>
					<label
						htmlFor="board-name"
						style={{
							display: "block",
							marginBottom: "0.5rem",
							fontWeight: "600",
						}}
					>
						Board Name:
					</label>
					<input
						id="board-name"
						type="text"
						className="game-input"
						value={name}
						onChange={(event) => updateDraft({ name: event.target.value })}
						placeholder="Board"
						style={{ width: "100%" }}
					/>
				</div>
				<div style={{ display: "flex", gap: "1rem" }}>
					<div style={{ flex: 1 }}>
						<label
							htmlFor="quantity"
							style={{
								display: "block",
								marginBottom: "0.5rem",
								fontWeight: "600",
							}}
						>
							Quantity:
						</label>
						<input
							id="quantity"
							type="number"
							min="1"
							max="10"
							className="game-input"
							value={quantity}
							onChange={(event) =>
								updateDraft({
									quantity: Math.min(
										10,
										Math.max(1, parseInt(event.target.value) || 1),
									),
								})
							}
							style={{ width: "100%" }}
						/>
					</div>
				</div>
				<div style={{ display: "flex", gap: "1rem" }}>
					<div style={{ flex: 1 }}>
						<label
							htmlFor="free-space"
							style={{
								display: "block",
								marginBottom: "0.5rem",
								fontWeight: "600",
							}}
						>
							Free Space Text:
						</label>
						<input
							id="free-space"
							type="text"
							className="game-input"
							value={freeSpaceText}
							onChange={(event) =>
								updateDraft({ freeSpaceText: event.target.value })
							}
							placeholder="Free space"
							style={{ width: "100%" }}
						/>
					</div>
				</div>
				<div>
					<label
						htmlFor="args"
						style={{
							display: "block",
							marginBottom: "0.5rem",
							fontWeight: "600",
						}}
					>
						Bingo Items:
					</label>
					<Args
						id="args"
						className="game-input"
						value={args}
						onChange={(event) => updateDraft({ args: event.target.value })}
						placeholder="Enter newline separated values"
					></Args>
				</div>
				<div className="button-container">
					<button className="btn btn-primary" onClick={handleGenerateBoard}>
						Generate Board
					</button>
					<button
						className="btn btn-secondary"
						onClick={() => setDraft(emptyDraft)}
					>
						Clear Draft
					</button>
				</div>
			</div>

			{boards.length > 0 && (
				<BoardHistory>
					<h2>Recent Boards</h2>
					{boards.map((board) => (
						<BoardItemComponent
							key={board.id}
							board={board}
							isEditing={editingId === board.id}
							editingName={editingName}
							onEditChange={setEditingName}
							onEditSave={handleSaveRename}
							onEditCancel={handleCancelRename}
							onRename={handleRenameBoard}
							onDelete={handleDeleteBoard}
						/>
					))}
				</BoardHistory>
			)}
		</div>
	);
}

export default GeneratorPage;
