/**
 * richMarkdownBridge.ts — Lossless bridge between Markdown+LaTeX strings
 * (used by Exam, LatexRenderer, ExamReader, AI audit) and TipTap HTML/JSON
 * (used by LCRichEditor).
 */

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Convert a Markdown + LaTeX string into TipTap-compatible HTML.
 * If the input already looks like TipTap HTML, returns it directly.
 */
export function markdownLatexToTiptapHtml(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (/^<(p|div|h[1-6]|ul|ol|blockquote)\b/i.test(trimmed)) {
    return input;
  }

  // Extract math tokens first so markdown rules don't touch LaTeX symbols like * or _
  const mathTokens: { type: 'inline' | 'block'; latex: string }[] = [];
  let tokenized = '';
  let i = 0;

  while (i < input.length) {
    if (input.startsWith('$$', i)) {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1 && end > i + 1) {
        const idx = mathTokens.length;
        mathTokens.push({ type: 'block', latex: input.slice(i + 2, end).trim() });
        tokenized += `@@LC_TIPTAP_MATH_${idx}@@`;
        i = end + 2;
        continue;
      }
    }
    if (input.startsWith('\\[', i)) {
      const end = input.indexOf('\\]', i + 2);
      if (end !== -1) {
        const idx = mathTokens.length;
        mathTokens.push({ type: 'block', latex: input.slice(i + 2, end).trim() });
        tokenized += `@@LC_TIPTAP_MATH_${idx}@@`;
        i = end + 2;
        continue;
      }
    }
    if (input.startsWith('\\(', i)) {
      const end = input.indexOf('\\)', i + 2);
      if (end !== -1) {
        const idx = mathTokens.length;
        mathTokens.push({ type: 'inline', latex: input.slice(i + 2, end).trim() });
        tokenized += `@@LC_TIPTAP_MATH_${idx}@@`;
        i = end + 2;
        continue;
      }
    }
    if (input[i] === '$' && !input.startsWith('$$', i) && (i === 0 || input[i - 1] !== '\\')) {
      const next = input[i + 1];
      if (next !== undefined && !/\s/.test(next)) {
        let end = -1;
        for (let j = i + 1; j < input.length; j++) {
          if (input[j] === '\n' || input[j] === '\r') break;
          if (input[j] === '$' && input[j - 1] !== '\\' && input[j + 1] !== '$') {
            end = j;
            break;
          }
        }
        if (end !== -1 && !/\s/.test(input[end - 1])) {
          const idx = mathTokens.length;
          mathTokens.push({ type: 'inline', latex: input.slice(i + 1, end).trim() });
          tokenized += `@@LC_TIPTAP_MATH_${idx}@@`;
          i = end + 1;
          continue;
        }
      }
    }
    tokenized += input[i];
    i++;
  }

  const formatInline = (rawLine: string): string => {
    let s = escapeHtml(rawLine);
    // Images ![alt](url)
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
      return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" />`;
    });
    // Links [text](url)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => {
      return `<a href="${escapeAttr(href)}">${text}</a>`;
    });
    // Inline code `code`
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Bold+Italic ***text***
    s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    // Bold **text**
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Underline __text__
    s = s.replace(/__(.+?)__/g, '<u>$1</u>');
    // Italic *text*
    s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // Strikethrough ~~text~~
    s = s.replace(/~~(.+?)~~/g, '<s>$1</s>');
    // Restore math nodes
    s = s.replace(/@@LC_TIPTAP_MATH_(\d+)@@/g, (_, idxStr) => {
      const tok = mathTokens[Number(idxStr)];
      if (!tok) return '';
      if (tok.type === 'block') {
        return `<span data-type="inline-math" data-latex="${escapeAttr(tok.latex)}"></span>`;
      }
      return `<span data-type="inline-math" data-latex="${escapeAttr(tok.latex)}"></span>`;
    });
    return s;
  };

  const lines = tokenized.split('\n');
  const blocks: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      blocks.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      blocks.push('</ol>');
      inOl = false;
    }
  };

  for (const line of lines) {
    const trimmedLine = line.trim();
    const standaloneMathMatch = trimmedLine.match(/^@@LC_TIPTAP_MATH_(\d+)@@$/);
    if (standaloneMathMatch) {
      const tok = mathTokens[Number(standaloneMathMatch[1])];
      if (tok && tok.type === 'block') {
        closeLists();
        blocks.push(`<div data-type="block-math" data-latex="${escapeAttr(tok.latex)}"></div>`);
        continue;
      }
    }

    if (/^###\s+/.test(line)) {
      closeLists();
      blocks.push(`<h3>${formatInline(line.replace(/^###\s+/, ''))}</h3>`);
    } else if (/^##\s+/.test(line)) {
      closeLists();
      blocks.push(`<h2>${formatInline(line.replace(/^##\s+/, ''))}</h2>`);
    } else if (/^#\s+/.test(line)) {
      closeLists();
      blocks.push(`<h1>${formatInline(line.replace(/^#\s+/, ''))}</h1>`);
    } else if (/^>\s+/.test(line)) {
      closeLists();
      blocks.push(`<blockquote><p>${formatInline(line.replace(/^>\s+/, ''))}</p></blockquote>`);
    } else if (/^[-*]\s+/.test(line)) {
      if (inOl) {
        blocks.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        blocks.push('<ul>');
        inUl = true;
      }
      blocks.push(`<li><p>${formatInline(line.replace(/^[-*]\s+/, ''))}</p></li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) {
        blocks.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        blocks.push('<ol>');
        inOl = true;
      }
      blocks.push(`<li><p>${formatInline(line.replace(/^\d+\.\s+/, ''))}</p></li>`);
    } else {
      closeLists();
      if (!line) {
        blocks.push('<p></p>');
      } else {
        blocks.push(`<p>${formatInline(line)}</p>`);
      }
    }
  }
  closeLists();

  return blocks.join('');
}

interface TipTapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, any>;
  marks?: { type: string; attrs?: Record<string, any> }[];
  content?: TipTapNode[];
}

function serializeInlineNodes(nodes?: TipTapNode[]): string {
  if (!nodes || nodes.length === 0) return '';
  return nodes
    .map((node) => {
      if (node.type === 'inlineMath') {
        const latex = String(node.attrs?.latex || '').trim();
        return latex ? `$${latex}$` : '';
      }
      if (node.type === 'blockMath') {
        const latex = String(node.attrs?.latex || '').trim();
        return latex ? `$$${latex}$$` : '';
      }
      if (node.type === 'hardBreak') {
        return '\n';
      }
      if (node.type === 'image') {
        const src = String(node.attrs?.src || '');
        const alt = String(node.attrs?.alt || 'image');
        return src ? `![${alt}](${src})` : '';
      }
      if (node.type === 'text') {
        let out = node.text || '';
        const marks = node.marks || [];
        const linkMark = marks.find((m) => m.type === 'link');
        if (marks.some((m) => m.type === 'code')) out = `\`${out}\``;
        if (marks.some((m) => m.type === 'bold')) out = `**${out}**`;
        if (marks.some((m) => m.type === 'italic')) out = `*${out}*`;
        if (marks.some((m) => m.type === 'underline')) out = `__${out}__`;
        if (marks.some((m) => m.type === 'strike')) out = `~~${out}~~`;
        if (linkMark && linkMark.attrs?.href) {
          out = `[${out}](${linkMark.attrs.href})`;
        }
        return out;
      }
      if (node.content) {
        return serializeInlineNodes(node.content);
      }
      return '';
    })
    .join('');
}

