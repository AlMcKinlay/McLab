import { config } from "../config.js";
import {
	checkTodayFilled,
	getFirstTrackedYear,
	getLastNDaysStatuses,
	getMonthStatuses,
	getYearStatuses,
	toDateKey,
} from "./notion.js";

// Pushes tracker state to a Home Assistant webhook that feeds trigger-based
// template sensors. Those sensors persist to disk, so unlike states set via
// /api/states they survive a Home Assistant restart. Every push carries every
// year: completed years are fetched from Notion once per bot process and
// cached, so the daily Notion cost stays at the current year only.
const HA_TIMEOUT_MS = 5000;

// One character per day keeps a whole year under 500 bytes, well inside the
// 16KB Home Assistant caps on entity attributes even after many years.
const DAY_CODES = { good: "g", ok: "o", bad: "b", future: "_" };

const pastYears = new Map(); // year -> { months, counts, tracked }

export function isHomeAssistantEnabled() {
	return Boolean(config.homeAssistantWebhookUrl);
}

export function encodeMonth(days) {
	return days
		.map((rating) => {
			if (rating === null) return ".";
			return DAY_CODES[rating] ?? "?";
		})
		.join("");
}

function compactYear(data) {
	return {
		months: data.months.map((month) => encodeMonth(month.days)),
		counts: data.counts,
		tracked: data.tracked,
	};
}

async function getPastYears(firstYear, currentYear) {
	for (let year = firstYear; year < currentYear; year++) {
		if (!pastYears.has(year)) {
			pastYears.set(year, compactYear(await getYearStatuses(year)));
		}
	}
	// A year that has just ended may have been cached while still current
	for (const year of pastYears.keys()) {
		if (year >= currentYear) pastYears.delete(year);
	}
	return pastYears;
}

async function buildPayload() {
	const now = new Date();
	const currentYear = now.getFullYear();
	const [today, lastWeek, month, thisYear, firstYear] = await Promise.all([
		checkTodayFilled(),
		getLastNDaysStatuses(7),
		getMonthStatuses(),
		getYearStatuses(currentYear),
		getFirstTrackedYear(),
	]);
	const past = await getPastYears(Math.min(firstYear, currentYear), currentYear);

	const years = {};
	const counts = {};
	for (const [year, data] of [...past, [currentYear, compactYear(thisYear)]]) {
		years[year] = data.months;
		counts[year] = { ...data.counts, tracked: data.tracked };
	}

	return {
		date: toDateKey(now),
		today: today.filled ? today.currentRating : "unset",
		last_7_days: lastWeek.map((entry) => ({
			date: entry.date.slice(0, 10),
			rating: entry.rating,
		})),
		month: {
			label: month.monthLabel,
			days: month.statuses.map((entry) => entry.rating),
		},
		// Newest first so input_select.set_options lands on the current year
		year_list: Object.keys(years).map(Number).sort((a, b) => b - a),
		years,
		counts,
		updated_at: now.toISOString(),
	};
}

// Never throws; a Home Assistant outage must not affect the chat flow.
export async function syncHomeAssistant() {
	if (!isHomeAssistantEnabled()) return;
	const stamp = () => new Date().toISOString();

	try {
		const payload = await buildPayload();
		const response = await fetch(config.homeAssistantWebhookUrl, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(HA_TIMEOUT_MS),
		});
		if (!response.ok) {
			throw new Error(`Home Assistant webhook returned ${response.status}`);
		}
		console.log(
			`[${stamp()}] 🏠 Home Assistant updated (${payload.year_list.join(", ")})`,
		);
	} catch (error) {
		// fetch wraps network errors as "fetch failed"; the useful part
		// (ENOTFOUND, ECONNREFUSED, certificate errors) lives in cause
		const cause = error.cause
			? ` (${error.cause.code ?? error.cause.message})`
			: "";
		console.error(
			`[${stamp()}] ✗ Home Assistant sync failed: ${error.message}${cause}`,
		);
	}
}
