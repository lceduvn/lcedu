/**
 * LC Edu Progressive Web App - Service Worker
 * Version: 1.10.27.2310
 * Scope: /
 * 
 * Logic Caching:
 * - Khi có kết nối mạng: Luôn nạp mới từ máy chủ (Network-First với cache: 'no-cache'),
 *   tuyệt đối không dùng trang/tài nguyên cũ trong bộ nhớ đệm trình duyệt.
 * - Mỗi lần tải thành công: Tự động lưu bản sao trang (HTML), dữ liệu và toàn bộ tài nguyên
 *   vào bộ nhớ máy (Cache Storage bền vững).
 * - Khi mất mạng (kể cả khi đã tắt trình duyệt và mở lại): Nạp lại đầy đủ mọi trang
 *   và dữ liệu đã từng truy cập. Nếu trang chưa từng truy cập thì hiển thị offline.html.
 */

const CORE_VERSION = 'v1.11.3.2125';
const CORE_CACHE_NAME = `lcedu-core-${CORE_VERSION}`;
const PAGES_CACHE_NAME = `lcedu-pages-${CORE_VERSION}`;
const ASSETS_CACHE_NAME = `lcedu-assets-${CORE_VERSION}`;
const DATA_CACHE_NAME = `lcedu-data-${CORE_VERSION}`;

// Các tài nguyên Shell cốt lõi được nạp sẵn khi cài đặt PWA
const PRECACHE_ASSETS = [
    '/',
    '/index.html',
    '/offline.html',
    '/edu/physics-lab/',
    '/edu/physics-lab/index.html',
    '/manifest.webmanifest',
    '/manifest.json',
    '/assets/images/logo.svg',
    '/assets/icons/favicon-16x16.png',
    '/assets/icons/favicon-32x32.png',
    '/assets/icons/icon-192x192.png',
    '/assets/icons/icon-512x512.png',
    '/assets/icons/apple-touch-icon.png',
    '/assets/admin-edu-dist/bundle.js',
    '/assets/admin-edu-dist/style.css',
    '/assets/timetable-dist/bundle.js',
    '/assets/timetable-dist/style.css',
    '/assets/auth-dist/bundle.js',
    '/assets/auth-dist/style.css',
    '/assets/home-dist/bundle.js',
    '/assets/home-dist/style.css',
    '/assets/js/version.js',
    '/assets/js/config.js',
    '/assets/js/firebase-init.js',
    '/assets/js/canonical-auth.js',
    '/assets/js/nd-accounts.js',
    '/font/font.js'
];

// Danh sách host dịch vụ backend / auth cần kết nối trực tiếp (bypass Service Worker)
const BYPASS_HOSTS = [
    'identitytoolkit.googleapis.com',
    'securetoken.googleapis.com',
    'firestore.googleapis.com',
    'firebaseio.com',
    'firebaseinstallations.googleapis.com',
    'cloudfunctions.net'
];

// Thời gian tối đa chờ mạng trước khi tự động chuyển sang đọc từ bộ nhớ máy (ms)
const NETWORK_TIMEOUT_MS = 4000;

// 1. Install Event: Nạp sẵn App Shell cơ sở
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CORE_CACHE_NAME).then(async (coreCache) => {
            const pagesCache = await caches.open(PAGES_CACHE_NAME);
            const assetsCache = await caches.open(ASSETS_CACHE_NAME);

            await Promise.allSettled(
                PRECACHE_ASSETS.map(async (url) => {
                    try {
                        const isCss = url.endsWith('.css');
                        const response = await fetch(url, {
                            cache: 'no-cache',
                            headers: isCss ? { 'Accept': 'text/css,*/*;q=0.1' } : {}
                        });
                        if (response && (response.ok || response.type === 'opaque')) {
                            const contentType = response.headers.get('content-type') || '';
                            if (isCss && contentType.includes('javascript')) {
                                return;
                            }
                            await coreCache.put(url, response.clone());
                            if (url === '/' || url.endsWith('.html')) {
                                await pagesCache.put(url, response.clone());
                            } else {
                                await assetsCache.put(url, response.clone());
                            }
                        }
                    } catch (err) {
                        console.warn(`[PWA SW] Precache warning for ${url}:`, err);
                    }
                })
            );
        }).then(() => {
            // Kích hoạt ngay lập tức mà không cần chờ tab cũ đóng
            return self.skipWaiting();
        })
    );
});

// 2. Activate Event: Dọn dẹp cache core cũ, BẢO TOÀN toàn bộ trang và dữ liệu đã lưu
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                                        // Xóa triệt để toàn bộ cache cũ (bao gồm cledu-*, và các bản lcedu cũ)
                    if (!cacheName.includes(CORE_VERSION)) {
                        console.log('[LC Edu SW] Cleaned up legacy cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            return self.clients.claim();
        })
    );
});

