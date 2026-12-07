import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { autolinkPlainText } from '../../../utils/linkHelper';

interface LatexRendererProps {
  text: string;
  className?: string;
}

export const LatexRenderer: React.FC<LatexRendererProps> = ({ text, className = '' }) => {
  const html = useMemo(() => {
    if (!text) return '';
    try {
      // 1. Extract code blocks & inline code first so math/table/markdown don't parse inside code
      const { tokenized: noCode, codePlaceholders } = extractCodePlaceholders(text);
      // 2. Tokenize LaTeX math formulas so '|' inside math isn't split by table parsing
      const { tokenized, mathPlaceholders } = extractMathPlaceholders(noCode);
      // 3. Process markdown tables on the placeholder-protected text
      const withTables = processMarkdownTables(tokenized);
      // 4. Render markdown & restore placeholders
      return renderMixedWithPlaceholders(withTables, mathPlaceholders, codePlaceholders);
    } catch {
      return escapeHtml(text);
    }
  }, [text]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
      style={{ wordBreak: 'break-word' }}
    />
  );
};

function processMarkdownTables(input: string): string {
  const lines = input.split('\n');
  const outLines: string[] = [];
  let tableBuffer: string[] = [];
  let inTable = false;

  const flushTable = () => {
    if (tableBuffer.length >= 2) {
      outLines.push(convertTableBufferToHtml(tableBuffer));
    } else {
      outLines.push(...tableBuffer);
    }
    tableBuffer = [];
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length > 2) {
      inTable = true;
      tableBuffer.push(trimmed);
    } else {
      if (inTable) flushTable();
      outLines.push(lines[i]);
    }
  }
  if (inTable) flushTable();

  return outLines.join('\n');
}

