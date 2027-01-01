import { boxes } from "../output";

export default function Boxes({ items, regional, renderCell }) {
	return (
		<div className="box-list">
			{boxes(items, regional).map((box) => (
				<section className="box-section" key={box.title}>
					<h3 className="box-title">{box.title}</h3>
					<div className="box-grid" role="list">
						{Array.from(
							{ length: Math.ceil(box.items.length / 6) },
							(_, index) => {
								const row = box.items.slice(index * 6, index * 6 + 6);
								return (
									<div className="box-row" key={index}>
										{row.map(renderCell)}
										{Array.from({ length: 6 - row.length }, (_, i) => (
											<div
												key={`empty-${i}`}
												className="box-cell box-cell-empty"
											/>
										))}
									</div>
								);
							},
						)}
					</div>
				</section>
			))}
		</div>
	);
}
