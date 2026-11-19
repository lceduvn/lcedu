/**
 * LC Edu Progressive Web App - Client Integration & Registration Helper
 * Manages Service Worker registration, install prompts, offline state, and version updates.
 */

(function () {
    'use strict';

    var isLocalhost = Boolean(
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '[::1]'
    );

    // Kiểm tra trực tiếp số phiên bản trên máy chủ khi có kết nối Internet.
    // Nếu phiên bản máy chủ khác với phiên bản đang lưu trong cache/localStorage:
    // Tự động xóa toàn bộ Cache Storage, unregister Service Worker cũ và tải lại toàn bộ trang web.
    async function checkServerVersionAndPurgeCacheIfOutdated() {
        if (!navigator.onLine || isLocalhost) return;
        try {
            var url = '/version.json?_t=' + Date.now();
            var res = await fetch(url, {
                cache: 'no-store',
                headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }
            });
            if (!res.ok) return;
            var data = await res.json();
            var serverVersion = (data && (data.version || data.systemVersion)) || '';
            if (!serverVersion) return;

            var localCachedVer = localStorage.getItem('lcedu_cache_version');
            if (localCachedVer && localCachedVer !== serverVersion) {
                console.warn('[LC Edu Version Guard] Phiên bản máy chủ mới hơn (' + serverVersion + ' != ' + localCachedVer + '). Đang dọn dẹp cache và tải lại trang...');
                
                // 1. Cập nhật cache version mới vào localStorage
                localStorage.setItem('lcedu_cache_version', serverVersion);

                // 2. Xóa toàn bộ Cache Storage của trình duyệt
                if ('caches' in window) {
                    try {
                        var keys = await caches.keys();
                        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
                    } catch (_) {}
                }

                // 3. Yêu cầu Service Worker kích hoạt ngay lập tức hoặc unregister
                if ('serviceWorker' in navigator) {
                    try {
                        var regs = await navigator.serviceWorker.getRegistrations();
                        for (var i = 0; i < regs.length; i++) {
                            regs[i].unregister();
                        }
                    } catch (_) {}
                }

                // 4. Buộc tải lại toàn bộ trang web từ máy chủ (force reload)
                window.location.reload();
                return;
            } else if (!localCachedVer) {
                localStorage.setItem('lcedu_cache_version', serverVersion);
            }
        } catch (err) {
            console.warn('[LC Edu Version Guard] Không thể kiểm tra phiên bản:', err);
        }
    }

    // Thực hiện kiểm tra ngay khi nạp trang và khi có sự kiện online trở lại
    if (typeof window !== 'undefined') {
        setTimeout(checkServerVersionAndPurgeCacheIfOutdated, 500);
        window.addEventListener('online', function () {
            checkServerVersionAndPurgeCacheIfOutdated();
        });
    }

    // In local development, avoid stale service worker intercepting dynamic Vite asset bundles
    if (isLocalhost) {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then(function (regs) {
                for (var i = 0; i < regs.length; i++) {
                    regs[i].unregister();
                }
            });
        }
        return;
    }

    // Ensure universal toast notification system is active
    if (!window.LCEduToast && !document.getElementById('lcedu-notify-script')) {
        var notifScript = document.createElement('script');
        notifScript.id = 'lcedu-notify-script';
        notifScript.src = '/assets/js/notify.js';
        notifScript.defer = true;
        document.head.appendChild(notifScript);
    }

    var deferredPrompt = null;
    var swRegistration = null;

    // PWA Global Interface
    window.LCEduPWA = {
        isInstalled: false,
        canInstall: false,
        isOnline: navigator.onLine,
        getRegistration: function () {
            return swRegistration;
        },
        installApp: async function () {
            if (!deferredPrompt) {
                console.log('[LC Edu PWA] No install prompt available.');
                return false;
            }
            try {
                deferredPrompt.prompt();
                var choice = await deferredPrompt.userChoice;
                deferredPrompt = null;
                window.LCEduPWA.canInstall = false;
                window.dispatchEvent(new CustomEvent('pwa-can-install-changed', { detail: { canInstall: false } }));
                return choice.outcome === 'accepted';
            } catch (err) {
                console.warn('[LC Edu PWA] Install prompt error:', err);
                return false;
            }
        },
        updateServiceWorker: function () {
            if (swRegistration && swRegistration.waiting) {
                swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
                window.location.reload();
            }
        },
        getNotificationPermission: function () {
            if (!('Notification' in window)) return 'unsupported';
            return Notification.permission;
        },
        requestNotificationPermission: async function () {
            if (!('Notification' in window)) return 'unsupported';
            if (Notification.permission === 'granted') return 'granted';
            try {
                var permission;
                if (typeof Notification.requestPermission === 'function') {
                    try {
                        permission = await Notification.requestPermission();
                    } catch (_) {
                        permission = await new Promise(function (resolve) {
                            Notification.requestPermission(resolve);
                        });
                    }
                }
                var finalPerm = permission || Notification.permission;
                window.dispatchEvent(new CustomEvent('pwa-notification-permission-changed', { detail: { permission: finalPerm } }));
                return finalPerm;
            } catch (err) {
                console.warn('[LC Edu PWA] Notification permission request error:', err);
                return Notification.permission;
            }
        },
        showDeviceNotification: function (payload) {
            if (!payload) return false;
            if (!('Notification' in window) || Notification.permission !== 'granted') return false;

            var actionTitle = payload.linkText || payload.actionText || 'Xem chi tiết';
            var targetUrl = payload.link || payload.actionUrl || payload.url || '/';
            var bodyText = (payload.content || payload.info || '')
                .replace(/<[^>]*>?/gm, '')
                .replace(/\*\*(.*?)\*\*/g, '$1')
                .replace(/\*(.*?)\*/g, '$1')
                .replace(/__(.*?)__/g, '$1')
                .slice(0, 180);

            var rawMedia = payload.mediaUrl || payload.image;
            var bannerImage = rawMedia;
            if (rawMedia) {
                var ytMatch = String(rawMedia).match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/);
                if (ytMatch && ytMatch[2].length === 11) {
                    bannerImage = 'https://img.youtube.com/vi/' + ytMatch[2] + '/hqdefault.jpg';
                }
            }
            payload.bannerImage = bannerImage;

            if (navigator.serviceWorker && navigator.serviceWorker.controller) {
                navigator.serviceWorker.controller.postMessage({
                    type: 'SHOW_NOTIFICATION',
                    payload: payload
                });
                return true;
            } else if (swRegistration && typeof swRegistration.showNotification === 'function') {
                var notifOpts = {
                    body: bodyText || 'Bạn có thông báo mới từ LC Edu',
                    icon: '/assets/icons/icon-192x192.png',
                    badge: '/assets/icons/favicon-32x32.png',
                    data: { url: targetUrl, notifId: payload.id },
                    actions: (payload.link || payload.actionUrl) ? [{ action: 'open_url', title: actionTitle }] : [],
                    vibrate: [150, 75, 150],
                    tag: payload.id || 'lcedu-notification',
                    renotify: true
                };
                if (bannerImage) {
                    notifOpts.image = bannerImage;
                }

                swRegistration.showNotification(payload.title || 'LC Edu', notifOpts);
                return true;
            } else {
                try {
                    var nOpts = {
                        body: bodyText || 'Bạn có thông báo mới từ LC Edu',
                        icon: '/assets/icons/icon-192x192.png'
                    };
                    if (bannerImage) nOpts.image = bannerImage;
                    var n = new Notification(payload.title || 'LC Edu', nOpts);
                    n.onclick = function () {
                        window.focus();
                        var target = payload.link || payload.actionUrl || '/';
                        if (target) window.location.href = target;
                    };
                    return true;
                } catch (_) {
                    return false;
                }
            }
        }
    };

    // Check if running in standalone mode (already installed)
    function checkStandalone() {
        var isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true ||
            document.referrer.includes('android-app://');
        window.LCEduPWA.isInstalled = isStandalone;
    }
    checkStandalone();

    // Capture install prompt event
    window.addEventListener('beforeinstallprompt', function (e) {
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        e.preventDefault();
        deferredPrompt = e;
        window.LCEduPWA.canInstall = true;
        
        window.dispatchEvent(new CustomEvent('pwa-installable', {
            detail: {
                prompt: deferredPrompt,
                install: window.LCEduPWA.installApp
            }
        }));
        window.dispatchEvent(new CustomEvent('pwa-can-install-changed', { detail: { canInstall: true } }));
        console.log('[LC Edu PWA] App is installable. Event captured.');
    });

    // App installed event
    window.addEventListener('appinstalled', function () {
        deferredPrompt = null;
        window.LCEduPWA.canInstall = false;
        window.LCEduPWA.isInstalled = true;
        window.dispatchEvent(new CustomEvent('pwa-installed'));
        console.log('[LC Edu PWA] App was successfully installed.');
    });

    // Request persistent storage to ensure offline pages and data are never evicted by OS
    if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().then(function (persistent) {
            console.log('[LC Edu PWA] Persistent storage granted:', persistent);
        }).catch(function (err) {
            console.warn('[LC Edu PWA] Storage persist request error:', err);
        });
    }

    // Service Worker Registration
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(function (reg) {
            swRegistration = reg;
        }).catch(function () {});

        window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js', { scope: '/' })
                .then(function (reg) {
                    swRegistration = reg;
                    console.log('[LC Edu PWA] Service Worker registered successfully with scope:', reg.scope);

                    // Check for updates
                    reg.addEventListener('updatefound', function () {
                        var newWorker = reg.installing;
                        if (!newWorker) return;

                        newWorker.addEventListener('statechange', function () {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                console.log('[LC Edu PWA] New update available.');
                                window.dispatchEvent(new CustomEvent('pwa-update-available', {
                                    detail: {
                                        update: window.LCEduPWA.updateServiceWorker
                                    }
                                }));
                                showUpdateToast();
                            }
                        });
                    });
                })
                .catch(function (error) {
                    console.warn('[LC Edu PWA] Service Worker registration failed:', error);
                });

            // Listen for controlling service worker change
            var refreshing = false;
            navigator.serviceWorker.addEventListener('controllerchange', function () {
                if (!refreshing) {
                    refreshing = true;
                    window.location.reload();
                }
            });

            // Lắng nghe lệnh điều hướng từ Service Worker khi người dùng click vào thông báo
            navigator.serviceWorker.addEventListener('message', function (event) {
                if (event.data && event.data.type === 'NAVIGATE_TO_URL' && event.data.url) {
                    if (typeof window.navigateTo === 'function') {
                        window.navigateTo(event.data.url);
                    } else {
                        window.location.href = event.data.url;
                    }
                }
            });
        });
    }

    // Network status listener
    window.addEventListener('online', function () {
        window.LCEduPWA.isOnline = true;
        showNetworkNotification(true);
        window.dispatchEvent(new CustomEvent('pwa-network-status', { detail: { isOnline: true } }));
    });

    window.addEventListener('offline', function () {
        window.LCEduPWA.isOnline = false;
        showNetworkNotification(false);
        window.dispatchEvent(new CustomEvent('pwa-network-status', { detail: { isOnline: false } }));
    });

    // Elegant Toast for Network Notification
    function showNetworkNotification(online) {
        var existing = document.getElementById('nd-network-toast');
        if (existing) existing.remove();

        var toast = document.createElement('div');
        toast.id = 'nd-network-toast';
        toast.style.cssText = [
            'position: fixed',
            'top: 18px',
            'right: 18px',
            'z-index: 2147483640',
            'display: flex',
            'align-items: center',
            'gap: 10px',
            'padding: 10px 16px',
            'border-radius: 99px',
            'font-family: "Plus Jakarta Sans", system-ui, sans-serif',
            'font-size: 13px',
            'font-weight: 700',
            'box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1)',
            'transition: opacity 0.3s ease, transform 0.3s ease',
            online 
                ? 'background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0;'
                : 'background: #fef2f2; color: #991b1b; border: 1px solid #fecaca;'
        ].join(';');

        var dot = document.createElement('span');
        dot.style.cssText = [
            'width: 8px',
            'height: 8px',
            'border-radius: 50%',
            'background-color: ' + (online ? '#22c55e' : '#ef4444')
        ].join(';');

        var text = document.createElement('span');
        text.textContent = online ? 'Đã khôi phục kết nối Internet' : 'Bạn đang ngoại tuyến';

        toast.appendChild(dot);
        toast.appendChild(text);
        document.body.appendChild(toast);

        setTimeout(function () {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-8px)';
            setTimeout(function () {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 300);
        }, 3500);
    }

    // Elegant Toast for Service Worker Update
    function showUpdateToast() {
        if (document.getElementById('nd-update-toast')) return;

        var toast = document.createElement('div');
        toast.id = 'nd-update-toast';
        toast.style.cssText = [
            'position: fixed',
            'bottom: 24px',
            'right: 24px',
            'z-index: 2147483646',
            'background: #1e293b',
            'color: #ffffff',
            'padding: 12px 18px',
            'border-radius: 16px',
            'box-shadow: 0 20px 35px -10px rgba(0, 0, 0, 0.3)',
            'display: flex',
            'align-items: center',
            'gap: 14px',
            'font-family: "Plus Jakarta Sans", system-ui, sans-serif',
            'font-size: 13px',
            'font-weight: 600',
            'animation: pwaSlideUp 0.3s ease-out'
        ].join(';');

        var text = document.createElement('span');
        text.textContent = 'Phiên bản mới đã sẵn sàng!';

        var btn = document.createElement('button');
        btn.textContent = 'Cập nhật';
        btn.style.cssText = [
            'background: #2563eb',
            'color: #ffffff',
            'border: none',
            'padding: 6px 14px',
            'border-radius: 10px',
            'font-size: 12px',
            'font-weight: 700',
            'cursor: pointer'
        ].join(';');
        btn.onclick = function () {
            window.LCEduPWA.updateServiceWorker();
        };

        toast.appendChild(text);
        toast.appendChild(btn);
        document.body.appendChild(toast);
    }
})();


