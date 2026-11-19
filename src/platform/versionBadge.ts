/**
 * LC Edu Platform — Central Version Badge & System Version Helper
 * Chuyển đổi toàn diện sang TypeScript thuần
 */
import { SYSTEM_VERSION } from '../config/version';

export function initVersionBadge(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  (window as any).SYSTEM_VERSION = SYSTEM_VERSION;

  const injectBadge = () => {
    if (document.getElementById('lc-version-badge') || document.getElementById('nd-version-badge')) return;

    if (!document.getElementById('lc-version-badge-css')) {
      const style = document.createElement('style');
      style.id = 'lc-version-badge-css';
      style.textContent = `
        #lc-version-badge, #nd-version-badge {
          position: fixed !important;
          bottom: 8px !important;
          right: 12px !important;
          left: auto !important;
          transform: none !important;
          z-index: 50 !important;
          padding: 3px 10px !important;
          font-family: 'IBM Plex Mono', 'Nunito', system-ui, sans-serif !important;
          font-size: 9.5px !important;
          font-weight: 700 !important;
          color: #3b82f6 !important;
          background: rgba(255, 255, 255, 0.85) !important;
          backdrop-filter: blur(8px) !important;
          -webkit-backdrop-filter: blur(8px) !important;
          border: 1px solid rgba(191, 219, 254, 0.7) !important;
          border-radius: 99px !important;
          box-shadow: 0 2px 8px rgba(37, 99, 235, 0.06) !important;
          pointer-events: none !important;
          user-select: none !important;
          letter-spacing: 0.4px !important;
          opacity: 0.65 !important;
          transition: opacity 0.3s ease !important;
        }
      `;
      document.head.appendChild(style);
    }

    const badge = document.createElement('div');
    badge.id = 'lc-version-badge';
    badge.textContent = SYSTEM_VERSION;
    document.body.appendChild(badge);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectBadge);
  } else {
    injectBadge();
  }
}
