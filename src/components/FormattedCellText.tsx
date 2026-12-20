import { useEffect, useRef, useState } from 'react';
import { parseIndicatorCode } from '../utils/hierarchyUtils';

export interface HierarchyNodeItem {
  code?: string;
  text: string;
  level: number;
}

export type StructuredBlock =
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'bulleted'; items: string[] }
  | { kind: 'hierarchy'; items: HierarchyNodeItem[] }
  | { kind: 'paragraphs'; items: string[] };

const NUMBERED_LINE_RE = /^(\d{1,2})\s*[.)]\s+(.+)$/;
const BULLET_LINE_RE = /^[-•▪●*]\s+(.+)$/;

function tryParseHierarchyBlock(cleaned: string, lines: string[]): HierarchyNodeItem[] | null {
  // 1. Pecah berdasarkan baris baru, pemisah level " — ", atau "; " jika ada beberapa segmen
  let parts: string[] = [];
  let explicitEmDashSplit = false;

  if (lines.length > 1) {
    for (const line of lines) {
      if (line.includes(' — ')) {
        explicitEmDashSplit = true;
        parts.push(
          ...line
            .split(' — ')
            .map((p) => p.trim())
            .filter(Boolean)
        );
      } else {
        parts.push(line);
      }
    }
  } else if (cleaned.includes(' — ')) {
    explicitEmDashSplit = true;
    parts = cleaned
      .split(' — ')
      .map((p) => p.trim())
      .filter(Boolean);
  } else if (cleaned.includes('; ')) {
    parts = cleaned
      .split(/;\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
  } else {
    parts = [cleaned];
  }

  // 2. Pecah juga kode indikator yang muncul sejajar dalam satu baris (mis. "A.1 Literasi A.1.2 Sastra")
  const expandedParts: string[] = [];
  const inlineCodeSplitRe = /(?=(?:^|\s)[A-E]\.?\d+(?:\.\d+)*\b)/gi;
  for (const part of parts) {
    const subParts = part
      .split(inlineCodeSplitRe)
      .map((s) => s.trim())
      .filter(Boolean);
    if (subParts.length >= 2 && subParts.every((s) => Boolean(parseIndicatorCode(s)))) {
      expandedParts.push(...subParts);
    } else {
      expandedParts.push(part);
    }
  }

  if (expandedParts.length < 2) return null;

  const parsedParts = expandedParts.map((part) => ({
    raw: part,
    info: parseIndicatorCode(part),
  }));

  const codedCount = parsedParts.filter((p) => p.info !== null).length;

  // Bangun node hierarki jika ada >= 2 segmen berkode indikator, ATAU pemisah Level 1 — Level 2
  if (codedCount >= 2) {
    const minDepth = Math.min(
      ...parsedParts.filter((p) => p.info !== null).map((p) => p.info!.depth)
    );
    return parsedParts.map((p, idx) => {
      if (p.info) {
        const relLevel = Math.min(2, Math.max(0, p.info.depth - minDepth));
        return {
          code: p.info.normalizedCode,
          text: p.info.restText || p.info.normalizedCode,
          level: relLevel,
        };
      }
      return {
        text: p.raw,
        level: idx === 0 ? 0 : 1,
      };
    });
  }

  if (explicitEmDashSplit && expandedParts.length >= 2) {
    return parsedParts.map((p, idx) => {
      if (p.info) {
        return {
          code: p.info.normalizedCode,
          text: p.info.restText || p.info.normalizedCode,
          level: idx === 0 ? 0 : Math.min(2, Math.max(1, p.info.depth)),
        };
      }
      return {
        text: p.raw,
        level: idx === 0 ? 0 : 1,
      };
    });
  }

  return null;
}

/**
 * Mengurai teks sel Excel/pengguna agar numbering (1., 2., 3. / 1), 2)),
 * bullet, dan hierarki indikator turunan ke bawah (A.1 -> A.1.1 -> A.1.2) terbaca rapi.
 */
export function parseStructuredText(raw: string): StructuredBlock {
  const cleaned = String(raw || '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return { kind: 'paragraphs', items: [] };

  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Cek format multiline dengan numbering di awal baris
  if (lines.length > 0 && lines.some((l) => NUMBERED_LINE_RE.test(l))) {
    const items: { num: string; text: string }[] = [];
    let prefixText = '';
    for (const line of lines) {
      const m = line.match(NUMBERED_LINE_RE);
      if (m) {
        items.push({ num: m[1], text: m[2].trim() });
      } else if (items.length > 0) {
        items[items.length - 1].text += ` ${line}`;
      } else {
        prefixText = prefixText ? `${prefixText} ${line}` : line;
      }
    }
    if (items.length >= 1) {
      if (prefixText) {
        items.unshift({ num: '', text: prefixText });
      }
      return { kind: 'numbered', items };
    }
  }

  // 2. Cek format multiline dengan bullet (-, •, ▪, *)
  if (lines.length >= 2 && lines.filter((l) => BULLET_LINE_RE.test(l)).length >= 2) {
    const items: string[] = [];
    for (const line of lines) {
      const m = line.match(BULLET_LINE_RE);
      if (m) {
        items.push(m[1].trim());
      } else if (items.length > 0) {
        items[items.length - 1] += ` ${line}`;
      } else {
        items.push(line);
      }
    }
    return { kind: 'bulleted', items };
  }

  // 3. Cek numbering inline dalam satu paragraf (mis. "1. Pertama 2. Kedua 3. Ketiga")
  const inlineMarkerRe = /(?:^|[\s;])(\d{1,2})\s*[.)]\s+/g;
  const markers: { num: number; rawNum: string; start: number; contentStart: number }[] = [];
  let match: RegExpExecArray | null;
  while ((match = inlineMarkerRe.exec(cleaned)) !== null) {
    const beforeChar = match.index > 0 ? cleaned[match.index - 1] : '';
    const fullMatch = match[0];
    const numStr = match[1];
    const num = parseInt(numStr, 10);
    if (/[A-Za-z.]/.test(beforeChar) && fullMatch[0] !== ' ' && fullMatch[0] !== ';') {
      continue;
    }
    const markerStart =
      fullMatch.startsWith(' ') || fullMatch.startsWith(';') || fullMatch.startsWith('\n')
        ? match.index + 1
        : match.index;
    const prevChar = markerStart > 0 ? cleaned[markerStart - 1] : '';
    if (/[A-Za-z]/.test(prevChar)) continue;

    markers.push({
      num,
      rawNum: numStr,
      start: markerStart,
      contentStart: match.index + fullMatch.length,
    });
  }

  if (markers.length >= 2) {
    const startIdx = markers.findIndex((m) => m.num === 1);
    if (startIdx !== -1) {
      const seq: typeof markers = [markers[startIdx]];
      for (let i = startIdx + 1; i < markers.length; i++) {
        if (markers[i].num === seq[seq.length - 1].num + 1) {
          seq.push(markers[i]);
        }
      }
      if (seq.length >= 2) {
        const items: { num: string; text: string }[] = [];
        const intro = cleaned.slice(0, seq[0].start).replace(/[;\s]+$/, '').trim();
        if (intro) {
          items.push({ num: '', text: intro });
        }
        for (let i = 0; i < seq.length; i++) {
          const end = i + 1 < seq.length ? seq[i + 1].start : cleaned.length;
          const part = cleaned
            .slice(seq[i].contentStart, end)
            .replace(/[;\s]+$/, '')
            .trim();
          if (part) {
            items.push({ num: seq[i].rawNum, text: part });
          }
        }
        if (items.length >= 2) {
          return { kind: 'numbered', items };
        }
      }
    }
  }

  // 4. Cek hierarki kode indikator / turunan level ke bawah (mis. A.1 -> A.1.1 -> A.1.2)
  const hierarchy = tryParseHierarchyBlock(cleaned, lines);
  if (hierarchy) {
    return { kind: 'hierarchy', items: hierarchy };
  }

  return { kind: 'paragraphs', items: lines };
}

export interface InspirasiOption {
  index: number;
  num: string;
  text: string;
}

export function extractInspirasiOptions(raw: string): InspirasiOption[] {
  const parsed = parseStructuredText(raw);
  if (parsed.items.length === 0) return [];
  if (parsed.kind === 'numbered') {
    const numbered = parsed.items.filter((it) => Boolean(it.num));
    if (numbered.length > 0) {
      return numbered.map((it, i) => ({
        index: i,
        num: it.num,
        text: it.text.trim(),
      }));
    }
    return parsed.items.map((it, i) => ({
      index: i,
      num: String(i + 1),
      text: it.text.trim(),
    }));
  }
  if (parsed.kind === 'hierarchy') {
    return parsed.items.map((it, i) => ({
      index: i,
      num: it.code || String(i + 1),
      text: it.code ? `${it.code} ${it.text}`.trim() : it.text.trim(),
    }));
  }
  return parsed.items.map((it, i) => ({
    index: i,
    num: String(i + 1),
    text: it.trim(),
  }));
}

export function resolveSelectedInspirasi(
  inspirasi: string,
  selectedInspirasi?: string
): string {
  const options = extractInspirasiOptions(inspirasi);
  if (options.length === 0) return (selectedInspirasi || inspirasi || '').trim();
  if (selectedInspirasi) {
    const cleanSel = selectedInspirasi.trim().toLowerCase();
    const matched = options.find((opt) => opt.text.toLowerCase() === cleanSel);
    if (matched) return matched.text;
    if (options.length === 1) return options[0].text;
  }
  return options[0].text;
}

interface FormattedCellTextProps {
  text: string;
  placeholder?: string;
  align?: 'justify' | 'center' | 'left';
  indentDepth?: number;
  className?: string;
}

export function FormattedCellText({
  text,
  placeholder = '-',
  align = 'justify',
  indentDepth = 0,
  className = '',
}: FormattedCellTextProps) {
  const parsed = parseStructuredText(text);
  const alignCls =
    align === 'justify' ? 'text-justify' : align === 'center' ? 'text-center' : 'text-left';

  const wrapIndentCls =
    indentDepth >= 2
      ? 'pl-5 border-l-2 border-brand-200'
      : indentDepth === 1
        ? 'pl-2.5 border-l-2 border-brand-200'
        : '';

  if (parsed.items.length === 0) {
    return <span className={`text-slate-400 italic block ${alignCls}`}>{placeholder}</span>;
  }

  let content: React.ReactNode;

  if (parsed.kind === 'numbered') {
    content = (
      <div className={`space-y-1.5 text-left ${className}`}>
        {parsed.items.map((item, idx) =>
          item.num ? (
            <div key={idx} className="flex items-start gap-1.5 leading-relaxed">
              <span className="shrink-0 w-4 text-right font-semibold tabular-nums text-slate-500">
                {item.num}.
              </span>
              <span className={`flex-1 break-words ${align === 'justify' ? 'text-justify' : ''}`}>
                {item.text}
              </span>
            </div>
          ) : (
            <p key={idx} className={`leading-relaxed break-words font-medium ${alignCls}`}>
              {item.text}
            </p>
          )
        )}
      </div>
    );
  } else if (parsed.kind === 'bulleted') {
    content = (
      <div className={`space-y-1.5 text-left ${className}`}>
        {parsed.items.map((item, idx) => (
          <div key={idx} className="flex items-start gap-1.5 leading-relaxed">
            <span className="shrink-0 w-4 text-center font-semibold text-slate-400">•</span>
            <span className={`flex-1 break-words ${align === 'justify' ? 'text-justify' : ''}`}>
              {item}
            </span>
          </div>
        ))}
      </div>
    );
  } else if (parsed.kind === 'hierarchy') {
    content = (
      <div className={`space-y-1.5 ${className}`}>
        {parsed.items.map((node, idx) => {
          const levelCls =
            node.level >= 2
              ? 'pl-5 border-l-2 border-brand-200'
              : node.level === 1
                ? 'pl-2.5 border-l-2 border-brand-200'
                : '';
          return (
            <div key={idx} className={`flex items-start gap-1.5 leading-relaxed ${levelCls}`}>
              {node.level > 0 && (
                <span className="shrink-0 font-semibold text-brand-600 select-none">↳</span>
              )}
              <div className={`flex-1 min-w-0 break-words ${alignCls}`}>
                {node.code && (
                  <span className="font-mono font-semibold text-brand-700 mr-1.5">
                    {node.code}
                  </span>
                )}
                <span>{node.text}</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  } else {
    content = (
      <div className={`space-y-1.5 leading-relaxed break-words ${alignCls} ${className}`}>
        {parsed.items.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
      </div>
    );
  }

  if (indentDepth > 0) {
    return (
      <div className={`flex items-start gap-1.5 ${wrapIndentCls}`}>
        <span className="shrink-0 font-semibold text-brand-600 select-none leading-relaxed">
          ↳
        </span>
        <div className="flex-1 min-w-0">{content}</div>
      </div>
    );
  }

  return <>{content}</>;
}

interface EditableFormattedCellProps {
  value: string;
  placeholder?: string;
  title?: string;
  align?: 'justify' | 'center' | 'left';
  indentDepth?: number;
  textClassName?: string;
  onSave: (next: string) => void;
}

/**
 * Menampilkan seluruh teks secara utuh tanpa scrollbar dan mendukung numbering maupun turunan hierarki.
 * Klik sel untuk mengedit dengan textarea yang otomatis menyesuaikan tinggi (tanpa scroll).
 */
export function EditableFormattedCell({
  value,
  placeholder = 'Klik untuk mengisi...',
  title,
  align = 'justify',
  indentDepth = 0,
  textClassName = 'text-slate-700',
  onSave,
}: EditableFormattedCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  const handleAutoResize = () => {
    if (textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  };

  const commit = () => {
    setEditing(false);
    if (draft !== value) {
      onSave(draft);
    }
  };

  if (editing) {
    return (
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          handleAutoResize();
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setDraft(value);
            setEditing(false);
          } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            commit();
          }
        }}
        rows={1}
        placeholder={placeholder}
        className={`w-full overflow-hidden resize-none rounded-lg border border-brand-600 bg-white px-2 py-1.5 text-xs leading-relaxed outline-none shadow-xs ${
          align === 'justify' ? 'text-justify' : align === 'center' ? 'text-center' : 'text-left'
        } ${textClassName}`}
      />
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      title={title || 'Klik untuk mengedit'}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setEditing(true);
        }
      }}
      className="w-full rounded-lg px-1.5 py-1 hover:bg-slate-100/90 focus:outline-none focus:ring-1 focus:ring-brand-500 transition-colors cursor-text"
    >
      <FormattedCellText
        text={value}
        placeholder={placeholder}
        align={align}
        indentDepth={indentDepth}
        className={`text-xs ${textClassName}`}
      />
    </div>
  );
}
