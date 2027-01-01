import { defaults } from "./filters";
import { useState, useEffect } from "react";
import { initializeTheme } from "shared-utils";
import { regions } from "./regions";
import { loadPage, mergeEntries } from "./sales";
import GameEntry from "./GameEntry";
import "./App.css";

function Sales({ region, filters }) {
	const [page, setPage] = useState(0);
	const [attempt, setAttempt] = useState(0);
	const [sales, setSales] = useState({ entries: [], skipped: 0 });
	const [status, setStatus] = useState("loading");
	const { currency, available } = regions[region];

	useEffect(() => {
		if (!available) return;
		let current = true;
		loadPage(region, page, filters)
			.then((result) => {
				if (!current) return;
				setSales((previous) => ({
					entries: mergeEntries(previous.entries, result.entries),
					skipped: previous.skipped + result.skipped,
					more: result.more,
					total: result.total,
				}));
				setStatus("ready");
			})
			.catch(() => {
				if (current) setStatus("error");
			});
		return () => {
			current = false;
		};
	}, [available, region, page, attempt, filters]);

	const money = new Intl.NumberFormat(currency === "GBP" ? "en-GB" : "en-US", {
		style: "currency",
		currency,
	});
	return (
		<>
			{region === "Europe" && <p>UK store · Discounted games</p>}
			{region === "USA" && (
				<p>
					{!available && "US prices are unavailable here. "}
					<a href="https://www.nintendo.com/us/store/sales-and-deals/">
						See Nintendo US deals
					</a>
				</p>
			)}
			{sales.total > 0 && (
				<p aria-live="polite">
					Showing {sales.entries.length} of {sales.total} deals
				</p>
			)}
			{sales.entries.length > 0 && (
				<table>
					<thead>
						<tr>
							<th>Title</th>
							<th>Sale Price</th>
							<th>Normal Price</th>
							<th>Discount</th>
						</tr>
					</thead>
					<tbody>
						{sales.entries.map((entry) => (
							<GameEntry
								key={entry.id ?? entry.title}
								entry={entry}
								money={money}
							/>
						))}
					</tbody>
				</table>
			)}
			{sales.skipped > 0 && (
				<p>Some deals had incomplete prices and were omitted.</p>
			)}
			{available && status === "loading" && <p role="status">Loading deals…</p>}
			{status === "error" && (
				<div role="alert">
					Could not load {region} deals.{" "}
					<button
						className="btn btn-secondary"
						onClick={() => {
							setStatus("loading");
							setAttempt(attempt + 1);
						}}
					>
						Retry
					</button>
				</div>
			)}
			{status === "ready" && !sales.entries.length && (
				<p role="status">No deals found.</p>
			)}
			{status === "ready" && sales.more && (
				<button
					className="btn btn-secondary"
					onClick={() => {
						setStatus("loading");
						setPage(page + 1);
					}}
				>
					Load more
				</button>
			)}
		</>
	);
}

export default function App() {
	const [region, setRegion] = useState("Europe");
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState(defaults);
	useEffect(initializeTheme, []);
	return (
		<div className="App">
			<button
				className="theme-toggle"
				id="themeToggle"
				aria-label="Toggle dark mode"
			/>
			<header className="App-header">Switch sales</header>
			<select
				aria-label="Region"
				value={region}
				onChange={(event) => setRegion(event.target.value)}
			>
				{Object.keys(regions).map((name) => (
					<option key={name}>{name}</option>
				))}
			</select>
			{region === "Europe" && (
				<>
					<form
						className="title-search"
						role="search"
						onSubmit={(event) => {
							event.preventDefault();
							setFilters({ ...filters, search: search.trim() });
						}}
					>
						<input
							type="search"
							className="game-input"
							aria-label="Game title"
							placeholder="Search game titles"
							maxLength={100}
							value={search}
							onChange={(event) => setSearch(event.target.value)}
						/>
						<button className="btn btn-primary" type="submit">
							Search
						</button>
						{filters.search && (
							<button
								type="button"
								className="btn btn-secondary"
								onClick={() => {
									setSearch("");
									setFilters({ ...filters, search: "" });
								}}
							>
								Clear search
							</button>
						)}
					</form>
					<div className="filters">
						<label>
							Platform
							<select
								value={filters.platform}
								onChange={(event) =>
									setFilters({ ...filters, platform: event.target.value })
								}
							>
								{["Switch", "Switch 2", "Both"].map((name) => (
									<option key={name}>{name}</option>
								))}
							</select>
						</label>
						<label>
							Sale price
							<select
								value={filters.limit}
								onChange={(event) =>
									setFilters({ ...filters, limit: Number(event.target.value) })
								}
							>
								<option value="0">Any price</option>
								{[2, 5, 10, 15, 20, 30, 50].map((limit) => (
									<option key={limit} value={limit}>
										Under £{limit}
									</option>
								))}
							</select>
						</label>
						<label>
							Minimum discount
							<select
								value={filters.discount}
								onChange={(event) =>
									setFilters({
										...filters,
										discount: Number(event.target.value),
									})
								}
							>
								<option value="0">Any discount</option>
								{[10, 25, 50, 70, 75, 80, 90].map((percent) => (
									<option key={percent} value={percent}>
										{percent}% or more
									</option>
								))}
							</select>
						</label>
						<label>
							Sort by
							<select
								value={filters.order}
								onChange={(event) =>
									setFilters({ ...filters, order: event.target.value })
								}
							>
								<option value="cheapest">Lowest price</option>
								<option value="priciest">Highest price</option>
								<option value="discount">Biggest discount</option>
							</select>
						</label>
					</div>
				</>
			)}
			<Sales
				key={region + JSON.stringify(filters)}
				region={region}
				filters={region === "Europe" ? filters : undefined}
			/>
		</div>
	);
}
