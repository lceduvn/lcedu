import React, { useRef, useState } from 'react';
import { Camera, Shield, User, Loader2 } from 'lucide-react';
import { UserProfile } from '../types';
import { getUserAvatarUrl } from '../../utils/avatarHelper';
import { uploadImageToImgBB } from '../../services/storageService';

interface SettingsHeaderProps {
  user: UserProfile;
  onAvatarUpdated: (url: string) => void;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export default function SettingsHeader({ user, onAvatarUpdated, showToast }: SettingsHeaderProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayName = user.fullname || user.displayName || 'Thành viên LC Edu';
  const lcid = user.lcid || user.ndid || '...';
  const avatarUrl = getUserAvatarUrl(user.photoURL, displayName || lcid);
  const role = user.role || 'member';
  const isAdmin = role === 'admin' || user.adminLevel === 'owner';

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user.uid) return;

    try {
      setUploading(true);
      showToast('Đang tải ảnh đại diện lên...', 'info');

      let uploadedUrl = '';
      if ((window as any).uploadToCloudflare) {
        try {
          uploadedUrl = await (window as any).uploadToCloudflare(file, {
            folder: 'avatars',
            uid: user.uid,
          });
        } catch (_) {}
      }

      if (!uploadedUrl) {
        try {
          uploadedUrl = await uploadImageToImgBB(file);
        } catch (_) {}
      }

      if (!uploadedUrl) {
        const reader = new FileReader();
        uploadedUrl = await new Promise((res, rej) => {
          reader.onload = () => res(reader.result as string);
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
      }

      // Update Firestore & Firebase Auth
      const db = (window as any).firebaseFirestore;
      const auth = (window as any).firebaseAuth;

      if (db) {
        const { doc, updateDoc } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js'
        );
        const targetDocId = user.codeId || user.uid;
        if (targetDocId) {
          await updateDoc(doc(db, 'users', targetDocId), { photoURL: uploadedUrl });
        }
      }

      if (auth && auth.currentUser) {
        const { updateProfile } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );
        try {
          await updateProfile(auth.currentUser, { photoURL: uploadedUrl });
        } catch (_) {}
      }

      onAvatarUpdated(uploadedUrl);
      showToast('Đổi ảnh đại diện thành công!', 'success');
    } catch (err: any) {
      showToast('Lỗi tải ảnh: ' + (err?.message || err), 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-5 bg-white/80 border border-slate-200/80 rounded-2xl shadow-sm backdrop-blur-md mb-6">
      <div className="relative group flex-shrink-0">
        <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-slate-100 flex items-center justify-center">
          <img 
            src={avatarUrl} 
            alt={displayName} 
            className="w-full h-full object-cover" 
            onError={(e) => { 
              (e.target as HTMLImageElement).src = getUserAvatarUrl('', displayName || lcid); 
            }} 
          />
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center shadow-md border-2 border-white transition-all cursor-pointer disabled:opacity-50"
          title="Đổi ảnh đại diện"
        >
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarChange}
        />
      </div>

      <div className="flex flex-col items-center sm:items-start text-center sm:text-left gap-1">
        <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">{displayName}</h2>
          {isAdmin ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
              <Shield size={12} />
              Quản trị viên
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-100 text-sky-800 border border-sky-300">
              <User size={12} />
              Thành viên
            </span>
          )}
        </div>
        {/* Rule 2 & 3: RAW LCID string, do not prefix @ */}
        <p className="text-xs sm:text-sm font-semibold text-slate-500">
          <span>LCID: </span>
          <span className="text-[#2563eb] font-bold font-mono">{lcid}</span>
        </p>
      </div>
    </div>
  );
}
