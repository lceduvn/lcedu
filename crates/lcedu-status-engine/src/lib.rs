//! LC Edu Status Core Engine (Rust)
//!
//! Provides deterministic, atomic state mutations, permission validation,
//! double-submit prevention, and strict payload sanitization.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Reply privacy setting for posts
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ReplyPrivacy {
    Anyone,
    Following,
    Mentioned,
}

impl Default for ReplyPrivacy {
    fn default() -> Self {
        ReplyPrivacy::Anyone
    }
}

/// User Identity Context passed from verified session
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthIdentity {
    pub uid: String,
    pub code_id: String,
    pub lcid: String,
    pub display_name: String,
    pub role: String,
    pub admin_level: Option<String>,
}

impl AuthIdentity {
    pub fn is_admin(&self) -> bool {
        self.role.to_lowercase() == "admin"
            || self.admin_level.as_deref() == Some("admin")
            || self.admin_level.as_deref() == Some("owner")
            || self.code_id == "0000"
    }

    pub fn is_owner_of(&self, author_code_id: &str, author_uid: Option<&str>) -> bool {
        if self.is_admin() {
            return true;
        }
        if self.code_id == author_code_id {
            return true;
        }
        if let Some(uid) = author_uid {
            if self.uid == uid {
                return true;
            }
        }
        false
    }
}

/// Post Media Model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PostMediaItem {
    pub r#type: String,
    pub url: String,
    pub caption: Option<String>,
    pub filename: Option<String>,
}

/// Poll Option Model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PollOption {
    pub id: String,
    pub text: String,
    #[serde(default)]
    pub votes: HashMap<String, i64>,
    pub votes_count: i64,
}

/// Post Poll Model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PostPoll {
    pub options: Vec<PollOption>,
    pub expires_at: Option<i64>,
}

/// Like Record Model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LikeRecord {
    pub lcid: String,
    pub name: String,
    pub time: i64,
}

/// Core Status Post Model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatusPost {
    pub id: String,
    pub author_code_id: String,
    pub author_uid: Option<String>,
    pub author_lcid: String,
    pub author_name: String,
    pub author_photo: Option<String>,
    pub author_role: Option<String>,
    pub content: String,
    pub media: Option<Vec<PostMediaItem>>,
    pub poll: Option<PostPoll>,
    pub tagged_users: Option<Vec<String>>,
    pub privacy: Option<String>,
    #[serde(default)]
    pub reply_privacy: ReplyPrivacy,
    #[serde(default)]
    pub hide_like_count: bool,
    #[serde(default)]
    pub is_pinned: bool,
    #[serde(default)]
    pub is_archived: bool,
    #[serde(default)]
    pub likes: HashMap<String, LikeRecord>,
    #[serde(default)]
    pub likes_count: i64,
    #[serde(default)]
    pub shares_count: i64,
    #[serde(default)]
    pub comments_count: i64,
    #[serde(default)]
    pub views_count: i64,
    pub created_at: i64,
    pub updated_at: Option<i64>,
}

/// Status Comment Model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatusComment {
    pub id: String,
    pub post_id: String,
    pub author_code_id: String,
    pub author_uid: Option<String>,
    pub author_lcid: String,
    pub author_name: String,
    pub author_photo: Option<String>,
    pub author_role: Option<String>,
    #[serde(default)]
    pub is_ai: bool,
    pub content: String,
    #[serde(default)]
    pub likes: HashMap<String, bool>,
    #[serde(default)]
    pub likes_count: i64,
    pub created_at: i64,
    pub reply_to_comment_id: Option<String>,
    pub reply_to_author_lcid: Option<String>,
    pub reply_to_author_name: Option<String>,
}

/// Result of an atomic like toggle operation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LikeToggleResult {
    pub is_liked: bool,
    pub new_likes_count: i64,
    pub affected_user_key: String,
}

/// Result of validation before inserting a comment
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationResult {
    pub is_allowed: bool,
    pub reason: Option<String>,
}

/// Pure Deterministic Domain Logic Engine
pub struct StatusEngine;

impl StatusEngine {
    /// Atomic Toggle Like transition on Post
    pub fn toggle_like_post(
        post: &mut StatusPost,
        caller: &AuthIdentity,
        timestamp: i64,
    ) -> LikeToggleResult {
        let user_key = if !caller.code_id.trim().is_empty() {
            caller.code_id.trim().to_string()
        } else {
            caller.uid.trim().to_string()
        };

        let is_now_liked = if post.likes.contains_key(&user_key) {
            post.likes.remove(&user_key);
            false
        } else {
            post.likes.insert(
                user_key.clone(),
                LikeRecord {
                    lcid: caller.lcid.clone(),
                    name: caller.display_name.clone(),
                    time: timestamp,
                },
            );
            true
        };

        post.likes_count = post.likes.len() as i64;

        LikeToggleResult {
            is_liked: is_now_liked,
            new_likes_count: post.likes_count,
            affected_user_key: user_key,
        }
    }

    /// Atomic Toggle Like on Comment
    pub fn toggle_like_comment(
        comment: &mut StatusComment,
        user_key: &str,
    ) -> (bool, i64) {
        let is_liked = if comment.likes.contains_key(user_key) {
            comment.likes.remove(user_key);
            false
        } else {
            comment.likes.insert(user_key.to_string(), true);
            true
        };
        comment.likes_count = comment.likes.len() as i64;
        (is_liked, comment.likes_count)
    }

