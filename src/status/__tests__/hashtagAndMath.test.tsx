import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RichMediaRenderer } from '../components/RichMediaRenderer';

describe('RichMediaRenderer – Hashtag and Math rendering', () => {
  it('renders hashtags with data-hashtag attribute and dispatches status-select-tag event on click', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const { container } = render(
      <RichMediaRenderer content="Học tập cùng #lcedu và #toanhoc nhé mọi người!" />
    );

    const hashtagSpan = container.querySelector('[data-hashtag="lcedu"]');
    expect(hashtagSpan).not.toBeNull();
    expect(hashtagSpan?.textContent).toBe('#lcedu');

    if (hashtagSpan) {
      fireEvent.click(hashtagSpan);
      expect(dispatchSpy).toHaveBeenCalled();
      const dispatchedEvent = dispatchSpy.mock.calls.find(
        (call) => (call[0] as CustomEvent).type === 'status-select-tag'
      );
      expect(dispatchedEvent).toBeDefined();
      expect((dispatchedEvent?.[0] as CustomEvent).detail).toEqual({ tag: 'lcedu' });
    }

    dispatchSpy.mockRestore();
  });

  it('renders inline math using KaTeX', () => {
    const { container } = render(
      <RichMediaRenderer content="Phương trình bậc hai: $x^2 + 2x + 1 = 0$" />
    );

    const katexElement = container.querySelector('.katex');
    expect(katexElement).not.toBeNull();
  });
});
