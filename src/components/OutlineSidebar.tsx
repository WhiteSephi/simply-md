import { useEffect, useRef } from 'react';
import { Translations } from '../i18n';
import { HeadingItem } from '../types';

interface OutlineSidebarProps {
  t: Translations;
  headings: HeadingItem[];
  activeIndex?: number | null;
  onSelectHeading: (id: string, index: number) => void;
}

export function OutlineSidebar({
  t,
  headings,
  activeIndex = null,
  onSelectHeading,
}: OutlineSidebarProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeIndex == null || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>('.outline-item.active');
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <aside className="outline-sidebar" aria-label={t.outline.title}>
      <div className="outline-header">{t.outline.title}</div>
      <div ref={listRef} className="outline-list">
        {headings.length === 0 ? (
          <div className="outline-empty">{t.outline.empty}</div>
        ) : (
          headings.map((item, index) => {
            const isActive = activeIndex === index;
            return (
              <button
                key={`${item.id}-${index}`}
                className={`outline-item level-${item.level}${isActive ? ' active' : ''}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onSelectHeading(item.id, index)}
                title={item.text}
              >
                {item.text}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
