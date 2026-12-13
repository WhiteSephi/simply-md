import { useEffect, useRef } from 'react';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/react';
import {
  Bold,
  CheckSquare,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Undo2,
} from 'lucide-react';
import { Markdown } from 'tiptap-markdown';
import { Translations } from '../i18n';

interface WysiwygEditorProps {
  t: Translations;
  markdown: string;
  onChange: (nextMarkdown: string) => void;
}

export function WysiwygEditor({ t, markdown, onChange }: WysiwygEditorProps) {
  const isExternalUpdateRef = useRef(false);
  const lastEmittedRef = useRef(markdown);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Link.configure({
        openOnClick: false,
      }),
      Markdown.configure({
        html: false,
        tightLists: true,
        bulletListMarker: '-',
        transformPastedText: true,
        transformCopiedText: true,
      }),
    ],
    content: markdown,
    onUpdate: ({ editor: currentEditor }) => {
      if (isExternalUpdateRef.current) {
        return;
      }
      const nextMd = currentEditor.storage.markdown.getMarkdown() as string;
      lastEmittedRef.current = nextMd;
      onChange(nextMd);
    },
  });

  // Sync external reloads (or mode switches) into TipTap without triggering loops.
  useEffect(() => {
    if (!editor) return;
    if (markdown === lastEmittedRef.current) return;

    isExternalUpdateRef.current = true;
    editor.commands.setContent(markdown, false);
    lastEmittedRef.current = markdown;
    isExternalUpdateRef.current = false;
  }, [editor, markdown]);

  if (!editor) {
    return null;
  }

  const handleSetLink = () => {
    const previousUrl = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt(t.editor.linkPrompt, previousUrl ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  return (
    <div className="wysiwyg-wrapper">
      <div className="wysiwyg-toolbar">
        <button
          className={`icon-btn ${editor.isActive('heading', { level: 1 }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          title={t.editor.h1}
        >
          <Heading1 size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('heading', { level: 2 }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title={t.editor.h2}
        >
          <Heading2 size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('heading', { level: 3 }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title={t.editor.h3}
        >
          <Heading3 size={15} />
        </button>

        <span className="toolbar-divider" />

        <button
          className={`icon-btn ${editor.isActive('bold') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title={t.editor.bold}
        >
          <Bold size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('italic') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title={t.editor.italic}
        >
          <Italic size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('strike') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title={t.editor.strike}
        >
          <Strikethrough size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('code') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleCode().run()}
          title={t.editor.code}
        >
          <Code size={15} />
        </button>

        <span className="toolbar-divider" />

        <button
          className={`icon-btn ${editor.isActive('bulletList') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title={t.editor.bulletList}
        >
          <List size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('orderedList') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title={t.editor.orderedList}
        >
          <ListOrdered size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('taskList') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          title={t.editor.taskList}
        >
          <CheckSquare size={15} />
        </button>

        <span className="toolbar-divider" />

        <button
          className={`icon-btn ${editor.isActive('blockquote') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title={t.editor.blockquote}
        >
          <Quote size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('codeBlock') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          title={t.editor.codeBlock}
        >
          <FileCode2 size={15} />
        </button>
        <button
          className="icon-btn"
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
          title={t.editor.table}
        >
          <Table2 size={15} />
        </button>
        <button
          className={`icon-btn ${editor.isActive('link') ? 'active' : ''}`}
          onClick={handleSetLink}
          title={t.editor.link}
        >
          <Link2 size={15} />
        </button>
        <button
          className="icon-btn"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          title={t.editor.hr}
        >
          <Minus size={15} />
        </button>

        <span className="toolbar-divider" />

        <button
          className="icon-btn"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title={t.editor.undo}
        >
          <Undo2 size={15} />
        </button>
        <button
          className="icon-btn"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title={t.editor.redo}
        >
          <Redo2 size={15} />
        </button>
      </div>

      <div className="wysiwyg-scroll">
        <div className="wysiwyg-container markdown-body">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
