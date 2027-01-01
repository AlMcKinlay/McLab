import { useCopy } from "shared-utils/useCopy.js";
import { formatOutput } from "../output";
import { useState } from "react";

function OutputSettings({
	clear,
	selected,
	onSaveList,
	defaultSaveName,
	groupByBox,
	onToggleGroupByBox,
	sortMode,
	onSortModeChange,
	hasRegionalDex,
	regionalDexMap,
}) {
	const [isNamingList, setIsNamingList] = useState(false);
	const [listNameDraft, setListNameDraft] = useState(defaultSaveName || "");

	const startNamingList = () => {
		setListNameDraft(defaultSaveName || "");
		setIsNamingList(true);
	};

	const cancelNamingList = () => {
		setIsNamingList(false);
		setListNameDraft(defaultSaveName || "");
	};

	const saveListWithName = () => {
		onSaveList(listNameDraft);
		setIsNamingList(false);
	};

	const text = formatOutput(selected, groupByBox, sortMode === "regional" ? regionalDexMap : null);
	const [copyToClipboard, copied] = useCopy(text);

	return (
		<>
			<div className="filter-control">
				<label htmlFor="output-sort">Sort output:</label>
				<select
					id="output-sort"
					className="game-input"
					value={sortMode}
					onChange={(event) => onSortModeChange(event.target.value)}
				>
					<option value="national">National dex</option>
					<option value="regional" disabled={!hasRegionalDex}>
						Regional dex
					</option>
				</select>
			</div>
			<label className="box-toggle-label">
				<input
					type="checkbox"
					checked={groupByBox}
					onChange={onToggleGroupByBox}
				/>
				Group by box
			</label>
			<button className="btn btn-primary" onClick={clear}>
				Clear
			</button>
			<button className="btn btn-secondary" disabled={!text} onClick={copyToClipboard}>
				Copy
			</button>
			{copied === true && <p role="status">Copied.</p>}
			{copied === false && <label>Copy manually<textarea readOnly value={text} onFocus={e => e.target.select()} /></label>}
			{isNamingList ? (
				<div className="saved-inline-edit">
					<input
						type="text"
						className="game-input"
						value={listNameDraft}
						onChange={(event) => setListNameDraft(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								saveListWithName();
							}
							if (event.key === "Escape") {
								cancelNamingList();
							}
						}}
						autoFocus
					/>
					<div className="saved-list-actions">
						<button className="btn btn-primary" onClick={saveListWithName}>
							Save
						</button>
						<button className="btn btn-secondary" onClick={cancelNamingList}>
							Cancel
						</button>
					</div>
				</div>
			) : (
				<button
					className="btn btn-secondary"
					onClick={startNamingList}
					disabled={selected.length === 0}
				>
					Save List
				</button>
			)}
		</>
	);
}

export default OutputSettings;
