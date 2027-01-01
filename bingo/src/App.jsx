import { STORAGE_ERROR } from "./utils/storage";
import { useEffect, useState, useLayoutEffect } from "react";
import "shared-utils/theme-variables.css";
import "shared-utils/shared-styles.css";
import "./App.css";
import { initializeTheme } from "shared-utils";
import { getBoardDataFromUrl } from "./utils/boardUtils";
import GeneratorPage from "./pages/GeneratorPage";
import ViewerPage from "./pages/ViewerPage";

function App() {
	const [storageError, setStorageError] = useState(false);
	useLayoutEffect(() => {
		const warn = () => setStorageError(true);
		window.addEventListener(STORAGE_ERROR, warn);
		return () => window.removeEventListener(STORAGE_ERROR, warn);
	}, []);
	useEffect(() => {
		return initializeTheme();
	}, []);

	const [board] = useState(getBoardDataFromUrl);

	return (
		<>
			{storageError && (
				<p role="alert">
					Browser storage is unavailable or full. Changes may be lost when you
					leave this page.
				</p>
			)}
			{!board && new URLSearchParams(location.search).has("board") && (
				<p role="alert">
					This board link is invalid or incomplete. Ask for a new link or create
					a board below.
				</p>
			)}
			{board ? <ViewerPage data={board} /> : <GeneratorPage />}
		</>
	);
}

export default App;
