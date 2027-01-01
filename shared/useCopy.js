import { useState } from "react";

export function useCopy(text) {
	const [result, setResult] = useState(null);
	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			setResult({ text, copied: true });
		} catch {
			setResult({ text, copied: false });
		}
	}
	return [copy, result?.text === text ? result.copied : null];
}
