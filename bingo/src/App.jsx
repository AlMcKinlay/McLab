import { useEffect } from "react";
import "shared-utils/theme-variables.css";
import "shared-utils/shared-styles.css";
import "./App.css";
import { initializeTheme } from "shared-utils";
import { getBoardDataFromUrl } from "./utils/boardUtils";
import GeneratorPage from "./pages/GeneratorPage";
import ViewerPage from "./pages/ViewerPage";

function App() {
	useEffect(() => {
		return initializeTheme();
	}, []);

	const board = getBoardDataFromUrl();

	return board ? <ViewerPage data={board} /> : <GeneratorPage />;
}

export default App;
