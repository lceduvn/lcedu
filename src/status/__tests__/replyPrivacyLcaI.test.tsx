// src/status/__tests__/replyPrivacyLcaI.test.tsx
import { render, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { PostCard } from '../components/PostCard';
import * as statusService from '../services/statusService';
import { StatusEngineBridge } from '../services/statusEngineBridge';

// Mock heavy modules that are not relevant for the test
vi.mock('../../utils/avatarHelper', () => ({ getUserAvatarUrl: () => '' }));
vi.mock('../components/RichMediaRenderer', () => ({ RichMediaRenderer: () => null }));
vi.mock('../components/PollRenderer', () => ({ PollRenderer: () => null }));
vi.mock('../components/ThreadsPostMenu', () => ({ ThreadsPostMenu: () => null }));
vi.mock('../../components/LCRichEditor', () => ({
  LCRichEditor: ({ value, onChange, placeholder }: any) => (
    <textarea
      value={value}
      onChange={(e: any) => onChange(e.target.value)}
      placeholder={placeholder}
    />
  ),
}));

vi.mock('../services/statusService', async () => {
  const actual = await vi.importActual('../services/statusService');
  return {
    ...actual,
    addPostComment: vi.fn().mockResolvedValue(undefined),
    toggleLikeStatusPost: vi.fn().mockResolvedValue(true),
  };
});

const mockPostAny = {
  id: 'p1',
  authorCodeId: 'author1',
  authorLcid: 'authorLC',
  authorName: 'Author',
  authorPhoto: '',
  content: 'Hello @LCAI', // contains @LCAI tag
  likes: {},
  likesCount: 0,
  sharesCount: 0,
  commentsCount: 0,
  viewsCount: 0,
  createdAt: Date.now(),
  isPinned: false,
  isArchived: false,
  hideLikeCount: false,
  replyPrivacy: 'following', // only followers may comment
  poll: null,
  media: [],
} as any;

const mockUser = {
  uid: 'uidU',
  codeId: 'userCode',
  lcid: 'userLC',
  displayName: 'User',
  role: 'member',
} as any;

describe('PostCard – reply privacy & @LCAI guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks comment when replyPrivacy = following and user not follower', async () => {
    const toastMock = vi.fn();
    const { getByTitle, container } = render(
      <PostCard
        post={mockPostAny}
        currentUser={mockUser}
        onNavigateLcid={() => {}}
        showToast={toastMock}
      />
    );

    // open comment box
    const commentBtn = getByTitle('Bình luận');
    fireEvent.click(commentBtn);

    const textarea = container.querySelector('textarea');
    if (!textarea) throw new Error('textarea not found');
    fireEvent.change(textarea, { target: { value: 'Test comment @LCAI' } });
    fireEvent.submit(textarea.closest('form')!);

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalled();
      const msg = toastMock.mock.calls[0][0];
      expect(msg).toMatch(/không có quyền|người theo dõi/);
    });
    expect(statusService.addPostComment).not.toHaveBeenCalled();
  });

  it('allows comment when privacy = anyone and ensures isAI stays false even with @LCAI tag', async () => {
    const post = { ...mockPostAny, replyPrivacy: 'anyone' } as any;
    const toastMock = vi.fn();
    const { getByTitle, container } = render(
      <PostCard
        post={post}
        currentUser={mockUser}
        onNavigateLcid={() => {}}
        showToast={toastMock}
      />
    );

    const commentBtn = getByTitle('Bình luận');
    fireEvent.click(commentBtn);

    const textarea = container.querySelector('textarea');
    if (!textarea) throw new Error('textarea not found');
    fireEvent.change(textarea, { target: { value: 'Hello @LCAI world' } });
    fireEvent.submit(textarea.closest('form')!);

    await waitFor(() => {
      expect(statusService.addPostComment).toHaveBeenCalledTimes(1);
      const payload = (statusService.addPostComment as any).mock.calls[0][2];
      expect(payload.isAI).toBe(false);
    });
    expect(toastMock).not.toHaveBeenCalled();
  });
});