// Kiểm tra URL có thuộc danh sách bỏ qua hay không
function isBypassUrl(url) {
    return BYPASS_HOSTS.some((host) => url.hostname.includes(host));
}

// Lưu trữ linh hoạt trang HTML vào cache để hỗ trợ truy cập ngoại tuyến đa định dạng URL
async function savePageToCache(request, url, response) {
    try {
        const pagesCache = await caches.open(PAGES_CACHE_NAME);
        await pagesCache.put(request, response.clone());
        await pagesCache.put(url.pathname, response.clone());

        if (url.pathname.endsWith('/')) {
            await pagesCache.put(url.pathname + 'index.html', response.clone());
        } else if (url.pathname.endsWith('/index.html')) {
            const dirPath = url.pathname.slice(0, -10);
            await pagesCache.put(dirPath, response.clone());
        }
    } catch (err) {
        console.warn('[PWA SW] Failed to cache page:', err);
    }
}

// Tìm kiếm trang trong bộ nhớ máy khi ngoại tuyến
async function matchCachedPage(request, url) {
    // 1. Thử khớp chính xác URL (bỏ qua query param)
    let match = await caches.match(request, { ignoreSearch: true });
    if (match) return match;

    // 2. Thử khớp theo pathname
    match = await caches.match(url.pathname, { ignoreSearch: true });
    if (match) return match;

    // 3. Thử khớp dạng thư mục + index.html
    if (url.pathname.endsWith('/')) {
        match = await caches.match(url.pathname + 'index.html', { ignoreSearch: true });
        if (match) return match;
    } else if (url.pathname.endsWith('/index.html')) {
        const dirPath = url.pathname.slice(0, -10);
        match = await caches.match(dirPath, { ignoreSearch: true });
        if (match) return match;
    }

    // 4. Khớp gốc '/' hoặc '/index.html'
    if (url.pathname === '/' || url.pathname === '/index.html') {
        match = (await caches.match('/')) || (await caches.match('/index.html'));
        if (match) return match;
    }

    return null;
}

// Hàm fetch mạng có kèm giới hạn thời gian (Timeout)
function fetchWithTimeout(request, timeoutMs = NETWORK_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
            controller.abort();
            reject(new Error('Network timeout'));
        }, timeoutMs);

        fetch(request, {
            cache: 'no-cache', // Ép buộc nạp mới từ server, không đọc từ HTTP cache trình duyệt
            redirect: 'follow', // Tự động follow redirect 301/302 (trailingSlash)
            signal: controller.signal
        })
            .then((res) => {
                clearTimeout(timeoutId);
                resolve(res);
            })
            .catch((err) => {
                clearTimeout(timeoutId);
                reject(err);
            });
    });
}

