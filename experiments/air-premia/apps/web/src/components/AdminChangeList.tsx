export interface AdminChange {
  key: string;
  label: string;
  before?: string;
  after?: string;
}
export function AdminChangeList({ rows, empty = "바뀐 항목이 없어요." }: { rows: AdminChange[]; empty?: string }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return <dl className="admin-change-list">
    {rows.map((row) => <div key={row.key}>
      <dt>{row.label}</dt>
      <dd>{row.before && <span className="admin-change-before"><small>이전</small> {row.before}</span>}
        {row.before && row.after && <span aria-hidden="true"> → </span>}
        <span className={row.after ? "admin-change-after" : "admin-change-removed"}>
          <small>{row.after ? (row.before ? "변경 후" : "추가") : "삭제"}</small> {row.after}
        </span>
      </dd>
    </div>)}
  </dl>;
}
