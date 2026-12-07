import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LatexRenderer } from '../components/LatexRenderer';

describe('LatexRenderer', () => {
  it('renders KaTeX formulas containing | inside Markdown tables without splitting columns', () => {
    const md = [
      '| Biểu thức | Giá trị |',
      '| :--- | :--- |',
      '| $|x| + |y|$ | $5$ |',
    ].join('\n');

    const html = renderToStaticMarkup(<LatexRenderer text={md} />);
    expect(html).toContain('<table');
    expect(html).toContain('katex');
    // Should have exactly 2 <td> cells in the body row, not split on '|' inside $|x| + |y|$
    const tdMatches = html.match(/<td\b/g) || [];
    expect(tdMatches).toHaveLength(2);
  });

  it('does not swallow multi-line prose between literal currency $ signs', () => {
    const text = 'Giá vé là $10 cho học sinh.\nGiá vé là $20 cho người lớn.';
    const html = renderToStaticMarkup(<LatexRenderer text={text} />);
    expect(html).not.toContain('katex');
    expect(html).toContain('Giá vé là $10 cho học sinh.');
    expect(html).toContain('Giá vé là $20 cho người lớn.');
  });

  it('escapes HTML around tables', () => {
    const text = '<script>alert(1)</script>\n\n| A | B |\n|---|---|\n| 1 | 2 |';
    const html = renderToStaticMarkup(<LatexRenderer text={text} />);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('renders bold/headings with text-inherit (safe for dark backgrounds), blockquotes, and fenced code blocks without parsing $ inside code', () => {
    const md = [
      '# Tiêu đề chính',
      '> Trích dẫn quan trọng',
      '**Từ khóa in đậm** và _nghiêng_',
      '```python',
      'price = "$100 + $200"',
      'print(price)',
      '```',
      '- Mục danh sách 1',
      '- Mục danh sách 2',
    ].join('\n');

    const html = renderToStaticMarkup(<LatexRenderer text={md} />);
    expect(html).toContain('<h2');
    expect(html).toContain('text-inherit');
    expect(html).not.toContain('text-slate-900');
    expect(html).toContain('<blockquote');
    expect(html).toContain('<strong');
    expect(html).toContain('<em');
    expect(html).toContain('<pre');
    expect(html).toContain('price = &quot;$100 + $200&quot;');
    expect(html).not.toContain('katex');
    expect(html).toContain('Mục danh sách 1');
  });
});
