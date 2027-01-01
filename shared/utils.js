/**
 * Shared utility functions for all McLab apps
 * Includes: theme management, URL encoding/decoding
 */

/* ============================================================================
   THEME MANAGEMENT
   ============================================================================ */

function savedPreference() {
	try {
		return localStorage.getItem("theme");
	} catch {
		return null;
	}
}

/**
 * Initialize theme on page load
 * Detects system preference, checks localStorage, applies theme
 */
export function initializeTheme() {
	// Check if user has a saved theme preference
	const savedTheme = savedPreference();

	// Check if system prefers dark mode
	const media = window.matchMedia?.("(prefers-color-scheme: dark)");
	const prefersDark = media?.matches;

	// Determine the initial theme
	const initialTheme = savedTheme || (prefersDark ? "dark" : "light");

	// Apply the theme
	applyTheme(initialTheme);

	// Set up the theme toggle button if it exists
	const themeToggle = document.getElementById("themeToggle");
	if (themeToggle) {
		themeToggle.addEventListener("click", toggleTheme);
	}

	// Listen for system theme changes
	const onChange = (event) => {
		if (!savedPreference()) {
			applyTheme(event.matches ? "dark" : "light");
		}
	};
	media?.addEventListener("change", onChange);
	return () => {
		themeToggle?.removeEventListener("click", toggleTheme);
		media?.removeEventListener("change", onChange);
	};
}

/**
 * Apply theme to the document
 * @param {string} theme - "dark" or "light"
 */
export function applyTheme(theme) {
	document.documentElement.setAttribute("data-theme", theme);
	try {
		localStorage.setItem("theme", theme);
	} catch {
		// The theme still applies for this page when persistence is blocked.
	}

	// Update the toggle button emoji if it exists
	// Show opposite icon: in dark mode, show sun (to switch to light); in light mode, show moon (to switch to dark)
	const themeToggle = document.getElementById("themeToggle");
	if (themeToggle) {
		themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
	}
}

/**
 * Toggle between light and dark theme
 */
export function toggleTheme() {
	const currentTheme =
		document.documentElement.getAttribute("data-theme") || "light";
	const newTheme = currentTheme === "light" ? "dark" : "light";
	applyTheme(newTheme);
}

/* ============================================================================
   URL ENCODING / DECODING
   ============================================================================ */

/**
 * Encode an object to a URL-safe base64 string
 * @param {Object} data - The object to encode
 * @returns {string} URL-safe base64 encoded string
 */
export function encodeToURL(data) {
	// Escape only UTF-16 units outside btoa's byte range. Existing links
	// stay identical and JSON.parse reassembles surrogate pairs for emoji.
	const json = JSON.stringify(data).replace(
		/[\u0100-\uffff]/g,
		(unit) => "\\u" + unit.charCodeAt(0).toString(16).padStart(4, "0"),
	);
	return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/**
 * Decode a URL-safe base64 string back to an object
 * @param {string} encoded - The encoded string to decode
 * @returns {Object|null} The decoded object, or null if decoding fails
 */
export function decodeFromURL(encoded) {
	try {
		// Add back padding and convert from URL-safe to standard base64
		const padding = "=".repeat((4 - (encoded.length % 4)) % 4);
		const standardBase64 = (encoded + padding)
			.replace(/-/g, "+")
			.replace(/_/g, "/");
		const json = atob(standardBase64);
		return JSON.parse(json);
	} catch (error) {
		console.error("Failed to decode URL data:", error);
		return null;
	}
}
