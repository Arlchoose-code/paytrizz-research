"use client";

import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExt from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import {
  Bold,
  Italic,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code2,
  Link2,
  Minus,
  Table2,
  Undo2,
  Redo2,
  Eye,
  PencilLine,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { sanitizeRichHTML, isSafeUrl } from "@/lib/utils/sanitize";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface ToolbarBtnProps {
  active?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}

function ToolbarBtn({ active, onClick, title, children }: ToolbarBtnProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-[#2A2E33] transition-colors cursor-pointer",
        active
          ? "bg-[#FCCF00] text-[#1D2023] font-semibold"
          : "hover:bg-[#EFECE3]"
      )}
    >
      {children}
    </button>
  );
}

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  className?: string;
  compact?: boolean;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Start writing…",
  minHeight = 220,
  className,
  compact = false,
}: RichTextEditorProps) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      LinkExt.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "editorial-prose px-4 py-3 focus:outline-none",
        style: `min-height: ${minHeight}px`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value !== current) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [value, editor]);

  const openLinkModal = () => {
    const existing = editor?.getAttributes("link")?.href || "";
    setLinkUrl(existing);
    setLinkError("");
    setLinkOpen(true);
  };

  const applyLink = () => {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
      return;
    }
    if (!isSafeUrl(trimmed, true)) {
      setLinkError("Only http://, https://, mailto:, or relative / paths are allowed.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    setLinkOpen(false);
  };

  return (
    <div className={cn("rounded-xl border border-[#D4D0C5] bg-white overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#E5E2D9] bg-[#FAFAF7] px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          {mode === "write" && editor && (
            <>
              <ToolbarBtn active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold">
                <Bold className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <ToolbarBtn active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic">
                <Italic className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <ToolbarBtn active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
                <Strikethrough className="h-3.5 w-3.5" />
              </ToolbarBtn>
              {!compact && (
                <>
                  <span className="mx-1 h-4 w-px bg-[#D4D0C5]" />
                  <ToolbarBtn active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">
                    <Heading2 className="h-3.5 w-3.5" />
                  </ToolbarBtn>
                  <ToolbarBtn active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3">
                    <Heading3 className="h-3.5 w-3.5" />
                  </ToolbarBtn>
                </>
              )}
              <span className="mx-1 h-4 w-px bg-[#D4D0C5]" />
              <ToolbarBtn active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet List">
                <List className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <ToolbarBtn active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Ordered List">
                <ListOrdered className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <ToolbarBtn active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Blockquote">
                <Quote className="h-3.5 w-3.5" />
              </ToolbarBtn>
              {!compact && (
                <>
                  <ToolbarBtn active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()} title="Code Block">
                    <Code2 className="h-3.5 w-3.5" />
                  </ToolbarBtn>
                  <ToolbarBtn
                    active={editor.isActive("table")}
                    onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                    title="Insert Table"
                  >
                    <Table2 className="h-3.5 w-3.5" />
                  </ToolbarBtn>
                  <ToolbarBtn onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Horizontal Rule">
                    <Minus className="h-3.5 w-3.5" />
                  </ToolbarBtn>
                </>
              )}
              <ToolbarBtn active={editor.isActive("link")} onClick={openLinkModal} title="Insert Link">
                <Link2 className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <span className="mx-1 h-4 w-px bg-[#D4D0C5]" />
              <ToolbarBtn onClick={() => editor.chain().focus().undo().run()} title="Undo">
                <Undo2 className="h-3.5 w-3.5" />
              </ToolbarBtn>
              <ToolbarBtn onClick={() => editor.chain().focus().redo().run()} title="Redo">
                <Redo2 className="h-3.5 w-3.5" />
              </ToolbarBtn>
            </>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg border border-[#D4D0C5] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
              mode === "write" ? "bg-[#1D2023] text-white" : "text-[#5A6068] hover:text-[#1D2023]"
            )}
          >
            <PencilLine className="h-3 w-3" /> Write
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors",
              mode === "preview" ? "bg-[#1D2023] text-white" : "text-[#5A6068] hover:text-[#1D2023]"
            )}
          >
            <Eye className="h-3 w-3" /> Preview
          </button>
        </div>
      </div>

      {mode === "write" ? (
        <EditorContent editor={editor} />
      ) : (
        <div
          className="editorial-prose px-4 py-3 bg-[#FFFEFB]"
          style={{ minHeight }}
          dangerouslySetInnerHTML={{
            __html:
              sanitizeRichHTML(value) ||
              '<p class="text-[#8E939A] italic">Nothing to preview yet.</p>',
          }}
        />
      )}

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Insert Link</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={linkUrl}
              onChange={(e) => {
                setLinkUrl(e.target.value);
                setLinkError("");
              }}
              placeholder="https://example.com or /research/my-paper"
            />
            {linkError && <p className="text-xs text-red-600">{linkError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setLinkOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={applyLink}>
                Apply Link
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
