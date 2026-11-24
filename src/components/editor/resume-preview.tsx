"use client";

// WYSIWYG live preview (Phase 11). Renders the resume from the SAME layout
// model the PDF exporter draws (buildLayout in src/lib/layout/fit.ts) — the
// preview lines ARE the export lines, so preview == export by construction.
// The one-page boundary is drawn where the page physically ends; editing
// happens directly on this surface (click a line to edit, drag handles to
// reorder sections/entries/bullets).
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { moveItem, SortableList, SortableRow } from "@/components/editor/sortable";
import {
  buildLayout,
  loadFonts,
  PAPER,
  usableHeightPt,
  type Fonts,
  type FitStyle,
  type LayoutItem,
} from "@/lib/layout/fit";
import type { SectionKey } from "@/lib/layout/sections";
import { highlightSegments } from "@/lib/ats/keywords";
import { findPlaceholderTokens } from "@/lib/placeholders";
import type { Resume } from "@/lib/schema";
import { useAppStore } from "@/store/app-store";
import { Check } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Source-path access (matches the tags buildLayout emits)              */
/* ------------------------------------------------------------------ */

function getSourceText(resume: Resume, source: string): string | null {
  const p = source.split(".");
  if (source === "summary") return resume.summary;
  if (source === "skills") return resume.skills.join(", ");
  if (p[0] === "experience" && p[2] === "bullets")
    return resume.experience[+p[1]]?.bullets[+p[3]] ?? null;
  if (p[0] === "projects" && p[2] === "bullets")
    return resume.projects[+p[1]]?.bullets[+p[3]] ?? null;
  if (p[0] === "projects" && p[2] === "description")
    return resume.projects[+p[1]]?.description ?? null;
  if (p[0] === "education" && p[2] === "details")
    return resume.education[+p[1]]?.details[+p[3]] ?? null;
  return null;
}

function setSourceText(resume: Resume, source: string, value: string): void {
  const p = source.split(".");
  if (source === "summary") resume.summary = value;
  else if (source === "skills")
    resume.skills = value.split(",").map((s) => s.trim()).filter(Boolean);
  else if (p[0] === "experience" && p[2] === "bullets")
    resume.experience[+p[1]].bullets[+p[3]] = value;
  else if (p[0] === "projects" && p[2] === "bullets")
    resume.projects[+p[1]].bullets[+p[3]] = value;
  else if (p[0] === "projects" && p[2] === "description")
    resume.projects[+p[1]].description = value;
  else if (p[0] === "education" && p[2] === "details")
    resume.education[+p[1]].details[+p[3]] = value;
}

/* ------------------------------------------------------------------ */
/* Block grouping                                                       */
/* ------------------------------------------------------------------ */

interface PBlock {
  source: string;
  items: LayoutItem[];
  text: string;
}

function groupBlocks(items: LayoutItem[]): PBlock[] {
  const blocks: PBlock[] = [];
  for (const item of items) {
    const source = item.source ?? "";
    const last = blocks[blocks.length - 1];
    if (last && last.source === source && !source.startsWith("heading.")) {
      last.items.push(item);
    } else if (last && last.source === source && item.kind === "rule") {
      last.items.push(item); // heading's underline rule
    } else {
      blocks.push({ source, items: [item], text: "" });
    }
  }
  for (const b of blocks) {
    b.text = b.items
      .filter((i) => i.kind === "text")
      .map((i) => i.text)
      .join(" ")
      .replace(/^- /, "");
  }
  return blocks;
}

interface SectionGroup {
  key: SectionKey;
  heading: PBlock;
  blocks: PBlock[];
}

function groupSections(blocks: PBlock[]): { contact: PBlock[]; sections: SectionGroup[] } {
  const contact: PBlock[] = [];
  const sections: SectionGroup[] = [];
  for (const block of blocks) {
    if (block.source.startsWith("heading.")) {
      sections.push({
        key: block.source.slice("heading.".length) as SectionKey,
        heading: block,
        blocks: [],
      });
    } else if (sections.length === 0) {
      contact.push(block);
    } else {
      sections[sections.length - 1].blocks.push(block);
    }
  }
  return { contact, sections };
}

/** Group a section's blocks into entries by `experience.0`-style prefix. */
function groupEntries(blocks: PBlock[]): { id: string; blocks: PBlock[] }[] {
  const entries: { id: string; blocks: PBlock[] }[] = [];
  for (const block of blocks) {
    const m = block.source.match(/^(experience|projects|education|certifications)\.(\d+)/);
    const id = m ? `${m[1]}.${m[2]}` : block.source;
    const last = entries[entries.length - 1];
    if (last && last.id === id) last.blocks.push(block);
    else entries.push({ id, blocks: [block] });
  }
  return entries;
}

/* ------------------------------------------------------------------ */
/* Preview                                                              */
/* ------------------------------------------------------------------ */

let fontsPromise: Promise<Fonts> | null = null;
function getFonts(): Promise<Fonts> {
  fontsPromise ??= loadFonts();
  return fontsPromise;
}