function convertTableBufferToHtml(buffer: string[]): string {
  // Check if line 1 is separator |:---|:---|
  let headerRow: string | null = null;
  let bodyRows: string[] = [];

  const isSeparator = (line: string) => /^\|(\s*:?-+:?\s*\|)+$/.test(line);

  if (buffer.length >= 2 && isSeparator(buffer[1])) {
    headerRow = buffer[0];
    bodyRows = buffer.slice(2);
  } else {
    bodyRows = buffer;
  }

  const parseCells = (row: string) => {
    // Strip leading and trailing |
    const trimmed = row.replace(/^\|/, '').replace(/\|$/, '');
    return trimmed.split('|').map((c) => c.trim());
  };

  let html = '<div class="overflow-x-auto my-3 rounded-xl border border-slate-200 shadow-sm"><table class="min-w-full divide-y divide-slate-200 text-xs">';

  if (headerRow) {
    const headers = parseCells(headerRow);
    html += '<thead class="bg-slate-100 font-extrabold text-slate-700"><tr>';
    headers.forEach((h) => {
      html += `<th class="px-3.5 py-2.5 border-r border-slate-200 last:border-r-0">${renderMarkdown(h)}</th>`;
    });
    html += '</tr></thead>';
  }

  html += '<tbody class="divide-y divide-slate-100 bg-white">';
  bodyRows.forEach((r, idx) => {
    const cells = parseCells(r);
    html += `<tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}">`;
    cells.forEach((c) => {
      html += `<td class="px-3.5 py-2 border-r border-slate-100 last:border-r-0 text-slate-800">${renderMarkdown(c)}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table></div>';

  return html;
}

interface MathPlaceholder {
  type: 'display' | 'inline';
  content: string;
}

interface CodePlaceholder {
  type: 'block' | 'inline';
  lang?: string;
  content: string;
}

function extractCodePlaceholders(input: string): {
  tokenized: string;
  codePlaceholders: CodePlaceholder[];
} {
  const codePlaceholders: CodePlaceholder[] = [];
  let tokenized = '';
  let i = 0;

  const pushCode = (item: CodePlaceholder) => {
    const id = codePlaceholders.length;
    codePlaceholders.push(item);
    tokenized += `§§LC_CODE_${id}§§`;
  };

  while (i < input.length) {
    // 1. Fenced code block: ```lang?\n...\n```
    if (input.startsWith('```', i)) {
      const closeIdx = input.indexOf('```', i + 3);
      if (closeIdx !== -1) {
        const inner = input.slice(i + 3, closeIdx);
        const firstNewline = inner.indexOf('\n');
        let lang = '';
        let code = inner;
        if (firstNewline !== -1) {
          const maybeLang = inner.slice(0, firstNewline).trim();
          if (/^[a-zA-Z0-9_+-]{0,20}$/.test(maybeLang)) {
            lang = maybeLang;
            code = inner.slice(firstNewline + 1);
          }
        }
        pushCode({ type: 'block', lang, content: code.replace(/\n$/, '') });
        i = closeIdx + 3;
        continue;
      }
    }

    // 2. Inline code: `...` (single line)
    if (input[i] === '`' && (i === 0 || input[i - 1] !== '\\')) {
      let closeIdx = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\n' || input[j] === '\r') break;
        if (input[j] === '`' && input[j - 1] !== '\\') {
          closeIdx = j;
          break;
        }
      }
      if (closeIdx !== -1) {
        pushCode({ type: 'inline', content: input.slice(i + 1, closeIdx) });
        i = closeIdx + 1;
        continue;
      }
    }

    tokenized += input[i];
    i++;
  }

  return { tokenized, codePlaceholders };
}

function extractMathPlaceholders(input: string): {
  tokenized: string;
  mathPlaceholders: MathPlaceholder[];
} {
  const mathPlaceholders: MathPlaceholder[] = [];
  let tokenized = '';
  let i = 0;

  const pushMath = (type: 'display' | 'inline', content: string) => {
    const id = mathPlaceholders.length;
    mathPlaceholders.push({ type, content });
    tokenized += `§§LC_MATH_${id}§§`;
  };

  while (i < input.length) {
    // 1. $$...$$
    if (input.startsWith('$$', i)) {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        pushMath('display', input.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }

    // 2. \[...\]
    if (input.startsWith('\\[', i)) {
      const end = input.indexOf('\\]', i + 2);
      if (end !== -1) {
        pushMath('display', input.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }

    // 3. \(...\)
    if (input.startsWith('\\(', i)) {
      const end = input.indexOf('\\)', i + 2);
      if (end !== -1) {
        pushMath('inline', input.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }

    // 4. $...$ (single-line inline math, not whitespace-padded)
    if (input[i] === '$' && !input.startsWith('$$', i) && (i === 0 || input[i - 1] !== '\\')) {
      const nextChar = input[i + 1];
      if (nextChar !== undefined && !/\s/.test(nextChar)) {
        const end = findClosingDollar(input, i + 1);
        if (end !== -1 && !/\s/.test(input[end - 1])) {
          pushMath('inline', input.slice(i + 1, end));
          i = end + 1;
          continue;
        }
      }
    }

    tokenized += input[i];
    i++;
  }

  return { tokenized, mathPlaceholders };
}

function renderMixedWithPlaceholders(
  withTables: string,
  mathPlaceholders: MathPlaceholder[],
  codePlaceholders: CodePlaceholder[]
): string {
  // Split around <div class="overflow-x-auto ...">...</table></div> blocks so non-table text still gets renderMarkdown
  const tableBlockRegex = /(<div class="overflow-x-auto my-3 rounded-xl border border-slate-200 shadow-sm"><table[\s\S]*?<\/table><\/div>)/g;
  const parts = withTables.split(tableBlockRegex);

  let html = parts
    .map((part) => {
      if (!part) return '';
      if (part.startsWith('<div class="overflow-x-auto my-3 rounded-xl border border-slate-200 shadow-sm"><table')) {
        return part;
      }
      return renderMarkdown(part);
    })
    .join('');

  html = html.replace(/§§LC_MATH_(\d+)§§/g, (_, idxStr) => {
    const token = mathPlaceholders[Number(idxStr)];
    if (!token) return '';
    try {
      return katex.renderToString(token.content.trim(), {
        displayMode: token.type === 'display',
        throwOnError: false,
        output: 'htmlAndMathml',
      });
    } catch {
      return escapeHtml(token.content);
    }
  });

  html = html.replace(/§§LC_CODE_(\d+)§§/g, (_, idxStr) => {
    const token = codePlaceholders[Number(idxStr)];
    if (!token) return '';
    const escaped = escapeHtml(token.content);
    if (token.type === 'block') {
      const langBadge = token.lang
        ? `<div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 select-none">${escapeHtml(token.lang)}</div>`
        : '';
      return `<pre class="my-2 p-3 rounded-xl bg-slate-900/95 text-slate-100 border border-slate-700/70 overflow-x-auto text-xs font-mono leading-relaxed text-left">${langBadge}<code>${escaped}</code></pre>`;
    }
    return `<code class="px-1.5 py-0.5 rounded-md bg-slate-500/20 text-inherit font-mono text-[0.88em] font-semibold border border-current/20">${escaped}</code>`;
  });

  // Clean up redundant <br/> immediately before/after block <pre> or table wrapper
  html = html.replace(/(?:<br\s*\/?>)+(<(?:pre|div class="overflow-x-auto)\b)/g, '$1');
  html = html.replace(/(<\/(?:pre|div)>)(?:<br\s*\/?>)+/g, '$1');

  return html;
}

function renderMarkdown(rawText: string): string {
  if (!rawText) return '';
  if (rawText.includes('<table')) return rawText;

  let safe = escapeHtml(rawText);

  // Headers (inherit foreground color so headings stay legible on both light & dark surfaces)
  safe = safe.replace(/^### (.*$)/gim, '<h4 class="text-[0.95em] font-black text-inherit mt-2 mb-1 text-left">$1</h4>');
  safe = safe.replace(/^## (.*$)/gim, '<h3 class="text-[1.05em] font-black text-inherit mt-2.5 mb-1 text-left">$1</h3>');
  safe = safe.replace(/^# (.*$)/gim, '<h2 class="text-[1.15em] font-black text-inherit mt-3 mb-1.5 text-left">$1</h2>');

  // Blockquotes (match escaped &gt; since escapeHtml ran above)
  safe = safe.replace(/^&gt; (.*$)/gim, '<blockquote class="border-l-4 border-blue-400 pl-3 my-1.5 italic opacity-90 bg-slate-500/10 py-1 rounded-r text-left">$1</blockquote>');

  // Bold & Italic (avoid touching math/code tokens and preserve theme contrast via text-inherit)
  safe = safe.replace(/\*\*\*(.+?)\*\*\*/g, '<strong class="font-extrabold text-inherit"><em>$1</em></strong>');
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong class="font-extrabold text-inherit">$1</strong>');
  safe = safe.replace(/(^|[^\w*])\*([^\s*][^*]*?[^\s*]|[^\s*])\*(?=[^\w*]|$)/g, '$1<em class="italic">$2</em>');

  // Underline
  safe = safe.replace(/__(.+?)__/g, '<u class="underline decoration-current/50 decoration-1">$1</u>');

  // Underscore italic
  safe = safe.replace(/(^|[^\w_])_([^\s_][^_\n]*?[^\s_]|[^\s_])_(?=[^\w_]|$)/g, '$1<em class="italic">$2</em>');

  // Strikethrough
  safe = safe.replace(/~~(.+?)~~/g, '<del class="line-through opacity-75">$1</del>');

  // Bullet lists
  safe = safe.replace(/^\s*[-*] (.*$)/gim, '<div class="flex items-start gap-2 ml-1 my-0.5 text-left"><span class="opacity-80 font-bold leading-snug select-none">•</span><span class="flex-1">$1</span></div>');

  // Numbered lists (1. Item)
  safe = safe.replace(/^\s*(\d+)\. (.*$)/gim, '<div class="flex items-start gap-1.5 ml-1 my-0.5 text-left"><span class="opacity-85 font-mono font-bold text-[0.9em] leading-snug select-none">$1.</span><span class="flex-1">$2</span></div>');

  // Dọn dẹp URL thừa bị chèn phía sau liên kết có tên: [Tên](URL) (URL) hoặc [Tên](URL) URL -> [Tên](URL)
  safe = safe.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)\s*(?:\(\s*(https?:\/\/[^\s)]+|\/[^\s)]*)\s*\)|((?:https?:\/\/|\/)[^\s<>"'()]+))/gi,
    (match, title, url1, url2, url3) => {
      const trailingUrl = (url2 || url3 || '').trim().replace(/\/+$/, '');
      const mainUrl = (url1 || '').trim().replace(/\/+$/, '');
      if (trailingUrl && (trailingUrl === mainUrl || trailingUrl.endsWith(mainUrl) || mainUrl.endsWith(trailingUrl))) {
        return `[${title}](${url1})`;
      }
      return match;
    }
  );

  // Links: [text](url)
  safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:text-blue-400 underline font-semibold inline-flex items-center gap-0.5">$1</a>');

  // Auto-link: Tự nhận diện link (https://, http://, www.) để cho phép nhấp vào
  safe = autolinkPlainText(safe);

  // Remove redundant newline immediately following block-level HTML tags so lists/headings/blocks don't double-space
  safe = safe.replace(/(<\/(?:h2|h3|h4|blockquote|div)>)\n/g, '$1');
  safe = safe.replace(/\n(<div class="flex items-start|<h[234]\b|<blockquote\b)/g, '$1');

  // Line breaks
  safe = safe.replace(/\n/g, '<br/>');

  return safe;
}

function findClosingDollar(str: string, startIndex: number): number {
  for (let idx = startIndex; idx < str.length; idx++) {
    if (str[idx] === '\n' || str[idx] === '\r') return -1;
    if (str[idx] === '$' && str[idx - 1] !== '\\') {
      if (str[idx + 1] === '$') continue;
      return idx;
    }
  }
  return -1;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
