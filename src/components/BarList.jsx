export default function BarList({ rows, nameHead, valueHead, render = (r) => r.name, empty = 'No data yet' }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.n), 1);
  return (
    <>
      <div className="colHead"><span>{nameHead}</span><span>{valueHead}</span></div>
      <ul className="barList">
        {rows.map((r, i) => (
          <li key={i} className="barRow">
            <span className="fill" style={{ width: `${(r.n / max) * 100}%` }} />
            <span className="name" title={typeof render(r) === 'string' ? render(r) : undefined}>{render(r)}</span>
            <span className="num">{r.n.toLocaleString('en-US')}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