/**
 * Convert a TipTap JSON document into clean Markdown + LaTeX string.
 */
export function tiptapJsonToMarkdownLatex(doc: TipTapNode | null | undefined): string {
  if (!doc || !Array.isArray(doc.content)) return '';

  const lines: string[] = [];

  for (const node of doc.content) {
    if (node.type === 'paragraph') {
      lines.push(serializeInlineNodes(node.content));
    } else if (node.type === 'heading') {
      const level = Math.min(3, Math.max(1, Number(node.attrs?.level || 1)));
      lines.push(`${'#'.repeat(level)} ${serializeInlineNodes(node.content)}`);
    } else if (node.type === 'blockMath') {
      const latex = String(node.attrs?.latex || '').trim();
      lines.push(latex ? `$$${latex}$$` : '');
    } else if (node.type === 'blockquote') {
      const inner = (node.content || [])
        .map((c) => `> ${serializeInlineNodes(c.content)}`)
        .join('\n');
      lines.push(inner);
    } else if (node.type === 'bulletList') {
      const items = (node.content || []).map(
        (li) => `- ${(li.content || []).map((c) => serializeInlineNodes(c.content)).join(' ')}`
      );
      lines.push(items.join('\n'));
    } else if (node.type === 'orderedList') {
      const items = (node.content || []).map(
        (li, idx) =>
          `${idx + 1}. ${(li.content || []).map((c) => serializeInlineNodes(c.content)).join(' ')}`
      );
      lines.push(items.join('\n'));
    } else if (node.type === 'image') {
      const src = String(node.attrs?.src || '');
      const alt = String(node.attrs?.alt || 'image');
      if (src) lines.push(`![${alt}](${src})`);
    } else if (node.type === 'codeBlock') {
      const codeText = serializeInlineNodes(node.content);
      lines.push(`\`\`\`\n${codeText}\n\`\`\``);
    } else if (node.content) {
      lines.push(serializeInlineNodes(node.content));
    }
  }

  return lines.join('\n').replace(/\n+$/, '');
}
