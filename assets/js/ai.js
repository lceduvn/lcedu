/**
 * LC Edu — AI Assistant Loader
 * Ensures /assets/js/edu_ai.js (LCAI Assistant) is loaded across pages.
 */
(function() {
    if (!document.querySelector('script[src*="edu_ai.js"]')) {
        const s = document.createElement('script');
        s.src = '/assets/js/edu_ai.js';
        s.defer = true;
        document.head.appendChild(s);
    }
})();
