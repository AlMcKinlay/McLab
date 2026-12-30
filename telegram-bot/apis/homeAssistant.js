import { config } from "../config.js";
import {
	checkTodayFilled,
	getFirstTrackedYear,
	getLastNDaysStatuses,
	getMonthStatuses,
	getYearStatuses,
	toDateKey,
} from "./notion.js";

const HA_TIMEOUT_MS = 5000;
const TODAY_WEBHOOK = "nathan_tracker_update";
const YEARS_WEBHOOK = "nathan_tracker_years_update";

export function isHomeAssistantEnabled() {
	return Boolean(config.homeAssistantUrl);
}

async function postWebhook(webhookId, payload) {
	const response = await fetch(
		`${config.homeAssistantUrl}/api/webhook/${webhookId}`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(HA_TIMEOUT_MS),
		},
	);
	if (!response.ok) {
		throw new Error(
			`Home Assistant returned ${response.status} for webhook ${webhookId}`,
		);
	}
}

async function buildYearPayload(year) {
	const data = await getYearStatuses(year);
	return {
		year,
		complete: year < new Date().getFullYear(),
		months: data.months,
		counts: data.counts,
		tracked_days: data.tracked,
		updated_at: new Date().toISOString(),
	};
}

async function pushToday(years) {
	const [today, lastWeek, month] = await Promise.all([
		checkTodayFilled(),
		getLastNDaysStatuses(7),
		getMonthStatuses(),
	]);
	await postWebhook(TODAY_WEBHOOK, {
		state: today.filled ? today.currentRating : "unset",
		attributes: {
			date: toDateKey(new Date()),
			last_7_days: lastWeek.map((entry) => ({
				date: entry.date.slice(0, 10),
				rating: entry.rating,
			})),
			month: {
				label: month.monthLabel,
				days: month.statuses.map((entry) => entry.rating),
			},
			years,
			updated_at: new Date().toISOString(),
		},
	});
}

// pastYears: "skip" after a rating update, "force" at startup.
// Never throws; a Home Assistant outage must not affect the chat flow.
export async function syncHomeAssistant({ pastYears = "skip" } = {}) {
	if (!isHomeAssistantEnabled()) return;
	const stamp = () => new Date().toISOString();

	try {
		const currentYear = new Date().getFullYear();
		const firstYear = await getFirstTrackedYear();
		const years = [];
		for (let year = currentYear; year >= firstYear; year--) years.push(year);

		await pushToday(years);

		const yearsToPush = pastYears === "force" ? years : [currentYear];
		const yearsData = {};
		for (const year of yearsToPush) {
			yearsData[String(year)] = await buildYearPayload(year);
		}

		await postWebhook(YEARS_WEBHOOK, {
			state: String(currentYear),
			years_data: yearsData,
			updated_at: new Date().toISOString(),
		});

		console.log(
			`[${stamp()}] 🏠 Home Assistant updated (${yearsToPush.join(", ")})`,
		);
	} catch (error) {
		console.error(
			`[${stamp()}] ✗ Home Assistant sync failed: ${error.message}`,
		);
	}
}