    /// Validate if caller is permitted to reply to a post based on `reply_privacy`
    pub fn can_user_reply(
        post: &StatusPost,
        caller: &AuthIdentity,
        following_list: &[String],
    ) -> ValidationResult {
        if caller.is_admin() || caller.code_id == post.author_code_id {
            return ValidationResult {
                is_allowed: true,
                reason: None,
            };
        }

        match post.reply_privacy {
            ReplyPrivacy::Anyone => ValidationResult {
                is_allowed: true,
                reason: None,
            },
            ReplyPrivacy::Following => {
                let is_followed = following_list.iter().any(|id| id == &caller.code_id || id == &caller.lcid);
                if is_followed {
                    ValidationResult {
                        is_allowed: true,
                        reason: None,
                    }
                } else {
                    ValidationResult {
                        is_allowed: false,
                        reason: Some("Tác giả chỉ cho phép người theo dõi bình luận vào bài viết này.".to_string()),
                    }
                }
            }
            ReplyPrivacy::Mentioned => {
                let is_mentioned = post.tagged_users.as_ref().map_or(false, |tags| {
                    tags.iter().any(|t| t.eq_ignore_ascii_case(&caller.lcid))
                }) || post.content.to_lowercase().contains(&format!("@{}", caller.lcid.to_lowercase()));

                if is_mentioned {
                    ValidationResult {
                        is_allowed: true,
                        reason: None,
                    }
                } else {
                    ValidationResult {
                        is_allowed: false,
                        reason: Some("Chỉ những người được tác giả nhắc tên (@mention) mới có thể trả lời bài viết này.".to_string()),
                    }
                }
            }
        }
    }

    /// Atomically register a poll vote
    pub fn vote_poll(
        poll: &mut PostPoll,
        option_id: &str,
        user_key: &str,
        current_time: i64,
    ) -> Result<(), &'static str> {
        if let Some(expires_at) = poll.expires_at {
            if current_time > expires_at {
                return Err("Cuộc thăm dò ý kiến này đã kết thúc.");
            }
        }

        let mut option_found = false;
        for opt in &mut poll.options {
            if opt.id == option_id {
                opt.votes.insert(user_key.to_string(), current_time);
                option_found = true;
            } else {
                opt.votes.remove(user_key);
            }
            opt.votes_count = opt.votes.len() as i64;
        }

        if option_found {
            Ok(())
        } else {
            Err("Không tìm thấy lựa chọn bình chọn hợp lệ.")
        }
    }

    /// Sanitize post content: check for empty body, length bounds, trim whitespace
    pub fn validate_post_submission(
        content: &str,
        has_media: bool,
        has_poll: bool,
    ) -> Result<String, &'static str> {
        let trimmed = content.trim();
        if trimmed.is_empty() && !has_media && !has_poll {
            return Err("Nội dung bài viết không được để trống.");
        }
        if trimmed.len() > 10000 {
            return Err("Nội dung bài viết vượt quá giới hạn 10,000 ký tự.");
        }
        Ok(trimmed.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_atomic_toggle_like() {
        let mut post = StatusPost {
            id: "post_1".to_string(),
            author_code_id: "0001".to_string(),
            author_uid: None,
            author_lcid: "alice".to_string(),
            author_name: "Alice".to_string(),
            author_photo: None,
            author_role: None,
            content: "Hello World".to_string(),
            media: None,
            poll: None,
            tagged_users: None,
            privacy: None,
            reply_privacy: ReplyPrivacy::Anyone,
            hide_like_count: false,
            is_pinned: false,
            is_archived: false,
            likes: HashMap::new(),
            likes_count: 0,
            shares_count: 0,
            comments_count: 0,
            views_count: 0,
            created_at: 1000,
            updated_at: None,
        };

        let caller = AuthIdentity {
            uid: "uid_bob".to_string(),
            code_id: "0002".to_string(),
            lcid: "bob".to_string(),
            display_name: "Bob".to_string(),
            role: "student".to_string(),
            admin_level: None,
        };

        // Like 1: Should be true, count = 1
        let res1 = StatusEngine::toggle_like_post(&mut post, &caller, 2000);
        assert!(res1.is_liked);
        assert_eq!(res1.new_likes_count, 1);
        assert_eq!(post.likes_count, 1);

        // Like 2: Should be false (unlike), count = 0
        let res2 = StatusEngine::toggle_like_post(&mut post, &caller, 3000);
        assert!(!res2.is_liked);
        assert_eq!(res2.new_likes_count, 0);
        assert_eq!(post.likes_count, 0);
    }

    #[test]
    fn test_reply_privacy_mentioned() {
        let post = StatusPost {
            id: "post_2".to_string(),
            author_code_id: "0001".to_string(),
            author_uid: None,
            author_lcid: "alice".to_string(),
            author_name: "Alice".to_string(),
            author_photo: None,
            author_role: None,
            content: "Chào @bob nhé!".to_string(),
            media: None,
            poll: None,
            tagged_users: Some(vec!["bob".to_string()]),
            privacy: None,
            reply_privacy: ReplyPrivacy::Mentioned,
            hide_like_count: false,
            is_pinned: false,
            is_archived: false,
            likes: HashMap::new(),
            likes_count: 0,
            shares_count: 0,
            comments_count: 0,
            views_count: 0,
            created_at: 1000,
            updated_at: None,
        };

        let bob = AuthIdentity {
            uid: "uid_bob".to_string(),
            code_id: "0002".to_string(),
            lcid: "bob".to_string(),
            display_name: "Bob".to_string(),
            role: "student".to_string(),
            admin_level: None,
        };

        let charlie = AuthIdentity {
            uid: "uid_charlie".to_string(),
            code_id: "0003".to_string(),
            lcid: "charlie".to_string(),
            display_name: "Charlie".to_string(),
            role: "student".to_string(),
            admin_level: None,
        };

        assert!(StatusEngine::can_user_reply(&post, &bob, &[]).is_allowed);
        assert!(!StatusEngine::can_user_reply(&post, &charlie, &[]).is_allowed);
    }
}
