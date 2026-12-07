import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, act } from '@testing-library/react';
import { LCRichEditor } from '../LCRichEditor';

function typeViaProseMirror(container: HTMLElement, text: string) {
  const pmEl = container.querySelector('.ProseMirror') as any;
  const view = pmEl?.pmViewDesc?.view || pmEl?.editor?.view;
  if (!view) throw new Error('ProseMirror view not found');
  act(() => {
    for (const ch of text) {
      const pos = view.state.selection.from;
      const handled = view.someProp('handleTextInput', (f: any) => f(view, pos, pos, ch));
      if (!handled) {
        view.dispatch(view.state.tr.insertText(ch, pos, pos));
      }
    }
  });
}

describe('LCRichEditor Markdown+LaTeX realtime', () => {
  it('renders bold and inline math from markdown value', () => {
    const { container } = render(
      <LCRichEditor
        value="Cho **phương trình** $x^2 - 9 = 0$"
        onChange={() => {}}
        outputFormat="markdown"
      />
    );
    expect(container.querySelector('strong')?.textContent).toBe('phương trình');
    expect(container.querySelector('[data-type="inline-math"]')).toBeTruthy();
  });

  it('converts **bold** and $math$ cleanly when controlled by parent state', () => {
    function ControlledWrapper() {
      const [val, setVal] = React.useState('');
      return (
        <LCRichEditor
          value={val}
          onChange={setVal}
          outputFormat="markdown"
        />
      );
    }

    const { container } = render(<ControlledWrapper />);
    typeViaProseMirror(container, 'Cho **phương trình** $x^2 - 9 = 0$');

    const strong = container.querySelector('strong');
    expect(strong?.textContent).toBe('phương trình');
    expect(container.querySelector('[data-type="inline-math"]')).toBeTruthy();
    expect(container.innerHTML).not.toContain('$x^2 - 9 = 0$');
    expect(container.querySelector('.katex')).toBeTruthy();
  });

  it('converts **bold** and $math$ via appendTransaction even when handleTextInput is bypassed', () => {
    function ControlledWrapper() {
      const [val, setVal] = React.useState('');
      return (
        <LCRichEditor
          value={val}
          onChange={setVal}
          outputFormat="markdown"
        />
      );
    }

    const { container } = render(<ControlledWrapper />);
    const pmEl = container.querySelector('.ProseMirror') as any;
    const view = pmEl?.pmViewDesc?.view || pmEl?.editor?.view;
    act(() => {
      const text = 'Cho **phương trình** $x^2 - 9 = 0$';
      for (const ch of text) {
        const pos = view.state.selection.from;
        view.dispatch(view.state.tr.insertText(ch, pos, pos));
      }
    });

    expect(container.querySelector('strong')?.textContent).toBe('phương trình');
    expect(container.querySelector('[data-type="inline-math"]')).toBeTruthy();
    expect(container.querySelector('.katex')).toBeTruthy();
  });

  it('converts **abc** at start of line', () => {
    function ControlledWrapper() {
      const [val, setVal] = React.useState('');
      return (
        <LCRichEditor
          value={val}
          onChange={setVal}
          outputFormat="markdown"
        />
      );
    }

    const { container } = render(<ControlledWrapper />);
    typeViaProseMirror(container, '**abc** ');

    const strong = container.querySelector('strong');
    expect(strong?.textContent).toBe('abc');
  });
});
