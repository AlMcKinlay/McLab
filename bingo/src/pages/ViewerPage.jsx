import { useState, useEffect } from "react";
import styled from "styled-components";
import Bingo from "../components/Board";
import {
	progressId,
	loadBoardProgress,
	saveBoardProgress,
	addBoardToHistory,
} from "../utils/boardUtils";
import PageHeader from "../components/PageHeader";

const BingoWrapper = styled.div`
	width: 100%;
	max-width: 900px;
	min-width: 0;
	margin: 2rem auto;
`;

const ViewerContainer = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	box-sizing: border-box;
	padding: clamp(6px, 2vw, 2rem);
	width: 100%;
`;

function ViewerPage({ data }) {
	const { items: boardItems, name: boardName, freeSpaceText } = data;
	const [boardId] = useState(() => progressId(data));
	const [completed, setCompleted] = useState(() => loadBoardProgress(boardId));

	useEffect(() => {
		addBoardToHistory({
			id: boardId,
			name: boardName,
			items: boardItems,
			freeSpaceText,
			createdAt: new Date().toISOString(),
			shareUrl: window.location.href,
		});
	}, [boardId, boardItems, boardName, freeSpaceText]);

	useEffect(() => {
		if (boardId) {
			saveBoardProgress(boardId, completed);
		}
	}, [completed, boardId]);

	const clearChecked = () => {
		setCompleted({});
	};

	return (
		<div className="App">
			<PageHeader title={boardName || "Bingo"} />
			<ViewerContainer>
				<BingoWrapper>
					<Bingo
						args={boardItems}
						completed={completed}
						complete={(index) =>
							setCompleted((previous) => ({
								...previous,
								[index]: !previous[index],
							}))
						}
						clearChecked={clearChecked}
						needMore={false}
						onCreateNew={window.location.pathname}
						freeSpaceText={freeSpaceText || "Free space"}
					></Bingo>
				</BingoWrapper>
			</ViewerContainer>
		</div>
	);
}

export default ViewerPage;
