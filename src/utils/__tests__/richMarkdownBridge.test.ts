import { describe, it, expect } from 'vitest';
import {
  markdownLatexToTiptapHtml,
  tiptapJsonToMarkdownLatex,
} from '../richMarkdownBridge';

describe('richMarkdownBridge', () => {
  it('converts Markdown and inline/block LaTeX to TipTap HTML', () => {
    const md = 'Cho **phương trình** $x^2 - 4 = 0$ với nghiệm:\n$$x = \\pm 2$$';
    const html = markdownLatexToTiptapHtml(md);

    expect(html).toContain('<strong>phương trình</strong>');
    expect(html).toContain('data-type="inline-math"');
    expect(html).toContain('data-latex="x^2 - 4 = 0"');
    expect(html).toContain('data-type="block-math"');
    expect(html).toContain('data-latex="x = \\pm 2"');
  });

  it('serializes TipTap JSON back to clean Markdown + LaTeX', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Tính ' },
            { type: 'text', text: 'nhanh', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' ' },
            { type: 'inlineMath', attrs: { latex: '\\frac{a}{b}' } },
          ],
        },
        {
          type: 'blockMath',
          attrs: { latex: 'E = mc^2' },
        },
      ],
    };

    const md = tiptapJsonToMarkdownLatex(doc);
    expect(md).toBe('Tính **nhanh** $\\frac{a}{b}$\n$$E = mc^2$$');
  });
});
