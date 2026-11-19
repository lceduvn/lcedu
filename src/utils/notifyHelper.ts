/**
 * LC Edu — Universal Toast Notification System (TypeScript & React Ready)
 * Hỗ trợ hiển thị thông báo toast đẹp mắt với bo góc mềm mại, icon SVG chuẩn Lucide.
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

const CONTAINER_ID = 'lcedu-toast-container';

function ensureContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;

  let container = document.getElementById(CONTAINER_ID);
  if (container) return container;

  container = document.createElement('div');
  container.id = CONTAINER_ID;
  container.setAttribute('aria-live', 'polite');
  container.style.cssText = [
    'position: fixed',
    'bottom: 24px',
    'right: 24px',
    'display: flex',
    'flex-direction: column',
    'gap: 10px',
    'z-index: 999999',
    'pointer-events: none',
    'max-width: calc(100vw - 32px)',
    'width: 380px',
    'font-family: "Nunito", system-ui, -apple-system, sans-serif',
  ].join(';');

  document.body.appendChild(container);
  return container;
}

const ICONS: Record<ToastType, string> = {
  success:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
  error:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
  warning:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  info:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
};

const BG_COLORS: Record<
  ToastType,
  { bg: string; border: string; accent: string; text: string }
> = {
  success: { bg: '#ffffff', border: '#bbf7d0', accent: '#10b981', text: '#064e3b' },
  error: { bg: '#ffffff', border: '#fecaca', accent: '#ef4444', text: '#7f1d1d' },
  warning: { bg: '#ffffff', border: '#fde68a', accent: '#f59e0b', text: '#78350f' },
  info: { bg: '#ffffff', border: '#bfdbfe', accent: '#3b82f6', text: '#1e3a8a' },
};

export function showToast(
  message: string,
  type: ToastType = 'info',
  duration = 3600
): void {
  if (!message || typeof document === 'undefined') return;

  const validKey: ToastType = ICONS[type] ? type : 'info';
  const container = ensureContainer();
  if (!container) return;

  const colors = BG_COLORS[validKey];

  const toast = document.createElement('div');
  toast.style.cssText = [
    'pointer-events: auto',
    'display: flex',
    'align-items: center',
    'gap: 12px',
    'padding: 12px 16px',
    `background: ${colors.bg}`,
    `border: 1px solid ${colors.border}`,
    'border-radius: 18px',
    'box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)',
    'transform: translateY(20px) scale(0.95)',
    'opacity: 0',
    'transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
    'cursor: pointer',
  ].join(';');

  toast.innerHTML = `
    <div style="flex-shrink: 0; width: 32px; height: 32px; border-radius: 10px; background: ${colors.accent}15; display: flex; align-items: center; justify-content: center;">
      ${ICONS[validKey]}
    </div>
    <div style="flex: 1; min-width: 0;">
      <p style="margin: 0; font-size: 13.5px; font-weight: 700; color: ${colors.text}; line-height: 1.45; word-break: break-word;">${message}</p>
    </div>
  `;

  const dismiss = () => {
    toast.style.transform = 'translateY(10px) scale(0.95)';
    toast.style.opacity = '0';
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 280);
  };

  toast.onclick = dismiss;
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.transform = 'translateY(0) scale(1)';
    toast.style.opacity = '1';
  });

  setTimeout(dismiss, duration);
}

export const LCEduToast = {
  success: (msg: string, d?: number) => showToast(msg, 'success', d),
  error: (msg: string, d?: number) => showToast(msg, 'error', d),
  warning: (msg: string, d?: number) => showToast(msg, 'warning', d),
  info: (msg: string, d?: number) => showToast(msg, 'info', d),
};

if (typeof window !== 'undefined') {
  (window as any).showToast = showToast;
  (window as any).LCEduToast = LCEduToast;
}
