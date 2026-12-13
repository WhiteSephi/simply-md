import { Translations } from '../i18n';
import { HeadingItem } from '../types';

interface OutlineSidebarProps {
  t: Translations;
  headings: HeadingItem[];
  onSelectHeading: (id: string) => void;
}

export function OutlineSidebar({ t, headings, onSelectHeading }: OutlineSidebarProps) {
  return (
    <aside className="outline-sidebar" aria-label={t.outline.title}>
      <div className="outline-header">{t.outline.title}</div>
      <div className="outline-list">
        {headings.length === 0 ? (
          <div className="outline-empty">{t.outline.empty}</div>
        ) : (
          headings.map((item) => (
            <button
              key={item.id}
              className={`outline-item level-${item.level}`}
              onClick={() => onSelectHeading(item.id)}
              title={item.text}
            >
              {item.text}
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