// 3. Fetch Event: Luôn nạp mới từ server khi có mạng, lưu vào máy để dùng ngoại tuyến
self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);

    // Chỉ xử lý GET request trên giao thức HTTP/HTTPS
    if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
        return;
    }

    // Bỏ qua hoàn toàn môi trường phát triển cục bộ (localhost/127.0.0.1)
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
        return;
    }

    // Bỏ qua các endpoint Firebase Auth và Firestore socket
    if (isBypassUrl(url)) {
        return;
    }

    const isOnline = self.navigator.onLine !== false;

    // =========================================================================
    // Nhánh A: Điều hướng trang HTML (Navigation: Tải trang web)
    // =========================================================================
    if (request.mode === 'navigate' || request.destination === 'document') {
        event.respondWith(
            (async () => {
                // 1. Luôn ưu tiên nạp trực tiếp từ mạng (Network-First)
                try {
                    const networkResponse = await fetch(request);
                    if (networkResponse) {
                        // Nếu mạng trả về trang hợp lệ (200), lưu bản sao vào cache để dùng khi offline
                        if (networkResponse.status === 200) {
                            savePageToCache(request, url, networkResponse.clone()).catch(() => {});
                            if (networkResponse.redirected) {
                                const redirectedUrl = new URL(networkResponse.url);
                                const redirectedRequest = new Request(networkResponse.url);
                                savePageToCache(redirectedRequest, redirectedUrl, networkResponse.clone()).catch(() => {});
                            }
                        }
                        return networkResponse;
                    }
                } catch (err) {
                    console.warn('[PWA SW] Network fetch failed for navigation:', url.pathname, err);
                }

                // 2. CHỈ KHI THỰC SỰ MẤT KẾT NỐI MẠNG: Dùng bản sao offline trong máy
                try {
                    const cachedPage = await matchCachedPage(request, url);
                    if (cachedPage) {
                        return cachedPage;
                    }

                    const offlineFallback = await caches.match('/offline.html');
                    if (offlineFallback) {
                        return offlineFallback;
                    }
                } catch (cacheErr) {
                    console.warn('[PWA SW] Cache match error:', cacheErr);
                }

                // 3. Fallback cuối cùng: Để trình duyệt tự xử lý kết nối gốc
                return fetch(request);
            })()
        );
        return;
    }

    // =========================================================================
    // Nhánh B: Dữ liệu API (/api/* hoặc request JSON)
    // =========================================================================
    if (url.pathname.startsWith('/api/') || request.destination === 'json') {
        event.respondWith(
            (async () => {
                if (isOnline) {
                    try {
                        // CÓ MẠNG: Luôn tải dữ liệu mới từ máy chủ
                        const networkResponse = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
                        if (networkResponse && networkResponse.status === 200) {
                            // Lưu lại dữ liệu vào máy
                            const dataCache = await caches.open(DATA_CACHE_NAME);
                            await dataCache.put(request, networkResponse.clone());
                            return networkResponse;
                        }
                    } catch (err) {
                        console.warn('[PWA SW] Network fetch failed for API:', url.pathname);
                    }
                }

                // MẤT MẠNG: Đọc dữ liệu đã lưu trước đó từ máy
                const cachedData = await caches.match(request, { ignoreSearch: true });
                if (cachedData) {
                    return cachedData;
                }

                // Không có dữ liệu lưu sẵn -> trả về thông báo lỗi ngoại tuyến có cấu trúc
                return new Response(
                    JSON.stringify({
                        error: 'offline',
                        message: 'Bạn đang ngoại tuyến. Dữ liệu này chưa được lưu vào máy.'
                    }),
                    {
                        status: 503,
                        headers: { 'Content-Type': 'application/json; charset=utf-8' }
                    }
                );
            })()
        );
        return;
    }

    // =========================================================================
    // Nhánh C: Tài nguyên tĩnh (JS, CSS, Font, Ảnh, Icon)
    // =========================================================================
    const isStyleReq = request.destination === 'style' || url.pathname.endsWith('.css');
    event.respondWith(
        (async () => {
            try {
                // CÓ MẠNG: Luôn nạp mới từ máy chủ
                const networkResponse = await fetch(request);
                if (networkResponse) {
                    // Trả về ngay lập tức nếu thành công (200, 304, opaque...)
                    if (networkResponse.status === 200 || networkResponse.type === 'opaque') {
                        const contentType = networkResponse.headers.get('content-type') || '';
                        // Bảo vệ tránh lưu nhầm JS module cho request CSS
                        if (!isStyleReq || !contentType.includes('javascript')) {
                            const assetsCache = await caches.open(ASSETS_CACHE_NAME);
                            assetsCache.put(request, networkResponse.clone()).catch(() => {});
                        }
                    }
                    return networkResponse;
                }
            } catch (err) {
                // Lỗi mạng hoặc ngoại tuyến: chuyển xuống đọc bộ nhớ máy
            }

            // MẤT MẠNG: Đọc tài nguyên đã lưu trong máy
            let cachedAsset = await caches.match(request);
            if (cachedAsset && isStyleReq) {
                const contentType = cachedAsset.headers.get('content-type') || '';
                if (contentType.includes('javascript')) {
                    cachedAsset = null;
                }
            }

            if (cachedAsset) {
                return cachedAsset;
            }

            // Thử tìm trong core cache
            const coreMatch = await caches.match(request);
            if (coreMatch) {
                return coreMatch;
            }

            return new Response('', { status: 404, statusText: 'Offline Asset Not Found' });
        })()
    );
});

function getNotificationBannerImage(payload) {
    if (!payload) return undefined;
    const rawUrl = payload.mediaUrl || payload.image;
    if (!rawUrl) return undefined;

    // Trích xuất ảnh bìa chất lượng cao nếu là video YouTube
    const ytMatch = String(rawUrl).match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/);
    if (ytMatch && ytMatch[2].length === 11) {
        return `https://img.youtube.com/vi/${ytMatch[2]}/hqdefault.jpg`;
    }

    return rawUrl;
}

