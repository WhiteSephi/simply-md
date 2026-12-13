export type ViewMode = 'read' | 'wysiwyg' | 'split';

export type ThemeMode = 'system' | 'light' | 'dark';

export type Locale = 'de' | 'en';

export interface HeadingItem {
  id: string;
  text: string;
  level: number;
}

export interface DocumentTab {
  id: string;
  filePath: string | null;
  content: string;
  savedContent: string;
  viewMode: ViewMode;
  hasExternalChange: boolean;
}
