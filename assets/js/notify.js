/**
 * LC Edu — Universal Toast Notification System
 *
 * Cung cấp:
 *   • window.showToast(message, type = 'info', duration = 3500)
 *   • window.LCEduToast = { success, error, warning, info }
 *   • Thiết kế Brand Design System v1.2: Bo tròn mềm mại, icon SVG Lucide, thanh tiến trình tự hủy, hỗ trợ dark/light mượt mà.
 */

(function () {
    if (typeof window === 'undefined') return;

    var CONTAINER_ID = 'lcedu-toast-container';

    function ensureContainer() {
        var existing = document.getElementById(CONTAINER_ID);
        if (existing) return existing;

        var container = document.createElement('div');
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
            'font-family: "Nunito", system-ui, -apple-system, sans-serif'
        ].join(';');

        document.body.appendChild(container);
        return container;
    }

    var ICONS = {
        success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
        error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    var BG_COLORS = {
        success: { bg: '#ffffff', border: '#bbf7d0', accent: '#10b981', text: '#064e3b' },
        error: { bg: '#ffffff', border: '#fecaca', accent: '#ef4444', text: '#7f1d1d' },
        warning: { bg: '#ffffff', border: '#fde68a', accent: '#f59e0b', text: '#78350f' },
        info: { bg: '#ffffff', border: '#bfdbfe', accent: '#3b82f6', text: '#1e3a8a' }
    };

    function showToast(message, type, duration) {
        if (!message) return;
        type = type && ICONS[type] ? type : 'info';
        duration = typeof duration === 'number' ? duration : 3600;

        var container = ensureContainer();
        var colors = BG_COLORS[type];

        var toast = document.createElement('div');
        toast.className = 'lcedu-toast-item';
        toast.style.cssText = [
            'pointer-events: auto',
            'background: ' + colors.bg,
            'border: 1px solid ' + colors.border,
            'box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)',
            'border-radius: 16px',
            'padding: 12px 14px',
            'display: flex',
            'align-items: flex-start',
            'gap: 12px',
            'position: relative',
            'overflow: hidden',
            'transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease',
            'transform: translateY(12px) scale(0.96)',
            'opacity: 0'
        ].join(';');

        var iconWrap = document.createElement('div');
        iconWrap.style.cssText = 'flex-shrink: 0; margin-top: 1px; display: flex; align-items: center; justify-content: center;';
        iconWrap.innerHTML = ICONS[type];

        var bodyWrap = document.createElement('div');
        bodyWrap.style.cssText = 'flex: 1; min-width: 0;';

        var msgEl = document.createElement('div');
        msgEl.style.cssText = 'font-size: 13px; font-weight: 700; color: #1e293b; line-height: 1.45; word-break: break-word;';
        msgEl.textContent = String(message);
        bodyWrap.appendChild(msgEl);

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', 'Đóng');
        closeBtn.style.cssText = 'flex-shrink: 0; background: transparent; border: none; padding: 4px; border-radius: 8px; color: #94a3b8; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: color 0.15s;';
        closeBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        closeBtn.onmouseenter = function () { closeBtn.style.color = '#334155'; };
        closeBtn.onmouseleave = function () { closeBtn.style.color = '#94a3b8'; };

        var progress = document.createElement('div');
        progress.style.cssText = [
            'position: absolute',
            'bottom: 0',
            'left: 0',
            'height: 3px',
            'background: ' + colors.accent,
            'width: 100%',
            'transform-origin: left',
            'transition: transform ' + duration + 'ms linear'
        ].join(';');

        toast.appendChild(iconWrap);
        toast.appendChild(bodyWrap);
        toast.appendChild(closeBtn);
        toast.appendChild(progress);

        container.appendChild(toast);

        // Entrance animation
        requestAnimationFrame(function () {
            toast.style.transform = 'translateY(0) scale(1)';
            toast.style.opacity = '1';
            requestAnimationFrame(function () {
                progress.style.transform = 'scaleX(0)';
            });
        });

        var dismissed = false;
        function dismiss() {
            if (dismissed) return;
            dismissed = true;
            toast.style.transform = 'translateY(8px) scale(0.95)';
            toast.style.opacity = '0';
            setTimeout(function () {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 260);
        }

        closeBtn.onclick = dismiss;
        var timer = setTimeout(dismiss, duration);

        toast.onmouseenter = function () {
            clearTimeout(timer);
            progress.style.transition = 'none';
        };
        toast.onmouseleave = function () {
            timer = setTimeout(dismiss, 1200);
        };

        // Limit to max 5 toasts
        while (container.children.length > 5) {
            container.removeChild(container.firstChild);
        }

        return dismiss;
    }

    // Expose globals
    window.showToast = showToast;
    window.LCEduToast = {
        success: function (msg, duration) { return showToast(msg, 'success', duration); },
        error: function (msg, duration) { return showToast(msg, 'error', duration); },
        warning: function (msg, duration) { return showToast(msg, 'warning', duration); },
        info: function (msg, duration) { return showToast(msg, 'info', duration); }
    };

    // Replace default alert with modern non-blocking Toast
    window.alert = function (message) {
        showToast(message, 'info', 4000);
    };
})();
