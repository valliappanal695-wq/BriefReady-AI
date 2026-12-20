import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Lightbulb,
  Pencil,
  Plus,
  Quote,
  Trash2,
  X,
} from 'lucide-react';
import type { AnalysisItem, BriefAnalysisResult } from '../types/brief';
import { formatAnalysisAsText, isQuoteVerbatim } from '../utils/formatting';
import { CopyButton } from './CopyButton';

type CategoryKey = 'confirmed' | 'unclear' | 'missing';
type FilterMode = 'all' | CategoryKey;

interface AnalysisViewProps {
  result: BriefAnalysisResult;
  sourceText: string;
  initialFilter?: FilterMode;
  onUpdateCategory: (category: CategoryKey, items: AnalysisItem[]) => void;
  onResolveMissing?: (itemId: string) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const CATEGORY_META: Record<
  CategoryKey,
  {
    kicker: string;
    title: string;
    subtitle: string;
    cardBorder: string;
    headerClass: string;
    iconBoxClass: string;
    numberClass: string;
    kickerClass: string;
    quoteBoxClass: string;
    quoteIconClass: string;
    hoverBorder: string;
    emptyText: string;
    Icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    kicker: 'Confirmed',
    title: 'Clearly Stated Requirements',
    subtitle: 'Facts backed directly by the original request',
    cardBorder: 'border-emerald-500/30',
    headerClass: 'bg-gradient-to-br from-emerald-500/[0.14] via-emerald-500/[0.06] to-transparent border-slate-800/80',
    iconBoxClass: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30',
    numberClass: 'text-emerald-300',
    kickerClass: 'text-emerald-300',
    quoteBoxClass: 'bg-emerald-500/[0.07] border-emerald-500/25 text-emerald-50',
    quoteIconClass: 'text-emerald-300',
    hoverBorder: 'hover:border-emerald-400/45',
    emptyText: 'No clearly confirmed requirements were found in this request.',
    Icon: CheckCircle2,
  },
  unclear: {
    kicker: 'Unclear',
    title: 'Vague or Confusing Points',
    subtitle: 'Needs clarification before quoting or building',
    cardBorder: 'border-amber-500/30',
    headerClass: 'bg-gradient-to-br from-amber-500/[0.14] via-amber-500/[0.06] to-transparent border-slate-800/80',
    iconBoxClass: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30',
    numberClass: 'text-amber-300',
    kickerClass: 'text-amber-300',
    quoteBoxClass: 'bg-amber-500/[0.07] border-amber-500/25 text-amber-50',
    quoteIconClass: 'text-amber-300',
    hoverBorder: 'hover:border-amber-400/45',
    emptyText: 'No vague or ambiguous statements were flagged.',
    Icon: AlertTriangle,
  },
  missing: {
    kicker: 'Missing',
    title: 'Details Not Provided',
    subtitle: 'Important decisions absent from the client text',
    cardBorder: 'border-rose-500/30',
    headerClass: 'bg-gradient-to-br from-rose-500/[0.14] via-rose-500/[0.06] to-transparent border-slate-800/80',
    iconBoxClass: 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/30',
    numberClass: 'text-rose-300',
    kickerClass: 'text-rose-300',
    quoteBoxClass: 'bg-rose-500/[0.07] border-rose-500/25 text-rose-50',
    quoteIconClass: 'text-rose-300',
    hoverBorder: 'hover:border-rose-400/45',
    emptyText: 'No major missing details were identified.',
    Icon: HelpCircle,
  },
};

