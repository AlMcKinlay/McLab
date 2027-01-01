import { read, write } from "./storage";
const key = "bingo.draft";
export const emptyDraft = {
	args: "",
	name: "",
	quantity: 1,
	freeSpaceText: "Free space",
};

export function loadDraft() {
	try {
		const draft = JSON.parse(read(key));
		if (
			typeof draft?.args === "string" &&
			typeof draft.name === "string" &&
			typeof draft.freeSpaceText === "string" &&
			Number.isInteger(draft.quantity) &&
			draft.quantity >= 1 &&
			draft.quantity <= 10
		)
			return draft;
	} catch {
		// Ignore unreadable drafts.
	}
	return emptyDraft;
}

export function saveDraft(draft) {
	if (draft === emptyDraft) write(key, null);
	else write(key, JSON.stringify(draft));
}
