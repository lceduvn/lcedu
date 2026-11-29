/**
 * imageTrashService.ts — Quản lý Thùng rác 30 ngày cho Ảnh & Tệp đính kèm trên toàn hệ thống LC Edu
 */

export interface ManagedImageItem {
  url: string;
  name: string;
  uploadedAt: number;
  deletedAt?: number; // Nếu có => đang nằm trong Thùng rác
}

const HISTORY_KEY = 'lc_imgbb_history';
const TRASH_KEY = 'lc_imgbb_trash';
const FILE_HISTORY_KEY = 'lc_file_history';
const FILE_TRASH_KEY = 'lc_file_trash';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function notifyChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lc-deleted-images-changed'));
  }
}

export function loadImageHistory(): ManagedImageItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveImageHistory(items: ManagedImageItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {}
}

/** Tải danh sách ảnh trong Thùng rác và tự động xóa vĩnh viễn các ảnh đã quá 30 ngày */
export function loadImageTrash(): ManagedImageItem[] {
  try {
    const raw = localStorage.getItem(TRASH_KEY);
    const items: ManagedImageItem[] = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    const valid = items.filter((item) => !item.deletedAt || now - item.deletedAt < THIRTY_DAYS_MS);
    if (valid.length !== items.length) {
      localStorage.setItem(TRASH_KEY, JSON.stringify(valid));
      notifyChanged();
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveImageTrash(items: ManagedImageItem[]) {
  try {
    localStorage.setItem(TRASH_KEY, JSON.stringify(items));
    notifyChanged();
  } catch {}
}

/** Đưa danh sách URL ảnh vào Thùng rác (30 ngày) */
export function moveImagesToTrash(urls: string[]) {
  if (!urls.length) return;
  const urlSet = new Set(urls);
  const history = loadImageHistory();
  const trash = loadImageTrash();
  const now = Date.now();

  const moved = history.filter((i) => urlSet.has(i.url)).map((i) => ({ ...i, deletedAt: now }));
  const remainingHistory = history.filter((i) => !urlSet.has(i.url));

  const nextTrash = [...moved, ...trash.filter((t) => !urlSet.has(t.url))];
  saveImageHistory(remainingHistory);
  saveImageTrash(nextTrash);
}

/** Khôi phục ảnh từ Thùng rác về thư viện */
export function restoreImagesFromTrash(urls: string[]) {
  if (!urls.length) return;
  const urlSet = new Set(urls);
  const history = loadImageHistory();
  const trash = loadImageTrash();

  const restored = trash
    .filter((i) => urlSet.has(i.url))
    .map(({ deletedAt: _deletedAt, ...rest }) => rest);
  const remainingTrash = trash.filter((i) => !urlSet.has(i.url));

  saveImageHistory([...restored, ...history.filter((h) => !urlSet.has(h.url))]);
  saveImageTrash(remainingTrash);
}

/** Xóa vĩnh viễn ảnh khỏi Thùng rác & lịch sử LC Edu */
export function permanentlyDeleteImages(urls: string[]) {
  if (!urls.length) return;
  const urlSet = new Set(urls);
  saveImageHistory(loadImageHistory().filter((i) => !urlSet.has(i.url)));
  saveImageTrash(loadImageTrash().filter((i) => !urlSet.has(i.url)));
}

/** Kiểm tra xem URL ảnh có đang nằm trong Thùng rác hay không */
export function getTrashedImageUrlSet(): Set<string> {
  return new Set(loadImageTrash().map((i) => i.url));
}

/**
 * Kích hoạt bộ quan sát toàn cục:
 * - Ảnh có src nằm trong Thùng rác sẽ ẩn thẻ <img> và chèn placeholder "Ảnh không còn tồn tại".
 * - Liên kết tệp (<a href>) nằm trong Thùng rác sẽ hiển thị "Tệp không còn tồn tại".
 * Khi khôi phục từ Thùng rác, ảnh và tệp tự động hiển thị lại bình thường.
 */
export function installGlobalDeletedImageHider() {
  if (typeof window === 'undefined' || (window as any).__lcDeletedImageHiderInstalled) return;
  (window as any).__lcDeletedImageHiderInstalled = true;

  const syncDomMedia = () => {
    const trashedImages = getTrashedImageUrlSet();
    document.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (src && trashedImages.has(src)) {
        if (!img.dataset.lcTrashedHidden) {
          img.dataset.lcTrashedHidden = '1';
          img.style.display = 'none';
          const ph = document.createElement('span');
          ph.className = 'lc-deleted-media-placeholder inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-500 italic select-none';
          ph.textContent = 'Ảnh không còn tồn tại';
          ph.dataset.lcPlaceholderFor = src;
          img.parentNode?.insertBefore(ph, img.nextSibling);
        }
      } else if (img.dataset.lcTrashedHidden === '1') {
        delete img.dataset.lcTrashedHidden;
        img.style.display = '';
        const next = img.nextElementSibling as HTMLElement | null;
        if (next && next.classList.contains('lc-deleted-media-placeholder')) {
          next.remove();
        }
      }
    });

    const trashedFiles = getTrashedFileUrlSet();
    document.querySelectorAll('a[href]').forEach((a) => {
      const anchor = a as HTMLAnchorElement;
      const href = anchor.getAttribute('href') || '';
      if (href && trashedFiles.has(href)) {
        if (!anchor.dataset.lcTrashedFile) {
          anchor.dataset.lcTrashedFile = anchor.innerHTML;
          anchor.innerHTML = '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-500 italic">Tệp không còn tồn tại</span>';
          anchor.style.pointerEvents = 'none';
        }
      } else if (anchor.dataset.lcTrashedFile) {
        anchor.innerHTML = anchor.dataset.lcTrashedFile;
        delete anchor.dataset.lcTrashedFile;
        anchor.style.pointerEvents = '';
      }
    });
  };

  window.addEventListener('lc-deleted-images-changed', syncDomMedia);
  const observer = new MutationObserver(() => syncDomMedia());
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'href'] });
  }
  syncDomMedia();
}

