import { encodeToURL, decodeFromURL } from "shared-utils";

// LocalStorage keys
export const STORAGE_KEYS = {
	SAVED_BOARDS: "bingo.savedBoards",
	BOARD_PREFIX: "bingo.board.",
};

export const encodeBoardData = (items, name, freeSpaceText) => {
	const data =
		name || freeSpaceText
			? {
					items,
					...(name && { name }),
					...(freeSpaceText && { freeSpaceText }),
				}
			: items;
	return encodeToURL(data);
};

function validItems(items) {
	return (
		Array.isArray(items) &&
		items.length >= 24 &&
		items.every((item) => typeof item === "string" && item.trim())
	);
}

export const decodeBoardData = (encoded) => {
	const parsed = decodeFromURL(encoded);
	const items = Array.isArray(parsed) ? parsed : parsed?.items;
	if (!validItems(items)) return null;
	const { name = null, freeSpaceText = null } = parsed;
	if (
		(name !== null && typeof name !== "string") ||
		(freeSpaceText !== null && typeof freeSpaceText !== "string")
	)
		return null;
	return { items, name, freeSpaceText };
};

// Existing progress uses padded, standard Base64 of the items alone.
export function progressId(items) {
	const encoded = encodeToURL(items).replace(/-/g, "+").replace(/_/g, "/");
	return encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=");
}

export const generateBoardId = () => {
	return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

export const getBoardDataFromUrl = () => {
	const params = new URLSearchParams(window.location.search);
	const boardData = params.get("board");
	if (boardData) {
		return decodeBoardData(boardData);
	}
	return null;
};

export const createShareUrl = (items, name, freeSpaceText) => {
	const encoded = encodeBoardData(items, name, freeSpaceText);
	const baseUrl = window.location.origin + window.location.pathname;
	return `${baseUrl}?board=${encoded}`;
};

export const loadBoards = () => {
	const saved = localStorage.getItem(STORAGE_KEYS.SAVED_BOARDS);
	if (saved) {
		try {
			const boards = JSON.parse(saved);
			return Array.isArray(boards)
				? boards.filter(
						(board) =>
							board?.id &&
							validItems(board.items) &&
							(board.name == null || typeof board.name === "string"),
					)
				: [];
		} catch (e) {
			console.error("Failed to load saved boards:", e);
			return [];
		}
	}
	return [];
};

export const saveBoards = (boards) => {
	localStorage.setItem(STORAGE_KEYS.SAVED_BOARDS, JSON.stringify(boards));
};

export const loadBoardProgress = (boardId) => {
	const saved = localStorage.getItem(`${STORAGE_KEYS.BOARD_PREFIX}${boardId}`);
	if (saved) {
		try {
			const progress = JSON.parse(saved);
			return progress && typeof progress === "object" ? progress : {};
		} catch (e) {
			console.error("Failed to load board progress:", e);
			return {};
		}
	}
	return {};
};

export const saveBoardProgress = (boardId, progress) => {
	localStorage.setItem(
		`${STORAGE_KEYS.BOARD_PREFIX}${boardId}`,
		JSON.stringify(progress),
	);
};

export const deleteBoardProgress = (boardId) => {
	localStorage.removeItem(`${STORAGE_KEYS.BOARD_PREFIX}${boardId}`);
};

export const addBoardToHistory = (board) => {
	const boards = loadBoards();
	const boardExists = boards.some(
		(b) => JSON.stringify(b.items) === JSON.stringify(board.items),
	);

	if (!boardExists) {
		boards.unshift(board);
		saveBoards(boards);
	}
};
