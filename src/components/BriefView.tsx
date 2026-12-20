import { useState } from 'react';
import { Check, FileText, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import type { ProjectBrief } from '../types/brief';
import { formatBriefAsText } from '../utils/formatting';
import { CopyButton } from './CopyButton';

interface BriefViewProps {
  projectTitle: string;
  brief: ProjectBrief;
  onUpdateTitle: (title: string) => void;
  onUpdateBrief: (updated: ProjectBrief) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

type TextFieldKey = 'overview' | 'targetAudience';
type ListFieldKey =
  | 'objectives'
  | 'confirmedRequirements'
  | 'unclearRequirements'
  | 'missingInformation'
  | 'scopeOfWork'
  | 'expectedDeliverables'
  | 'constraintsAndDeadlines';

function isTbcText(value: string): boolean {
  return value.trim().toLowerCase() === 'to be confirmed';
}

const DOC_JUMP_LINKS = [
  { id: 'doc-overview', label: 'Overview' },
  { id: 'doc-objectives', label: 'Objectives' },
  { id: 'doc-audience', label: 'Audience' },
  { id: 'doc-scope', label: 'Scope' },
  { id: 'doc-requirements', label: 'Requirements' },
  { id: 'doc-deliverables', label: 'Deliverables' },
  { id: 'doc-missing', label: 'Missing' },
  { id: 'doc-constraints', label: 'Deadlines' },
];

export function BriefView({
  projectTitle,
  brief,
  onUpdateTitle,
  onUpdateBrief,
  onNotify,
}: BriefViewProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(projectTitle);
  const [editingTextKey, setEditingTextKey] = useState<TextFieldKey | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [editingListSection, setEditingListSection] = useState<ListFieldKey | null>(null);
  const [listDraft, setListDraft] = useState<string[]>([]);
  const [newListItem, setNewListItem] = useState('');

  function jumpToDocSection(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function saveTitle() {
    const cleaned = titleDraft.trim();
    if (!cleaned) {
      onNotify('Project title cannot be empty.', 'error');
      return;
    }
    onUpdateTitle(cleaned);
    setEditingTitle(false);
    onNotify('Project title updated.', 'success');
  }

  function startTextEdit(key: TextFieldKey) {
    setEditingTextKey(key);
    setTextDraft(brief[key]);
  }

  function saveTextEdit(key: TextFieldKey) {
    const cleaned = textDraft.trim() || 'To Be Confirmed';
    onUpdateBrief({ ...brief, [key]: cleaned });
    setEditingTextKey(null);
    onNotify('Brief section saved.', 'success');
  }

  function startListEdit(key: ListFieldKey) {
    setEditingListSection(key);
    setListDraft([...brief[key]]);
    setNewListItem('');
  }

  function saveListEdit(key: ListFieldKey) {
    const cleaned = listDraft.map((s) => s.trim()).filter(Boolean);
    onUpdateBrief({
      ...brief,
      [key]: cleaned.length > 0 ? cleaned : ['To Be Confirmed'],
    });
    setEditingListSection(null);
    setNewListItem('');
    onNotify('Brief section saved.', 'success');
  }

  function appendListDraftItem() {
    const cleaned = newListItem.trim();
    if (!cleaned) return;
    setListDraft((prev) => [...prev, cleaned]);
    setNewListItem('');
  }

  function renderValueText(text: string) {
    if (isTbcText(text)) {
      return (
        <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
          To Be Confirmed
        </span>
      );
    }
    return <span>{text}</span>;
  }

  function renderTextSection(docId: string, index: string, title: string, key: TextFieldKey) {
    return (
      <div id={docId} className="px-6 py-6 sm:px-8 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-xs font-semibold text-indigo-600 tabular-nums">
              {index}
            </span>
            <h4 className="font-display text-base font-bold text-slate-900">{title}</h4>
          </div>
          <div className="flex items-center gap-1 no-print">
            <CopyButton
              text={`${title}\n${brief[key]}`}
              label="Copy"
              variant="subtle"
              theme="light"
              onCopied={() => onNotify(`${title} copied.`, 'success')}
              onCopyError={() => onNotify('Could not copy automatically.', 'error')}
            />
            <button
              type="button"
              onClick={() => startTextEdit(key)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer min-h-[34px]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
          </div>
        </div>

        <div className="mt-3 max-w-3xl sm:pl-7">
          {editingTextKey === key ? (
            <div className="space-y-3">
              <textarea
                rows={4}
                aria-label={`Edit ${title}`}
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => saveTextEdit(key)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTextKey(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {renderValueText(brief[key])}
            </p>
          )}
        </div>
      </div>
    );
  }

  function renderListBlock(
    label: string | null,
    key: ListFieldKey,
    dotColor = 'bg-indigo-500',
    copyLabel?: string
  ) {
    const isEditing = editingListSection === key;
    return (
      <div className="space-y-2.5">
        {label && (
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              {label}
            </h5>
            <div className="flex items-center gap-1 no-print">
              <CopyButton
                text={`${copyLabel ?? label}\n${brief[key].map((item) => `- ${item}`).join('\n')}`}
                label="Copy"
                variant="subtle"
                theme="light"
                onCopied={() => onNotify(`${copyLabel ?? label} copied.`, 'success')}
                onCopyError={() => onNotify('Could not copy automatically.', 'error')}
              />
              <button
                type="button"
                onClick={() => startListEdit(key)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-slate-900 cursor-pointer"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                Edit
              </button>
            </div>
          </div>
        )}

        {isEditing ? (
          <div className="space-y-2.5">
            {listDraft.map((item, idx) => (
              <div key={`${key}-draft-${idx}`} className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label={`${copyLabel ?? key} item ${idx + 1}`}
                  value={item}
                  onChange={(e) => {
                    const next = [...listDraft];
                    next[idx] = e.target.value;
                    setListDraft(next);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setListDraft((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove item ${idx + 1}`}
                  className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                placeholder="Add another item..."
                aria-label={`Add new item to ${copyLabel ?? key}`}
                value={newListItem}
                onChange={(e) => setNewListItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    appendListDraftItem();
                  }
                }}
                className="w-full rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={appendListDraftItem}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </button>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => saveListEdit(key)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditingListSection(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <ul className="space-y-2 text-sm leading-relaxed text-slate-700">
            {brief[key].map((item, idx) => (
              <li key={`${key}-${idx}`} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={`mt-2 h-1.5 w-1.5 rounded-full shrink-0 ${
                    isTbcText(item) ? 'bg-amber-500' : dotColor
                  }`}
                />
                <div className="flex-1">{renderValueText(item)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function renderListSection(
    docId: string,
    index: string,
    title: string,
    key: ListFieldKey,
    dotColor = 'bg-slate-400'
  ) {
    return (
      <div id={docId} className="px-6 py-6 sm:px-8 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-xs font-semibold text-indigo-600 tabular-nums">
              {index}
            </span>
            <h4 className="font-display text-base font-bold text-slate-900">{title}</h4>
          </div>
          <div className="flex items-center gap-1 no-print">
            <CopyButton
              text={`${title}\n${brief[key].map((item) => `- ${item}`).join('\n')}`}
              label="Copy"
              variant="subtle"
              theme="light"
              onCopied={() => onNotify(`${title} copied.`, 'success')}
              onCopyError={() => onNotify('Could not copy automatically.', 'error')}
            />
            <button
              type="button"
              onClick={() => startListEdit(key)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer min-h-[34px]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
          </div>
        </div>
        <div className="mt-3 max-w-3xl sm:pl-7">
          {renderListBlock(null, key, dotColor, title)}
        </div>
      </div>
    );
  }

  return (
    <section id="section-brief" aria-labelledby="brief-heading" className="space-y-5 scroll-mt-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Step 3 · Online Document Editor
          </p>
          <h2 id="brief-heading" className="font-display mt-1 text-2xl font-bold tracking-tight text-white">
            Project Brief Editor
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Clean white document surface ready to edit inline, print, or share. Missing items remain marked &ldquo;To Be Confirmed&rdquo;.
          </p>
        </div>
      </div>

      {/* Crisp White Document Surface inside the Dark Midnight Workspace */}
      <div className="overflow-hidden rounded-2xl bg-white text-slate-900 doc-surface">
        {/* Document Editor Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-6 no-print">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            {DOC_JUMP_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => jumpToDocSection(link.id)}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {link.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print / PDF
            </button>
            <CopyButton
              text={formatBriefAsText(projectTitle, brief)}
              label="Copy Brief"
              theme="light"
              onCopied={() => onNotify('Project brief copied to clipboard.', 'success')}
              onCopyError={() =>
                onNotify('Could not copy automatically. Please select and copy manually.', 'error')
              }
            />
          </div>
        </div>

        {/* Document Title Masthead */}
        <div className="border-b border-slate-200 bg-gradient-to-r from-slate-900 via-[#101A36] to-indigo-950 px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-2 text-xs font-medium text-violet-200">
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>BriefReady Project Brief Document</span>
          </div>

          {editingTitle ? (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                aria-label="Edit project title"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveTitle();
                  if (e.key === 'Escape') setEditingTitle(false);
                }}
                className="w-full max-w-lg rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-base font-semibold text-white focus:border-violet-300 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={saveTitle}
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-400 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(projectTitle);
                    setEditingTitle(false);
                  }}
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
              <h3 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {projectTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(projectTitle);
                  setEditingTitle(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 cursor-pointer shrink-0 no-print"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Title
              </button>
            </div>
          )}
        </div>

        {/* Visually Separated White & Soft-Grey Document Sections */}
        <div className="divide-y divide-slate-200/90">
          {renderTextSection('doc-overview', '01', 'Project Overview', 'overview')}
          <div className="bg-slate-50/55">
            {renderListSection('doc-objectives', '02', 'Objectives', 'objectives', 'bg-indigo-600')}
          </div>
          {renderTextSection('doc-audience', '03', 'Target Audience', 'targetAudience')}
          <div className="bg-slate-50/55">
            {renderListSection('doc-scope', '04', 'Scope of Work', 'scopeOfWork', 'bg-slate-600')}
          </div>

          <div id="doc-requirements" className="px-6 py-6 sm:px-8 scroll-mt-24">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs font-semibold text-indigo-600 tabular-nums">
                05
              </span>
              <h4 className="font-display text-base font-bold text-slate-900">Requirements</h4>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-5 sm:pl-7 lg:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/55 p-4">
                {renderListBlock(
                  'Confirmed Requirements',
                  'confirmedRequirements',
                  'bg-emerald-600',
                  'Confirmed Requirements'
                )}
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                {renderListBlock(
                  'Unclear Requirements',
                  'unclearRequirements',
                  'bg-amber-600',
                  'Unclear Requirements'
                )}
              </div>
            </div>
          </div>

          <div className="bg-slate-50/55">
            {renderListSection('doc-deliverables', '06', 'Expected Deliverables', 'expectedDeliverables', 'bg-indigo-600')}
          </div>
          {renderListSection('doc-missing', '07', 'Missing Information', 'missingInformation', 'bg-rose-600')}
          <div className="bg-slate-50/55">
            {renderListSection('doc-constraints', '08', 'Constraints and Deadlines', 'constraintsAndDeadlines', 'bg-slate-600')}
          </div>
        </div>
      </div>
    </section>
  );
}