// 4. Message Event: Hỗ trợ cập nhật tức thì, truy vấn phiên bản và hiển thị thông báo thiết bị
self.addEventListener('message', (event) => {
    if (!event.data) return;

    if (event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    } else if (event.data.type === 'GET_VERSION') {
        if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({
                version: CORE_VERSION,
                coreCache: CORE_CACHE_NAME,
                pagesCache: PAGES_CACHE_NAME,
                assetsCache: ASSETS_CACHE_NAME,
                dataCache: DATA_CACHE_NAME
            });
        }
    } else if (event.data.type === 'SHOW_NOTIFICATION') {
        const payload = event.data.payload || {};
        const actionTitle = payload.linkText || payload.actionText || 'Xem chi tiết';
        const targetUrl = payload.link || payload.actionUrl || payload.url || '/';
        const bannerImage = getNotificationBannerImage(payload);
        const isVideo = payload.mediaType === 'video' || (payload.mediaUrl && /youtube\.com|youtu\.be|\.(mp4|webm)($|\?)/i.test(payload.mediaUrl));
        
        let title = payload.title || 'LC Edu';
        if (isVideo && !title.includes('🎬')) {
            title = `🎬 ${title}`;
        }

        // Clean body text (strip html and markdown markers)
        let bodyText = payload.content || payload.info || '';
        bodyText = bodyText
            .replace(/<[^>]*>?/gm, '')
            .replace(/\*\*(.*?)\*\*/g, '$1')
            .replace(/\*(.*?)\*/g, '$1')
            .replace(/__(.*?)__/g, '$1')
            .slice(0, 180);

        const options = {
            body: bodyText || 'Bạn có thông báo mới từ LC Edu',
            icon: '/assets/icons/icon-192x192.png',
            badge: '/assets/icons/favicon-32x32.png',
            ...(bannerImage ? { image: bannerImage } : {}),
            data: {
                url: targetUrl,
                notifId: payload.id
            },
            actions: (payload.link || payload.actionUrl) ? [
                {
                    action: 'open_url',
                    title: actionTitle
                }
            ] : [],
            vibrate: [150, 75, 150],
            tag: payload.id || 'lcedu-notification',
            renotify: true
        };

        event.waitUntil(self.registration.showNotification(title, options));
    }
});

// 5. Push Event: Nhận và hiển thị thông báo Push từ máy chủ
self.addEventListener('push', (event) => {
    let payload = {};
    if (event.data) {
        try {
            payload = event.data.json();
        } catch (_) {
            payload = { title: 'LC Edu', content: event.data.text() };
        }
    }

    const actionTitle = payload.linkText || payload.actionText || 'Xem chi tiết';
    const targetUrl = payload.link || payload.actionUrl || payload.url || '/';
    const bannerImage = getNotificationBannerImage(payload);
    const isVideo = payload.mediaType === 'video' || (payload.mediaUrl && /youtube\.com|youtu\.be|\.(mp4|webm)($|\?)/i.test(payload.mediaUrl));

    let title = payload.title || 'LC Edu';
    if (isVideo && !title.includes('🎬')) {
        title = `🎬 ${title}`;
    }

    let bodyText = payload.content || payload.info || '';
    bodyText = bodyText
        .replace(/<[^>]*>?/gm, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .slice(0, 180);

    const options = {
        body: bodyText || 'Bạn có thông báo mới từ LC Edu',
        icon: '/assets/icons/icon-192x192.png',
        badge: '/assets/icons/favicon-32x32.png',
        ...(bannerImage ? { image: bannerImage } : {}),
        data: {
            url: targetUrl,
            notifId: payload.id
        },
        actions: (payload.link || payload.actionUrl) ? [
            {
                action: 'open_url',
                title: actionTitle
            }
        ] : [],
        vibrate: [150, 75, 150],
        tag: payload.id || 'lcedu-notification',
        renotify: true
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

// 6. Notification Click Event: Chuyển hướng chính xác tới đích khi bấm vào thông báo hoặc nút thao tác
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    const notifData = event.notification.data || {};
    const targetUrl = notifData.url || '/';

    const fullTargetUrl = new URL(targetUrl, self.location.origin).href;
    const targetOrigin = new URL(fullTargetUrl).origin;

    // Nếu là liên kết bên ngoài (khác origin), mở tab mới trực tiếp
    if (targetOrigin !== self.location.origin) {
        if (self.clients.openWindow) {
            return event.waitUntil(self.clients.openWindow(fullTargetUrl));
        }
        return;
    }

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            // 1. Nếu đã có tab trùng khít URL đích, focus vào tab đó
            for (const client of windowClients) {
                if (client.url === fullTargetUrl && 'focus' in client) {
                    return client.focus();
                }
            }
            // 2. Nếu có tab LC Edu bất kỳ đang mở, focus và điều hướng client
            for (const client of windowClients) {
                if ('focus' in client) {
                    client.focus();
                    if ('navigate' in client) {
                        return client.navigate(fullTargetUrl);
                    }
                    client.postMessage({
                        type: 'NAVIGATE_TO_URL',
                        url: fullTargetUrl
                    });
                    return;
                }
            }
            // 3. Nếu chưa có tab nào mở, mở tab mới
            if (self.clients.openWindow) {
                return self.clients.openWindow(fullTargetUrl);
            }
        })
    );
});
