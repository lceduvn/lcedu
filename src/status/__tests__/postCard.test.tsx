// src/status/__tests__/postCard.test.tsx
import { render, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { PostCard } from '../components/PostCard';
import * as statusService from '../services/statusService';

// Mock the service functions used by PostCard
vi.mock('../services/statusService', async () => {
  const actual = await vi.importActual('../services/statusService');
  return {
    ...actual,
    toggleLikeStatusPost: vi.fn().mockResolvedValue(true),
    addPostComment: vi.fn().mockResolvedValue(undefined),
  };
});

const mockPost = {
  id: 'post1',
  authorCodeId: 'author1',
  authorLcid: 'authorLC',
  authorName: 'Author',
  authorPhoto: '',
  content: 'Test post',
  likes: {},
  likesCount: 0,
  sharesCount: 0,
  commentsCount: 0,
  viewsCount: 0,
  createdAt: Date.now(),
  isPinned: false,
  isArchived: false,
  hideLikeCount: false,
  replyPrivacy: 'anyone',
  poll: null,
  media: [],
} as any;

const mockUser = {
  uid: 'uid1',
  codeId: 'code1',
  lcid: 'lcid1',
  displayName: 'User One',
  role: 'member',
} as any;

describe('PostCard – double‑click guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows only one like request when button is clicked rapidly', async () => {
    const { getByTitle } = render(
      <PostCard
        post={mockPost}
        currentUser={mockUser}
        onNavigateLcid={() => {}}
        showToast={() => {}}
      />
    );

    const likeBtn = getByTitle('Thích');
    // click twice quickly
    fireEvent.click(likeBtn);
    fireEvent.click(likeBtn);

    await waitFor(() => {
      expect(statusService.toggleLikeStatusPost).toHaveBeenCalledTimes(1);
    });
  });
});
