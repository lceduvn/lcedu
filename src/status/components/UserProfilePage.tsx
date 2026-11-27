import React, { useState, useEffect } from 'react';
import {
  Camera,
  Link as LinkIcon,
  Save,
  Eye,
  EyeOff,
  Globe,
  Lock,
  User,
  Calendar,
  School,
  MapPin,
  Mail,
  BookOpen,
  ExternalLink,
  Edit2,
  Sparkles,
  Bot,
} from 'lucide-react';
import type { StatusUserProfile, PublicProfileConfig, StatusPost } from '../types';
import { updateUserPublicProfile } from '../services/statusService';
import { PostCard } from './PostCard';
import { FriendButton } from './FriendButton';
import type { ChatPeer } from './ChatPanel';
import { getUserAvatarUrl } from '../../utils/avatarHelper';
import { triggerReAuthNotice, isFirebasePermissionError } from '../../utils/reauthHelper';

interface UserProfilePageProps {
  profile: StatusUserProfile;
  posts: StatusPost[];
  currentUser: any | null;
  isOwnProfile: boolean;
  onNavigateLcid?: (lcid: string) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenChat?: (peer: ChatPeer) => void;
}

const DEFAULT_COVER = 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 50%, #818cf8 100%)';

export const UserProfilePage: React.FC<UserProfilePageProps> = ({
  profile,
  posts,
  currentUser,
  isOwnProfile,
  onNavigateLcid,
  showToast,
  onOpenChat,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable fields
  const [bio, setBio] = useState(profile.bio || '');
  const [coverPhoto, setCoverPhoto] = useState(profile.coverPhoto || '');
  const [coverInput, setCoverInput] = useState(profile.coverPhoto || '');
  const [pubConfig, setPubConfig] = useState<PublicProfileConfig>(
    profile.publicProfileConfig || {
      showEmail: false,
      showDob: false,
      showSchool: true,
      showGrade: true,
      showGender: false,
      showNationality: false,
      showJoinDate: true,
    }
  );

  useEffect(() => {
    setBio(profile.bio || '');
    setCoverPhoto(profile.coverPhoto || '');
    setCoverInput(profile.coverPhoto || '');
    setPubConfig(profile.publicProfileConfig || {
      showEmail: false,
      showDob: false,
      showSchool: true,
      showGrade: true,
      showGender: false,
      showNationality: false,
      showJoinDate: true,
    });
  }, [profile]);

  const handleSaveProfile = async () => {
    if (!profile.codeId) return;
    setSaving(true);
    try {
      await updateUserPublicProfile(profile.codeId, {
        bio: bio.trim(),
        coverPhoto: coverInput.trim() || undefined,
        publicProfileConfig: pubConfig,
      });
      setCoverPhoto(coverInput.trim());
      setEditMode(false);
      if (showToast) showToast('Đã cập nhật trang cá nhân', 'success');
    } catch (err: any) {
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Không thể cập nhật hồ sơ cá nhân do phiên xác thực bị từ chối quyền (403 Forbidden). Vui lòng đăng xuất và đăng nhập lại.',
          sourceContext: 'Status LC - Cập nhật hồ sơ cá nhân',
        });
      }
      if (showToast) showToast(err?.message || 'Không thể lưu', 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePubField = (field: keyof PublicProfileConfig) => {
    if (typeof pubConfig[field] !== 'boolean') return;
    setPubConfig((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const edu = profile.eduRole;
  const isLCAI = profile.lcid === 'LCAI';

  const roleBadge = (() => {
    if (isLCAI) return { label: '🤖 Trợ lý AI', color: 'from-indigo-600 to-purple-600' };
    if (profile.adminLevel === 'owner') return { label: '👑 Owner', color: 'from-rose-600 to-pink-600' };
    if (profile.role === 'admin') return { label: '🛡️ Admin', color: 'from-orange-500 to-orange-600' };
    if (edu === 'teacher') return { label: '📚 Giáo viên', color: 'from-emerald-500 to-teal-600' };
    if (edu === 'college_student' || edu === 'lecturer') return { label: '🎓 Sinh viên', color: 'from-blue-500 to-indigo-600' };
    return { label: '✏️ Học sinh', color: 'from-blue-500 to-sky-600' };
  })();

  return (
    <div className="max-w-2xl mx-auto space-y-0">
      {/* Cover Photo & Avatar */}
      <div className="relative">
        {/* Cover */}
        <div
          className="h-40 sm:h-52 w-full rounded-t-3xl overflow-hidden"
          style={
            coverPhoto
              ? { backgroundImage: `url(${coverPhoto})`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : { background: DEFAULT_COVER }
          }
        />

        {/* Avatar */}
        <div className="absolute -bottom-10 left-5 w-20 h-20 rounded-3xl border-4 border-white shadow-lg overflow-hidden bg-white">
          <img
            src={getUserAvatarUrl(profile.photoURL, profile.displayName || profile.name || profile.lcid || profile.ndid)}
            alt="avatar"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = getUserAvatarUrl('', profile.displayName || profile.name || profile.lcid || profile.ndid);
            }}
          />
        </div>

        {/* Edit Profile Button (only own) */}
        {isOwnProfile && !editMode && (
          <button
            type="button"
            onClick={() => setEditMode(true)}
            className="absolute bottom-3 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/90 backdrop-blur-sm border border-slate-200 shadow-sm text-xs font-bold text-slate-700 hover:bg-white hover:text-blue-700 transition-all cursor-pointer"
          >
            <Edit2 size={13} />
            <span>Chỉnh sửa trang</span>
          </button>
        )}

        {/* Friend + Chat buttons (other's profile only) */}
        {!isOwnProfile && currentUser && (
          <div className="absolute bottom-3 right-4">
            <FriendButton
              myCodeId={currentUser.codeId || currentUser.uid || ''}
              myLcid={currentUser.lcid || currentUser.ndid || ''}
              otherCodeId={profile.codeId || ''}
              otherLcid={profile.lcid || ''}
              otherName={profile.displayName || profile.fullname || profile.lcid || ''}
              otherPhoto={profile.photoURL}
              onOpenChat={onOpenChat}
              showToast={showToast}
            />
          </div>
        )}
      </div>

      {/* Profile Info */}
      <div className="bg-white rounded-b-3xl border border-slate-200 border-t-0 px-5 pt-14 pb-5 space-y-3">
        {/* Name + Badge */}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-black text-slate-900">
              {profile.displayName || profile.fullname || profile.lcid}
            </h1>
            <span
              className={`text-xs font-extrabold text-white px-2.5 py-1 rounded-full bg-gradient-to-r ${roleBadge.color}`}
            >
              {roleBadge.label}
            </span>
          </div>
          {/* RAW STRING LCID */}
          <div className="text-sm text-slate-500 font-mono mt-0.5">
            {profile.lcid}
          </div>
        </div>

        {/* Bio */}
        {!editMode ? (
          <p className="text-sm text-slate-600 leading-relaxed font-medium">
            {bio || (isOwnProfile ? (
              <span className="text-slate-400 italic">Chưa có tiểu sử. Nhấn "Chỉnh sửa trang" để thêm.</span>
            ) : (
              <span className="text-slate-400 italic">Người dùng chưa thêm tiểu sử.</span>
            ))}
          </p>
        ) : (
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            maxLength={280}
            placeholder="Giới thiệu bản thân (tối đa 280 ký tự)..."
            className="w-full p-3 rounded-2xl border border-slate-200 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden resize-none font-medium"
          />
        )}

        {/* Public Info Fields */}
        <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
          {pubConfig.showSchool && profile.school && (
            <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <School size={12} className="text-blue-600" />
              <span>{profile.school}</span>
            </span>
          )}
          {pubConfig.showGrade && profile.grade && (
            <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <BookOpen size={12} className="text-emerald-600" />
              <span>{profile.grade}</span>
            </span>
          )}
          {pubConfig.showEmail && profile.email && (
            <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <Mail size={12} className="text-indigo-600" />
              <span>{profile.email}</span>
            </span>
          )}
          {pubConfig.showDob && profile.dob && (
            <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <Calendar size={12} className="text-rose-500" />
              <span>{profile.dob}</span>
            </span>
          )}
          {pubConfig.showGender && profile.gender && (
            <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <User size={12} className="text-purple-600" />
              <span>{profile.gender}</span>
            </span>
          )}
          {pubConfig.showNationality && profile.nationality && (
            <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-xl">
              <MapPin size={12} className="text-orange-500" />
              <span>{profile.nationality}</span>
            </span>
          )}
        </div>

        {/* Edit Panel */}
        {editMode && isOwnProfile && (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-4 mt-2">
            <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Globe size={13} className="text-blue-600" />
              <span>Tùy chỉnh trang cá nhân công khai</span>
            </h3>

            {/* Cover Photo URL */}
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block flex items-center gap-1">
                <Camera size={12} />
                <span>Link ảnh bìa (URL hình ảnh)</span>
              </label>
              <input
                type="url"
                value={coverInput}
                onChange={(e) => setCoverInput(e.target.value)}
                placeholder="https://example.com/cover.jpg"
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden font-medium"
              />
              {coverInput && (
                <div className="mt-2 h-16 rounded-xl overflow-hidden border border-slate-200">
                  <img
                    src={coverInput}
                    alt="Xem trước ảnh bìa"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
              )}
            </div>

            {/* Privacy toggles */}
            <div>
              <label className="text-xs font-bold text-slate-600 mb-2 block">
                Thông tin hiển thị công khai:
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { key: 'showEmail', label: 'Email', icon: Mail },
                  { key: 'showDob', label: 'Ngày sinh', icon: Calendar },
                  { key: 'showSchool', label: 'Trường học', icon: School },
                  { key: 'showGrade', label: 'Lớp / Khóa', icon: BookOpen },
                  { key: 'showGender', label: 'Giới tính', icon: User },
                  { key: 'showNationality', label: 'Quốc tịch', icon: MapPin },
                  { key: 'showJoinDate', label: 'Ngày tham gia', icon: Calendar },
                ] as { key: keyof PublicProfileConfig; label: string; icon: React.FC<any> }[]).map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => togglePubField(key)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      pubConfig[key]
                        ? 'bg-blue-50 border-blue-400 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {pubConfig[key] ? <Eye size={12} className="text-blue-600" /> : <EyeOff size={12} />}
                    <Icon size={11} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Save / Cancel */}
            <div className="flex items-center gap-2 justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 transition-colors disabled:opacity-60 cursor-pointer shadow-sm shadow-blue-500/25"
              >
                {saving ? (
                  <>
                    <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <Save size={13} />
                    <span>Lưu thay đổi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Posts of this user */}
      <div className="mt-4 space-y-3">
        <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider px-1">
          Bài viết của {profile.displayName || profile.lcid}
        </div>
        {posts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
            <div className="text-3xl mb-2">📭</div>
            <div className="text-sm font-bold text-slate-600">Chưa có bài viết nào</div>
            <div className="text-xs text-slate-400 mt-1">
              {isOwnProfile
                ? 'Hãy đăng bài viết đầu tiên của bạn!'
                : 'Người dùng này chưa đăng bài viết nào.'}
            </div>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              onNavigateLcid={onNavigateLcid}
              showToast={showToast}
            />
          ))
        )}
      </div>
    </div>
  );
};
