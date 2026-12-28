import type { ReactNode } from 'react';

export type TodoViewMode = 'daily' | 'monthly' | 'weekly';

const VIEW_TABS: { mode: TodoViewMode; label: string; icon: ReactNode }[] = [
  {
    mode: 'daily',
    label: '일간',
    icon: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </>
    ),
  },
  {
    mode: 'monthly',
    label: '월간',
    icon: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <rect x="7" y="13" width="3" height="3" rx="0.5" />
        <rect x="14" y="13" width="3" height="3" rx="0.5" />
        <rect x="7" y="17" width="3" height="3" rx="0.5" />
      </>
    ),
  },
  {
    mode: 'weekly',
    label: '주간 요약',
    icon: (
      <>
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <line x1="3" y1="6" x2="3.01" y2="6" />
        <line x1="3" y1="12" x2="3.01" y2="12" />
        <line x1="3" y1="18" x2="3.01" y2="18" />
      </>
    ),
  },
];

interface TodoViewTabsProps {
  viewMode: TodoViewMode;
  onChange: (mode: TodoViewMode) => void;
}

export default function TodoViewTabs({ viewMode, onChange }: TodoViewTabsProps) {
  return (
    <div className="todo-view-tabs">
      {VIEW_TABS.map(({ mode, label, icon }) => (
        <button
          key={mode}
          type="button"
          className={`todo-view-tab ${viewMode === mode ? 'active' : ''}`}
          onClick={() => onChange(mode)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {icon}
          </svg>
          {label}
        </button>
      ))}
    </div>
  );
}
