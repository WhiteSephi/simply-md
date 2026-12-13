import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Translations } from '../i18n';

interface SearchBarProps {
  t: Translations;
  query: string;
  totalMatches: number;
  activeMatch: number;
  onChangeQuery: (value: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

export function SearchBar({
  t,
  query,
  totalMatches,
  activeMatch,
  onChangeQuery,
  onNext,
  onPrev,
  onClose,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) {
        onPrev();
      } else {
        onNext();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  };

  const countLabel =
    query.trim().length === 0
      ? ''
      : totalMatches === 0
        ? t.search.noResults
        : `${activeMatch + 1} / ${totalMatches}`;

  return (
    <div className="search-bar" role="search">
      <input
        ref={inputRef}
        className="search-input"
        type="text"
        value={query}
        onChange={(e) => onChangeQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t.search.placeholder}
      />
      <span className="search-count">{countLabel}</span>
      <button
        className="icon-btn"
        onClick={onPrev}
        disabled={totalMatches === 0}
        title={t.search.prev}
      >
        <ChevronUp size={15} />
      </button>
      <button
        className="icon-btn"
        onClick={onNext}
        disabled={totalMatches === 0}
        title={t.search.next}
      >
        <ChevronDown size={15} />
      </button>
      <button className="icon-btn" onClick={onClose} title={t.search.close}>
        <X size={15} />
      </button>
    </div>
  );
}
