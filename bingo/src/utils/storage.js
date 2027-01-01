// Never overwrite a key we couldn't read with an empty initial state.
const unreadable = new Set();
export const STORAGE_ERROR = "bingo:storage-error";

function warn() {
	// Initial reads can happen during render, before the app subscribes.
	queueMicrotask(() => window.dispatchEvent(new Event(STORAGE_ERROR)));
}

export function read(key) {
	try {
		const raw = localStorage.getItem(key);
		unreadable.delete(key);
		return raw;
	} catch {
		unreadable.add(key);
		warn();
		return null;
	}
}

export function write(key, value) {
	if (unreadable.has(key)) return;
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		warn();
	}
}
