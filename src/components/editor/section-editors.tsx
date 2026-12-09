"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EditArea, EditField } from "@/components/editor/fields";
import { moveItem, SortableList, SortableRow } from "@/components/editor/sortable";
import type {
  Certification,
  Education,
  Experience,
  Project,
  Resume,
} from "@/lib/schema";
import { Plus, Trash2, X } from "lucide-react";

// Every editor mutates the STRUCTURED Resume via `update` — never free text —
// so ATS scoring, one-page fit, and both exporters keep working (Phase 11).
export interface SectionEditorProps {
  resume: Resume;
  update: (mutate: (draft: Resume) => void) => void;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/* ------------------------------- Contact ------------------------------- */

export function ContactEditor({ resume, update }: SectionEditorProps) {
  const c = resume.contact;
  const setField = (key: keyof typeof c) => (v: string) =>
    update((d) => {
      d.contact[key] = v;
    });
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      <EditField label="Name" value={c.name} onChange={setField("name")} />
      <EditField label="Email" value={c.email} onChange={setField("email")} />
      <EditField label="Phone" value={c.phone} onChange={setField("phone")} />
      <EditField
        label="City, State"
        value={c.location}
        onChange={setField("location")}
        placeholder="San Francisco, CA"
      />
      <EditField label="LinkedIn" value={c.linkedin} onChange={setField("linkedin")} />
      <EditField
        label="Portfolio / website"
        value={c.website}
        onChange={setField("website")}
      />
    </div>
  );
}

/* ------------------------------- Summary ------------------------------- */

export function SummaryEditor({ resume, update }: SectionEditorProps) {
  return (
    <EditArea
      value={resume.summary}
      onChange={(v) =>
        update((d) => {
          d.summary = v;
        })
      }
      placeholder="2–3 sentence professional summary tailored to the job…"
      rows={3}
    />
  );
}

/* ------------------------- Shared bullet editor ------------------------- */

function BulletsEditor({
  bullets,
  idPrefix,
  onChange,
}: {
  bullets: string[];
  idPrefix: string;
  onChange: (next: string[]) => void;
}) {
  const ids = bullets.map((_, i) => `${idPrefix}-b${i}`);
  return (
    <div className="mt-1.5 space-y-1.5">
      <SortableList
        ids={ids}
        onReorder={(from, to) => onChange(moveItem(bullets, from, to))}
      >
        {bullets.map((bullet, i) => (
          <SortableRow key={ids[i]} id={ids[i]} handleLabel={`Reorder bullet ${i + 1}`}>
            <div className="flex items-start gap-1.5">
              <EditArea
                value={bullet}
                onChange={(v) => {
                  const next = [...bullets];
                  next[i] = v;
                  onChange(next);
                }}
              />
              <Button
                variant="ghost"
                size="icon"
                className="mt-0.5 h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label="Delete bullet"
                onClick={() => onChange(bullets.filter((_, bi) => bi !== i))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </SortableRow>
        ))}
      </SortableList>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 text-xs text-muted-foreground"
        onClick={() => onChange([...bullets, ""])}
      >
        <Plus className="mr-1 h-3 w-3" /> Add bullet
      </Button>
    </div>
  );
}

/* ------------------------ Generic entry scaffolding ---------------------- */

function EntryShell({
  id,
  index,
  onDelete,
  children,
}: {
  id: string;
  index: number;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <SortableRow id={id} handleLabel={`Reorder entry ${index + 1}`}>
      <div className="relative rounded-md border bg-card p-3">
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-1.5 top-1.5 h-7 w-7 text-muted-foreground hover:text-destructive"
          aria-label="Delete entry"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
        {children}
      </div>
    </SortableRow>
  );
}

function AddEntryButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" className="mt-2" onClick={onClick}>
      <Plus className="mr-1.5 h-3.5 w-3.5" /> {label}
    </Button>
  );
}

/* ------------------------------ Experience ------------------------------ */

const BLANK_EXPERIENCE: Experience = {
  company: "",
  title: "",
  location: "",
  startDate: "",
  endDate: "",
  bullets: [""],
};