export function loadFileHistory(): ManagedImageItem[] {
  try {
    const raw = localStorage.getItem(FILE_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFileHistory(items: ManagedImageItem[]) {
  try {
    localStorage.setItem(FILE_HISTORY_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {}
}

export function loadFileTrash(): ManagedImageItem[] {
  try {
    const raw = localStorage.getItem(FILE_TRASH_KEY);
    const items: ManagedImageItem[] = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    const valid = items.filter((item) => !item.deletedAt || now - item.deletedAt < THIRTY_DAYS_MS);
    if (valid.length !== items.length) {
      localStorage.setItem(FILE_TRASH_KEY, JSON.stringify(valid));
      notifyChanged();
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveFileTrash(items: ManagedImageItem[]) {
  try {
    localStorage.setItem(FILE_TRASH_KEY, JSON.stringify(items));
    notifyChanged();
  } catch {}
}

export function moveFilesToTrash(urls: string[]) {
  if (!urls.length) return;
  const urlSet = new Set(urls);
  const history = loadFileHistory();
  const trash = loadFileTrash();
  const now = Date.now();
  const moved = history.filter((i) => urlSet.has(i.url)).map((i) => ({ ...i, deletedAt: now }));
  saveFileHistory(history.filter((i) => !urlSet.has(i.url)));
  saveFileTrash([...moved, ...trash.filter((t) => !urlSet.has(t.url))]);
}

export function restoreFilesFromTrash(urls: string[]) {
  if (!urls.length) return;
  const urlSet = new Set(urls);
  const history = loadFileHistory();
  const trash = loadFileTrash();
  const restored = trash.filter((i) => urlSet.has(i.url)).map(({ deletedAt: _d, ...rest }) => rest);
  saveFileHistory([...restored, ...history.filter((h) => !urlSet.has(h.url))]);
  saveFileTrash(trash.filter((i) => !urlSet.has(i.url)));
}

export function permanentlyDeleteFiles(urls: string[]) {
  if (!urls.length) return;
  const urlSet = new Set(urls);
  saveFileHistory(loadFileHistory().filter((i) => !urlSet.has(i.url)));
  saveFileTrash(loadFileTrash().filter((i) => !urlSet.has(i.url)));
}

export function getTrashedFileUrlSet(): Set<string> {
  return new Set(loadFileTrash().map((i) => i.url));
}