// Auto-prompt Notification Permission & PWA Installation on visit
(function() {
    function initVisitPrompts() {
        if ('Notification' in window && Notification.permission === 'default') {
            var dismissed = false;
            try { dismissed = sessionStorage.getItem('lcedu_notif_prompt_shown') === '1'; } catch(e){}
            if (!dismissed) {
                setTimeout(function() {
                    try { sessionStorage.setItem('lcedu_notif_prompt_shown', '1'); } catch(e){}
                    if (window.LCEduPWA && typeof window.LCEduPWA.requestNotificationPermission === 'function') {
                        window.LCEduPWA.requestNotificationPermission().catch(function(){});
                    } else if (typeof Notification.requestPermission === 'function') {
                        Notification.requestPermission().catch(function(){});
                    }
                }, 3000);
            }
        }

        var installDismissed = false;
        try { installDismissed = sessionStorage.getItem('lcedu_pwa_install_prompt_dismissed') === '1'; } catch(e){}
        if (!installDismissed) {
            window.addEventListener('pwa-installable', function(e) {
                setTimeout(function() {
                    showAutoInstallBanner();
                }, 4000);
            });
            if (window.LCEduPWA && window.LCEduPWA.canInstall) {
                setTimeout(function() {
                    showAutoInstallBanner();
                }, 4000);
            }
        }
    }

    function showAutoInstallBanner() {
        if (document.getElementById('lcedu-auto-pwa-banner')) return;
        var banner = document.createElement('div');
        banner.id = 'lcedu-auto-pwa-banner';
        banner.style.cssText = [
            'position: fixed',
            'bottom: 16px',
            'left: 50%',
            'transform: translateX(-50%)',
            'z-index: 2147483640',
            'width: calc(100% - 32px)',
            'max-width: 440px',
            'background: rgba(255, 255, 255, 0.98)',
            'backdrop-filter: blur(16px)',
            'border: 1px solid rgba(226, 232, 240, 0.9)',
            'border-radius: 20px',
            'padding: 12px 14px',
            'box-shadow: 0 20px 40px -12px rgba(15, 23, 42, 0.25)',
            'display: flex',
            'align-items: center',
            'gap: 12px',
            'font-family: "Nunito", system-ui, sans-serif'
        ].join(';');

        banner.innerHTML = [
            '<img src="/assets/images/logo.svg" alt="LC Edu" style="width: 38px; height: 38px; border-radius: 10px; object-fit: contain; flex-shrink: 0; background: #eff6ff; padding: 4px; border: 1px solid #bfdbfe;" />',
            '<div style="flex: 1; min-width: 0;">',
            '  <div style="font-size: 13px; font-weight: 800; color: #1e293b; line-height: 1.2;">Cài đặt ứng dụng LC Edu</div>',
            '  <div style="font-size: 11px; font-weight: 600; color: #64748b; line-height: 1.2; margin-top: 2px;">Trải nghiệm mượt mà, thông báo tức thì & học tập offline</div>',
            '</div>',
            '<button id="lcedu-pwa-install-btn" style="padding: 7px 13px; font-size: 12px; font-weight: 800; color: #ffffff; background: #2563eb; border: none; border-radius: 12px; cursor: pointer; white-space: nowrap; box-shadow: 0 4px 10px rgba(37,99,235,0.25);">Cài đặt</button>',
            '<button id="lcedu-pwa-dismiss-btn" style="padding: 4px; color: #94a3b8; background: transparent; border: none; font-size: 16px; cursor: pointer; display: flex; align-items: center; justify-content: center;">✕</button>'
        ].join('');

        document.body.appendChild(banner);

        // Tự động đóng banner sau 5 giây nếu người dùng không thao tác
        var autoDismissTimer = setTimeout(function() {
            if (banner && banner.parentNode) {
                banner.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                banner.style.opacity = '0';
                banner.style.transform = 'translate(-50%, 10px)';
                setTimeout(function() {
                    if (banner && banner.parentNode) banner.remove();
                }, 300);
            }
        }, 5000);

        var instBtn = banner.querySelector('#lcedu-pwa-install-btn');
        var disBtn = banner.querySelector('#lcedu-pwa-dismiss-btn');

        if (instBtn) {
            instBtn.onclick = function() {
                if (autoDismissTimer) clearTimeout(autoDismissTimer);
                if (window.LCEduPWA && typeof window.LCEduPWA.installApp === 'function') {
                    window.LCEduPWA.installApp();
                }
                banner.remove();
            };
        }
        if (disBtn) {
            disBtn.onclick = function() {
                if (autoDismissTimer) clearTimeout(autoDismissTimer);
                try { sessionStorage.setItem('lcedu_pwa_install_prompt_dismissed', '1'); } catch(e){}
                banner.remove();
            };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initVisitPrompts);
    } else {
        initVisitPrompts();
    }
})();