export function ExperienceEditor({ resume, update }: SectionEditorProps) {
  const entries = resume.experience;
  const ids = entries.map((_, i) => `exp-${i}`);
  const setEntries = (next: Experience[]) =>
    update((d) => {
      d.experience = next;
    });

  return (
    <div className="space-y-2.5">
      <SortableList
        ids={ids}
        onReorder={(from, to) => setEntries(moveItem(entries, from, to))}
      >
        {entries.map((exp, i) => (
          <EntryShell
            key={ids[i]}
            id={ids[i]}
            index={i}
            onDelete={() => setEntries(entries.filter((_, ei) => ei !== i))}
          >
            <div className="grid grid-cols-1 gap-2 pr-8 sm:grid-cols-2 lg:grid-cols-5">
              <EditField label="Job title" value={exp.title} onChange={(v) => { const n = clone(entries); n[i].title = v; setEntries(n); }} />
              <EditField label="Company" value={exp.company} onChange={(v) => { const n = clone(entries); n[i].company = v; setEntries(n); }} />
              <EditField label="Location" value={exp.location} onChange={(v) => { const n = clone(entries); n[i].location = v; setEntries(n); }} />
              <EditField label="Start" value={exp.startDate} onChange={(v) => { const n = clone(entries); n[i].startDate = v; setEntries(n); }} placeholder="Jan 2021" />
              <EditField label="End" value={exp.endDate} onChange={(v) => { const n = clone(entries); n[i].endDate = v; setEntries(n); }} placeholder="Present" />
            </div>
            <BulletsEditor
              bullets={exp.bullets}
              idPrefix={ids[i]}
              onChange={(bullets) => {
                const n = clone(entries);
                n[i].bullets = bullets;
                setEntries(n);
              }}
            />
          </EntryShell>
        ))}
      </SortableList>
      <AddEntryButton
        label="Add role"
        onClick={() => setEntries([...entries, clone(BLANK_EXPERIENCE)])}
      />
    </div>
  );
}

/* ------------------------------- Education ------------------------------ */

const BLANK_EDUCATION: Education = {
  institution: "",
  degree: "",
  field: "",
  startDate: "",
  endDate: "",
  details: [],
};

export function EducationEditor({ resume, update }: SectionEditorProps) {
  const entries = resume.education;
  const ids = entries.map((_, i) => `edu-${i}`);
  const setEntries = (next: Education[]) =>
    update((d) => {
      d.education = next;
    });

  return (
    <div className="space-y-2.5">
      <SortableList
        ids={ids}
        onReorder={(from, to) => setEntries(moveItem(entries, from, to))}
      >
        {entries.map((ed, i) => (
          <EntryShell
            key={ids[i]}
            id={ids[i]}
            index={i}
            onDelete={() => setEntries(entries.filter((_, ei) => ei !== i))}
          >
            <div className="grid grid-cols-1 gap-2 pr-8 sm:grid-cols-2 lg:grid-cols-5">
              <EditField label="Degree" value={ed.degree} onChange={(v) => { const n = clone(entries); n[i].degree = v; setEntries(n); }} placeholder="B.S." />
              <EditField label="Field" value={ed.field} onChange={(v) => { const n = clone(entries); n[i].field = v; setEntries(n); }} placeholder="Computer Science" />
              <EditField label="Institution" value={ed.institution} onChange={(v) => { const n = clone(entries); n[i].institution = v; setEntries(n); }} />
              <EditField label="Start" value={ed.startDate} onChange={(v) => { const n = clone(entries); n[i].startDate = v; setEntries(n); }} />
              <EditField label="End" value={ed.endDate} onChange={(v) => { const n = clone(entries); n[i].endDate = v; setEntries(n); }} />
            </div>
            <BulletsEditor
              bullets={ed.details}
              idPrefix={ids[i]}
              onChange={(details) => {
                const n = clone(entries);
                n[i].details = details;
                setEntries(n);
              }}
            />
          </EntryShell>
        ))}
      </SortableList>
      <AddEntryButton
        label="Add education"
        onClick={() => setEntries([...entries, clone(BLANK_EDUCATION)])}
      />
    </div>
  );
}

/* -------------------------------- Projects ------------------------------ */

const BLANK_PROJECT: Project = {
  name: "",
  description: "",
  technologies: [],
  bullets: [],
  url: "",
};

export function ProjectsEditor({ resume, update }: SectionEditorProps) {
  const entries = resume.projects;
  const ids = entries.map((_, i) => `proj-${i}`);
  const setEntries = (next: Project[]) =>
    update((d) => {
      d.projects = next;
    });

  return (
    <div className="space-y-2.5">
      <SortableList
        ids={ids}
        onReorder={(from, to) => setEntries(moveItem(entries, from, to))}
      >
        {entries.map((proj, i) => (
          <EntryShell
            key={ids[i]}
            id={ids[i]}
            index={i}
            onDelete={() => setEntries(entries.filter((_, ei) => ei !== i))}
          >
            <div className="grid grid-cols-1 gap-2 pr-8 sm:grid-cols-3">
              <EditField label="Project name" value={proj.name} onChange={(v) => { const n = clone(entries); n[i].name = v; setEntries(n); }} />
              <EditField
                label="Technologies (comma-separated)"
                value={proj.technologies.join(", ")}
                onChange={(v) => {
                  const n = clone(entries);
                  n[i].technologies = v.split(",").map((t) => t.trim()).filter(Boolean);
                  setEntries(n);
                }}
              />
              <EditField label="URL" value={proj.url} onChange={(v) => { const n = clone(entries); n[i].url = v; setEntries(n); }} />
            </div>
            <div className="mt-2">
              <EditArea
                value={proj.description}
                onChange={(v) => {
                  const n = clone(entries);
                  n[i].description = v;
                  setEntries(n);
                }}
                placeholder="One-line project description…"
              />
            </div>
            <BulletsEditor
              bullets={proj.bullets}
              idPrefix={ids[i]}
              onChange={(bullets) => {
                const n = clone(entries);
                n[i].bullets = bullets;
                setEntries(n);
              }}
            />
          </EntryShell>
        ))}
      </SortableList>
      <AddEntryButton
        label="Add project"
        onClick={() => setEntries([...entries, clone(BLANK_PROJECT)])}
      />
    </div>
  );
}