export function AnalysisView({
  result,
  sourceText,
  initialFilter = 'all',
  onUpdateCategory,
  onResolveMissing,
  onNotify,
}: AnalysisViewProps) {
  const [filter, setFilter] = useState<FilterMode>(initialFilter);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);
  // Track collapsed quote IDs so evidence defaults open for immediate clarity,
  // while allowing users to smoothly collapse or expand any item.
  const [collapsedQuotes, setCollapsedQuotes] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<{
    category: CategoryKey;
    id: string;
    title: string;
    detail: string;
    quote: string;
  } | null>(null);
  const [addingCategory, setAddingCategory] = useState<CategoryKey | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [newQuote, setNewQuote] = useState('');

  const visibleCategories: CategoryKey[] =
    filter === 'all' ? ['confirmed', 'unclear', 'missing'] : [filter];

  const allQuoteIds = [
    ...result.confirmed.filter((i) => i.quote).map((i) => i.id),
    ...result.unclear.filter((i) => i.quote).map((i) => i.id),
  ];
  const anyExpanded = allQuoteIds.some((id) => !collapsedQuotes[id]);

  function toggleAllQuotes() {
    if (anyExpanded) {
      const next: Record<string, boolean> = {};
      for (const id of allQuoteIds) next[id] = true;
      setCollapsedQuotes(next);
    } else {
      setCollapsedQuotes({});
    }
  }

  function toggleQuote(id: string) {
    setCollapsedQuotes((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function startEdit(category: CategoryKey, item: AnalysisItem) {
    setEditing({
      category,
      id: item.id,
      title: item.title,
      detail: item.detail,
      quote: item.quote,
    });
  }

  function saveEdit() {
    if (!editing) return;
    if (!editing.title.trim()) {
      onNotify('Please enter a title before saving.', 'error');
      return;
    }
    const updated = result[editing.category].map((item) =>
      item.id === editing.id
        ? {
            ...item,
            title: editing.title.trim(),
            detail: editing.detail.trim(),
            quote: editing.category === 'missing' ? '' : editing.quote.trim(),
          }
        : item
    );
    onUpdateCategory(editing.category, updated);
    setEditing(null);
    onNotify('Analysis item updated.', 'success');
  }

  function removeItem(category: CategoryKey, id: string) {
    const updated = result[category].filter((item) => item.id !== id);
    onUpdateCategory(category, updated);
    onNotify('Analysis item removed.', 'success');
  }

  function addItem(category: CategoryKey) {
    if (!newTitle.trim()) {
      onNotify('Please enter a short heading for the new item.', 'error');
      return;
    }
    const item: AnalysisItem = {
      id: `${category}-${Date.now()}`,
      title: newTitle.trim(),
      detail: newDetail.trim(),
      quote: category === 'missing' ? '' : newQuote.trim(),
    };
    onUpdateCategory(category, [...result[category], item]);
    setNewTitle('');
    setNewDetail('');
    setNewQuote('');
    setAddingCategory(null);
    onNotify(`Added item to ${CATEGORY_META[category].kicker}.`, 'success');
  }

  return (
    <section id="section-analysis" aria-labelledby="analysis-heading" className="space-y-6 scroll-mt-24">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Step 2 · AI Intelligence Dashboard
          </p>
          <h2 id="analysis-heading" className="font-display mt-1 text-2xl font-bold tracking-tight text-white">
            Requirements Breakdown
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Confirmed facts, unclear wording, and missing details separated with expandable client quote evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div
            role="group"
            aria-label="Filter requirement categories"
            className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-800 bg-slate-900/90 p-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'confirmed', label: `Confirmed (${result.confirmed.length})` },
                { id: 'unclear', label: `Unclear (${result.unclear.length})` },
                { id: 'missing', label: `Missing (${result.missing.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer tabular-nums ${
                  filter === opt.id
                    ? 'bg-slate-800 text-white shadow-xs ring-1 ring-white/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {allQuoteIds.length > 0 && (
            <button
              type="button"
              onClick={toggleAllQuotes}
              className="rounded-lg border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[34px]"
            >
              {anyExpanded ? 'Collapse Quotes' : 'Expand Quotes'}
            </button>
          )}

          <CopyButton
            text={formatAnalysisAsText(result)}
            label="Copy Analysis"
            theme="dark"
            onCopied={() => onNotify('Requirements analysis copied to clipboard.', 'success')}
            onCopyError={() =>
              onNotify('Could not copy automatically. Please select and copy manually.', 'error')
            }
          />
        </div>
      </div>

      {/* Three Distinctive Intelligence Cards */}
      <div
        className={`grid grid-cols-1 gap-6 items-stretch ${
          filter === 'all' ? 'lg:grid-cols-3' : 'max-w-3xl'
        }`}
      >
        {visibleCategories.map((category) => {
          const meta = CATEGORY_META[category];
          const items = result[category];
          const CategoryIcon = meta.Icon;
          const isAdding = addingCategory === category;

          return (
            <div
              key={category}
              className={`flex flex-col overflow-hidden rounded-2xl border dark-card transition-all duration-200 ${meta.cardBorder} ${meta.hoverBorder}`}
            >
              {/* Card Header with Large Number Indicator */}
              <div className={`border-b px-6 py-5 ${meta.headerClass}`}>
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${meta.iconBoxClass}`}
                  >
                    <CategoryIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className={`font-mono text-3xl font-bold leading-none tabular-nums ${meta.numberClass}`}>
                    {String(items.length).padStart(2, '0')}
                  </span>
                </div>
                <p className={`mt-4 text-xs font-bold tracking-wider uppercase ${meta.kickerClass}`}>
                  {meta.kicker}
                </p>
                <h3 className="font-display mt-0.5 text-base font-bold text-white leading-snug">
                  {meta.title}
                </h3>
                <p className="mt-1 text-xs text-slate-400">{meta.subtitle}</p>
              </div>

              {/* Items List */}
              <div className="flex flex-1 flex-col divide-y divide-slate-800/80 px-5">
                {items.length === 0 ? (
                  <p className="py-8 text-sm text-slate-400">{meta.emptyText}</p>
                ) : (
                  items.map((item) => {
                    const isEditingThis =
                      editing?.category === category && editing.id === item.id;
                    const quoteMatches =
                      item.quote.trim().length > 0 && isQuoteVerbatim(item.quote, sourceText);
                    const isQuoteOpen = !collapsedQuotes[item.id];

                    if (isEditingThis && editing) {
                      return (
                        <div key={item.id} className="space-y-3 py-4">
                          <div>
                            <label
                              htmlFor={`edit-title-${item.id}`}
                              className="block text-xs font-medium text-slate-300"
                            >
                              Heading
                            </label>
                            <input
                              id={`edit-title-${item.id}`}
                              type="text"
                              value={editing.title}
                              onChange={(e) =>
                                setEditing({ ...editing, title: e.target.value })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-detail-${item.id}`}
                              className="block text-xs font-medium text-slate-300"
                            >
                              Explanation
                            </label>
                            <textarea
                              id={`edit-detail-${item.id}`}
                              rows={3}
                              value={editing.detail}
                              onChange={(e) =>
                                setEditing({ ...editing, detail: e.target.value })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                            />
                          </div>
                          {category !== 'missing' && (
                            <div>
                              <label
                                htmlFor={`edit-quote-${item.id}`}
                                className="block text-xs font-medium text-slate-300"
                              >
                                Original client phrase
                              </label>
                              <input
                                id={`edit-quote-${item.id}`}
                                type="text"
                                value={editing.quote}
                                onChange={(e) =>
                                  setEditing({ ...editing, quote: e.target.value })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                              />
                            </div>
                          )}
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <article key={item.id} className="group py-4">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold leading-snug text-slate-100">
                            {item.title}
                          </h4>
                          <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-60 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity no-print">
                            <button
                              type="button"
                              onClick={() => startEdit(category, item)}
                              aria-label={`Edit ${item.title}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(category, item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {item.detail && (
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                            {item.detail}
                          </p>
                        )}

                        {category !== 'missing' && item.source === 'resolution' && (
                          <div className="mt-3 rounded-xl border border-violet-500/30 bg-violet-500/[0.08] px-3.5 py-2.5 text-xs leading-relaxed text-violet-100">
                            <p className="font-semibold text-violet-300">
                              Resolved via user input &middot; Original client message unchanged
                            </p>
                            {item.resolutionNote && (
                              <p className="mt-1 text-slate-200">{item.resolutionNote}</p>
                            )}
                          </div>
                        )}

                        {category === 'missing' && onResolveMissing && (
                          <div className="mt-3 no-print">
                            <button
                              type="button"
                              onClick={() => onResolveMissing(item.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 hover:text-white cursor-pointer"
                            >
                              <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              Resolve This
                            </button>
                          </div>
                        )}

                        {category !== 'missing' && item.quote && (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={() => toggleQuote(item.id)}
                              aria-expanded={isQuoteOpen}
                              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Quote className={`h-3 w-3 shrink-0 ${meta.quoteIconClass}`} aria-hidden="true" />
                                Client evidence · {quoteMatches ? 'Exact phrase' : 'Excerpt'}
                              </span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                                  isQuoteOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>

                            <div className="accordion-panel" data-open={isQuoteOpen}>
                              <div className="accordion-inner">
                                <div className={`mt-1.5 rounded-xl border px-3.5 py-2.5 text-xs italic leading-relaxed ${meta.quoteBoxClass}`}>
                                  &ldquo;{item.quote}&rdquo;
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>

              {/* Add Item Footer */}
              <div className="mt-auto border-t border-slate-800/80 bg-slate-950/35 px-5 py-3.5 no-print">
                {isAdding ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      placeholder="Short requirement heading"
                      aria-label={`New ${meta.kicker} item title`}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      placeholder="Details or context"
                      aria-label={`New ${meta.kicker} item details`}
                      value={newDetail}
                      onChange={(e) => setNewDetail(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    {category !== 'missing' && (
                      <input
                        type="text"
                        placeholder="Original client phrase (optional)"
                        aria-label={`Original quote for new ${meta.kicker} item`}
                        value={newQuote}
                        onChange={(e) => setNewQuote(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                      />
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addItem(category)}
                        className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer"
                      >
                        Add Item
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCategory(null);
                          setNewTitle('');
                          setNewDetail('');
                          setNewQuote('');
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingCategory(category)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-violet-300 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add to {meta.kicker}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
