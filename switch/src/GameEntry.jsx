export default function GameEntry({ entry, money }) {
	return (
		<tr>
			<td>
				{entry.url ? (
					<a href={entry.url} target="_blank" rel="noopener noreferrer">
						{entry.title}
					</a>
				) : (
					entry.title
				)}
				{entry.platform && <small className="platform">{entry.platform}</small>}
			</td>
			<td>{money.format(entry.price)}</td>
			<td>{entry.original === null ? "—" : money.format(entry.original)}</td>
			<td>{Math.round(entry.discount)}%</td>
		</tr>
	);
}