/* ----------------------------- Certifications --------------------------- */

const BLANK_CERT: Certification = { name: "", issuer: "", date: "" };

export function CertificationsEditor({ resume, update }: SectionEditorProps) {
  const entries = resume.certifications;
  const ids = entries.map((_, i) => `cert-${i}`);
  const setEntries = (next: Certification[]) =>
    update((d) => {
      d.certifications = next;
    });

  return (
    <div className="space-y-2.5">
      <SortableList
        ids={ids}
        onReorder={(from, to) => setEntries(moveItem(entries, from, to))}
      >
        {entries.map((cert, i) => (
          <EntryShell
            key={ids[i]}
            id={ids[i]}
            index={i}
            onDelete={() => setEntries(entries.filter((_, ei) => ei !== i))}
          >
            <div className="grid grid-cols-1 gap-2 pr-8 sm:grid-cols-3">
              <EditField label="Certification" value={cert.name} onChange={(v) => { const n = clone(entries); n[i].name = v; setEntries(n); }} />
              <EditField label="Issuer" value={cert.issuer} onChange={(v) => { const n = clone(entries); n[i].issuer = v; setEntries(n); }} />
              <EditField label="Date" value={cert.date} onChange={(v) => { const n = clone(entries); n[i].date = v; setEntries(n); }} />
            </div>
          </EntryShell>
        ))}
      </SortableList>
      <AddEntryButton
        label="Add certification"
        onClick={() => setEntries([...entries, clone(BLANK_CERT)])}
      />
    </div>
  );
}

/* --------------------------------- Skills ------------------------------- */

export function SkillsEditor({ resume, update }: SectionEditorProps) {
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const skills = resume.skills;
  const setSkills = (next: string[]) =>
    update((d) => {
      d.skills = next;
    });

  const commitEdit = () => {
    if (editing === null) return;
    const next = [...skills];
    const v = editValue.trim();
    if (v) next[editing] = v;
    else next.splice(editing, 1);
    setSkills(next);
    setEditing(null);
  };

  const addSkill = () => {
    const v = draft.trim();
    if (!v) return;
    setSkills([...skills, v]);
    setDraft("");
  };

  const ids = skills.map((_, i) => `skill-${i}`);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <SortableList
          ids={ids}
          onReorder={(from, to) => setSkills(moveItem(skills, from, to))}
        >
          {skills.map((skill, i) =>
            editing === i ? (
              <Input
                key={ids[i]}
                autoFocus
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitEdit();
                  if (e.key === "Escape") setEditing(null);
                }}
                className="h-7 w-36 text-sm"
              />
            ) : (
              <SkillChip
                key={ids[i]}
                id={ids[i]}
                label={skill}
                onEdit={() => {
                  setEditing(i);
                  setEditValue(skill);
                }}
                onRemove={() => setSkills(skills.filter((_, si) => si !== i))}
              />
            ),
          )}
        </SortableList>
        <div className="flex items-center gap-1">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSkill();
              }
            }}
            placeholder="Add skill…"
            className="h-7 w-32 text-sm"
          />
          <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Add skill" onClick={addSkill}>
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Click a skill to edit it. Drag to reorder — put JD-critical skills first.
      </p>
    </div>
  );
}

function SkillChip({
  id,
  label,
  onEdit,
  onRemove,
}: {
  id: string;
  label: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <SortableChip id={id}>
      {(drag) => (
        <Badge variant="secondary" className="gap-1 pr-1 font-normal">
          <span
            {...drag}
            className="cursor-pointer touch-none"
            onClick={onEdit}
            aria-label={`Edit or drag skill ${label}`}
          >
            {label}
          </span>
          <button
            type="button"
            aria-label={`Remove skill ${label}`}
            className="p-0.5 hover:bg-muted-foreground/20"
            onClick={onRemove}
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      )}
    </SortableChip>
  );
}

function SortableChip({
  id,
  children,
}: {
  id: string;
  children: (drag: Record<string, unknown>) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  return (
    <span
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`inline-flex ${isDragging ? "z-10 opacity-70" : ""}`}
    >
      {children({ ...attributes, ...listeners })}
    </span>
  );
}

/** One achievement per line (awards, publications, competitive programming). */
export function AchievementsEditor({ resume, update }: SectionEditorProps) {
  return (
    <textarea
      className="w-full min-h-24 rounded-md border bg-transparent p-2 text-sm"
      aria-label="Achievements, one per line"
      value={resume.achievements.join("\n")}
      onChange={(e) =>
        update((d) => {
          d.achievements = e.target.value.split("\n");
        })
      }
      onBlur={() =>
        update((d) => {
          d.achievements = d.achievements.map((a) => a.trim()).filter(Boolean);
        })
      }
    />
  );
}
