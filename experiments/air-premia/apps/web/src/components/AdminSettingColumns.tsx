import type { ReactNode } from "react";

export function AdminSettingHead({ labels = ["항목", "현재 값", "변경"] }: { labels?: [string, string, string] }) {
  return <div className="admin-setting-line admin-setting-column-head" aria-hidden="true">
    {labels.map((label) => <span key={label}>{label}</span>)}
  </div>;
}

export function AdminSettingLine({ label, value, action }: { label: ReactNode; value: ReactNode; action?: ReactNode }) {
  return <div className="admin-setting-line"><strong>{label}</strong><span>{value}</span>
    <div className="admin-setting-action">{action || <span aria-hidden="true">—</span>}</div>
  </div>;
}