export function ResumePreview({
  style,
  onOpenForm,
  keywords,
}: {
  style: FitStyle;
  onOpenForm: (section: SectionKey | "contact") => void;
  /** Matched job keywords to highlight; undefined = highlighting off. */
  keywords?: readonly string[];
}) {
  const { editedResume, result, sectionOrder, setSectionOrder, updateEdited } =
    useAppStore();
  const [fonts, setFonts] = useState<Fonts | null>(null);
  const [containerW, setContainerW] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void getFonts().then(setFonts);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setContainerW(el.clientWidth));
    observer.observe(el);
    setContainerW(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => {
    if (!fonts || !editedResume) return null;
    return buildLayout(editedResume, style, fonts, sectionOrder);
  }, [fonts, editedResume, style, sectionOrder]);

  const estimates = result?.estimates ?? [];

  if (!editedResume || !layout) {
    return <div ref={containerRef} className="h-64 animate-pulse rounded-md bg-muted" />;
  }

  const { contact, sections } = groupSections(groupBlocks(layout.items));
  const { widthPt: pageW, heightPt: pageH } = PAPER[style.paper];
  const scale = containerW ? containerW / pageW : 1;
  const margin = style.marginIn * 72 * scale;
  const usable = usableHeightPt(style);
  const overflows = layout.totalHeightPt > usable;
  const px = (pt: number) => pt * scale;

  const update = (mutate: (draft: Resume) => void) => {
    const next = JSON.parse(JSON.stringify(editedResume)) as Resume;
    mutate(next);
    updateEdited(next);
  };

  const startEdit = (block: PBlock) => {
    const text = getSourceText(editedResume, block.source);
    if (text === null) {
      // Structured block (contact / entry header / certification): open the
      // matching form section instead of raw-text editing.
      const section = block.source === "contact"
        ? "contact"
        : (block.source.split(".")[0] as SectionKey);
      onOpenForm(section);
      return;
    }
    setEditing(block.source);
    setDraft(text);
  };

  const commitEdit = () => {
    if (editing === null) return;
    update((d) => setSourceText(d, editing, draft));
    setEditing(null);
  };

  const flags = (block: PBlock): "estimate" | "token" | null => {
    if (estimates.some((e) => e.snippet && block.text.includes(e.snippet)))
      return "estimate";
    if (findPlaceholderTokens(block.text).length > 0) return "token";
    return null;
  };

  // Background only: the mark must not change any measured metric (preview == export).
  // Fixed colour because the paper stays white in dark mode.
  const highlight = (text: string) =>
    keywords?.length
      ? highlightSegments(text, keywords).map((seg, j) =>
          seg.hit ? (
            <mark key={j} data-keyword style={{ background: "#d9f2e3", color: "inherit", padding: 0 }}>
              {seg.text}
            </mark>
          ) : (
            seg.text
          ),
        )
      : text;

  const renderLines = (block: PBlock) =>
    block.items.map((item, i) =>
      item.kind === "rule" ? (
        <div
          key={i}
          style={{ height: px(item.heightPt), marginBottom: px(item.gapAfterPt) }}
          className="flex items-center"
        >
          <div className="w-full border-t border-neutral-400" />
        </div>
      ) : (
        <div
          key={i}
          style={{
            height: px(item.heightPt),
            lineHeight: `${px(item.heightPt)}px`,
            fontSize: px(item.sizePt),
            paddingLeft: item.center ? 0 : px(item.indentPt),
            marginBottom: px(item.gapAfterPt),
            fontFamily: "Helvetica, Arial, sans-serif",
            fontWeight: item.bold ? 700 : 400,
            textAlign: item.center ? "center" : "left",
            whiteSpace: "nowrap",
            overflow: "visible",
            color: "#1a1a1a",
          }}
        >
          {block.source.startsWith("heading.") ? item.text : highlight(item.text)}
        </div>
      ),
    );

  const renderBlock = (block: PBlock, keyPrefix: string) => {
    const flag = flags(block);
    if (editing === block.source) {
      return (
        <div key={keyPrefix} className="my-0.5">
          <textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) commitEdit();
              if (e.key === "Escape") setEditing(null);
            }}
            style={{ fontSize: Math.max(px(11), 12) }}
            className="w-full resize-y rounded border border-primary bg-background p-1.5 leading-snug outline-hidden"
            rows={Math.max(2, block.items.length)}
          />
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" className="h-6 text-xs" onMouseDown={commitEdit}>
              <Check className="mr-1 h-3 w-3" /> Done
            </Button>
          </div>
        </div>
      );
    }
    return (
      <div
        key={keyPrefix}
        role="button"
        tabIndex={0}
        onClick={() => startEdit(block)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            startEdit(block);
          }
        }}
        title={
          flag === "estimate"
            ? "AI-estimated number — click to replace with your real figure"
            : "Click to edit"
        }
        className={`group/block relative cursor-text rounded-sm outline outline-1 outline-transparent hover:outline-mark/60 focus-visible:outline-2 focus-visible:outline-ring ${
          flag
            ? "bg-info/15 shadow-[inset_0_-2px_0_0_var(--color-info)] "
            : ""
        }`}
      >
        {renderLines(block)}
        {flag && (
          <span className="pointer-events-none absolute -right-1 -top-1 rounded bg-info px-1 text-[9px] font-semibold uppercase leading-3 text-background">
            est
          </span>
        )}
      </div>
    );
  };

  const reorderEntries = (section: SectionKey, from: number, to: number) => {
    update((d) => {
      if (section === "experience") d.experience = moveItem(d.experience, from, to);
      else if (section === "projects") d.projects = moveItem(d.projects, from, to);
      else if (section === "education") d.education = moveItem(d.education, from, to);
      else if (section === "certifications")
        d.certifications = moveItem(d.certifications, from, to);
    });
  };

  const reorderBullets = (entryId: string, from: number, to: number) => {
    const [kind, idxStr] = entryId.split(".");
    const idx = +idxStr;
    update((d) => {
      if (kind === "experience")
        d.experience[idx].bullets = moveItem(d.experience[idx].bullets, from, to);
      else if (kind === "projects")
        d.projects[idx].bullets = moveItem(d.projects[idx].bullets, from, to);
      else if (kind === "education")
        d.education[idx].details = moveItem(d.education[idx].details, from, to);
    });
  };

  const presentKeys = sections.map((s) => s.key);

  return (
    <div ref={containerRef} className="w-full">
      <div
        className="relative rounded-sm border bg-white dark:border-neutral-700"
        style={{
          width: "100%",
          minHeight: px(Math.max(pageH, layout.totalHeightPt + 2 * style.marginIn * 72)),
        }}
      >
        {/* One-page boundary */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 right-0 z-10"
          style={{ top: px(pageH) }}
        >
          <div
            className={`border-t-2 border-dashed ${overflows ? "border-bad/40" : "border-transparent"}`}
          />
          {overflows && (
            <span className="absolute right-2 -translate-y-1/2 rounded bg-bad px-1.5 py-0.5 text-[10px] font-semibold text-background">
              page 1 ends here
            </span>
          )}
        </div>
        {/* Faint page-edge frame even when it fits */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 right-0 border-t border-neutral-200 dark:border-neutral-700"
          style={{ top: px(pageH) }}
        />

        <div style={{ paddingTop: margin, paddingLeft: margin, paddingRight: margin, paddingBottom: 0 }}>
          {/* Contact (click → contact form) */}
          {contact.map((b, i) => renderBlock(b, `contact-${i}`))}

          {/* Sections with drag-reorder */}
          <SortableList
            ids={presentKeys}
            onReorder={(from, to) => {
              const visible = moveItem(presentKeys, from, to);
              const hidden = sectionOrder.filter((k) => !visible.includes(k));
              setSectionOrder([...visible, ...hidden]);
            }}
          >
            {sections.map((section) => (
              <SortableRow inMargin
                key={section.key}
                id={section.key}
                handleLabel={`Reorder ${section.key} section`}
              >
                <div>
                  {renderBlock(section.heading, `h-${section.key}`)}
                  {["experience", "projects", "education", "certifications"].includes(
                    section.key,
                  ) ? (
                    <SortableList
                      ids={groupEntries(section.blocks).map((e) => e.id)}
                      onReorder={(from, to) => reorderEntries(section.key, from, to)}
                    >
                      {groupEntries(section.blocks).map((entry) => (
                        <SortableRow inMargin
                          key={entry.id}
                          id={entry.id}
                          handleLabel={`Reorder entry`}
                        >
                          <SortableList
                            ids={entry.blocks
                              .filter((b) => /\.(bullets|details)\.\d+$/.test(b.source))
                              .map((b) => b.source)}
                            onReorder={(from, to) => reorderBullets(entry.id, from, to)}
                          >
                            {entry.blocks.map((block, bi) =>
                              /\.(bullets|details)\.\d+$/.test(block.source) ? (
                                <SortableRow inMargin
                                  key={block.source}
                                  id={block.source}
                                  handleLabel="Reorder bullet"
                                >
                                  {renderBlock(block, `${entry.id}-${bi}`)}
                                </SortableRow>
                              ) : (
                                renderBlock(block, `${entry.id}-${bi}`)
                              ),
                            )}
                          </SortableList>
                        </SortableRow>
                      ))}
                    </SortableList>
                  ) : (
                    section.blocks.map((block, bi) =>
                      renderBlock(block, `${section.key}-${bi}`),
                    )
                  )}
                </div>
              </SortableRow>
            ))}
          </SortableList>
        </div>
      </div>
      <p className="mt-1.5 text-center text-xs text-muted-foreground">
        Click any text to edit in place · drag the handles to reorder · this is
        exactly what the PDF/DOCX export produces
      </p>
    </div>
  );
}
