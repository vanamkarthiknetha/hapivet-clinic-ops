import type { ReactNode } from "react";

export type TabItem<T extends string> = { id: T; label: string; icon?: string; count?: number; attention?: boolean };
type Props<T extends string> = { tabs: TabItem<T>[]; active: T; onChange: (id: T) => void; small?: boolean };

/** A row of tabs (main tabs, or `small` sub-tabs). A count turns amber when it needs attention. */
export function Tabs<T extends string>({ tabs, active, onChange, small }: Props<T>) {
  return (
    <div className={`tabs ${small ? "sub" : ""}`} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={tab.id === active}
          className={`tab ${tab.id === active ? "active" : ""}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.icon && <span aria-hidden>{tab.icon}</span>}
          {tab.label}
          {tab.count !== undefined && <span className={`count ${tab.attention ? "warn" : ""}`}>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** The top of a tab or section: title and action on the left, a status line on the right, then one line of help. */
export function TabHeader({ title, action, info, intro }: { title?: string; action?: ReactNode; info?: ReactNode; intro: string }) {
  return (
    <>
      <div className="tab-toolbar">
        <div className="toolbar-start">
          {title && <h2 className="section-title">{title}</h2>}
          {action}
        </div>
        <span className="tab-info">{info}</span>
      </div>
      <p className="tab-intro">{intro}</p>
    </>
  );
}
