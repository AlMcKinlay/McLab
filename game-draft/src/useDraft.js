import { useEffect, useState } from "react";
import { decodeFromURL, encodeToURL } from "shared-utils";

const key = "gameDraftData";

function validDraft(value) {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		value.every(
			(player) =>
				(Number.isSafeInteger(player?.id) || typeof player?.id === "string") &&
				typeof player.name === "string" &&
				Array.isArray(player.games) &&
				player.games.length === 5 &&
				player.games.every((game) => typeof game === "string"),
		) &&
		new Set(value.map(({ id }) => String(id))).size === value.length
	);
}

function loadDraft() {
	let saved = [];
	try {
		const parsed = JSON.parse(localStorage.getItem(key));
		if (validDraft(parsed)) saved = parsed;
	} catch {
		// A corrupt local draft must not prevent opening a valid link.
	}
	const data = new URLSearchParams(location.search).get("data");
	if (data === null) return { saved };
	const shared = decodeFromURL(data);
	return validDraft(shared) ? { saved, shared } : { saved, invalid: true };
}

export function useDraft() {
	const [{ saved, shared, invalid }] = useState(loadDraft);
	const [pending, setPending] = useState(Boolean(shared && saved.length));
	const [users, setUsers] = useState(pending ? saved : (shared ?? saved));
	const [viewOnly, setViewOnly] = useState(false);
	const [shareStatus, setShareStatus] = useState(null);

	useEffect(() => {
		const url = new URL(location.href);
		if (url.searchParams.has("data")) {
			url.searchParams.delete("data");
			history.replaceState(history.state, "", url);
		}
	}, []);

	useEffect(() => {
		setShareStatus(null);
		if (viewOnly || pending) return;
		if (users.length) localStorage.setItem(key, JSON.stringify(users));
		else localStorage.removeItem(key);
	}, [users, viewOnly, pending]);

	function openShared(preview) {
		setUsers(shared);
		setViewOnly(preview);
		setPending(false);
	}

	function exitPreview() {
		setUsers(saved);
		setViewOnly(false);
		setShareStatus(null);
	}

	async function share() {
		const url = new URL(location.href);
		url.searchParams.set("data", encodeToURL(users));
		try {
			await navigator.clipboard.writeText(url.href);
			setShareStatus({ copied: true });
		} catch {
			setShareStatus({ copied: false, url: url.href });
		}
	}

	return {
		users,
		setUsers,
		pending,
		invalid,
		openShared,
		viewOnly,
		exitPreview,
		share,
		shareStatus,
	};
}
