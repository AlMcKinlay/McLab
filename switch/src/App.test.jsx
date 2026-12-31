import { expect, it, vi } from "vitest";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import App from "./App";

vi.mock("fetch-jsonp", () => ({ default: () => new Promise(() => {}) }));

it("renders Switch sales", () => {
	vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn() }));
	const div = document.createElement("div");
	const root = createRoot(div);
	try {
		flushSync(() => root.render(<App />));
		expect(div.textContent).toContain("Switch sales");
	} finally {
		root.unmount();
		vi.unstubAllGlobals();
	}
});
