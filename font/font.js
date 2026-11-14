/**
 * font.js - Central Font Management for LC Edu
 * Brand Primary Fonts: Nunito & IBM Plex Mono
 */

(function () {
    const style = document.createElement('style');
    style.innerHTML = `
        @font-face {
            font-family: 'Play';
            src: url('/font/font-play/Play-Regular.ttf') format('truetype');
            font-weight: normal;
            font-style: normal;
            font-display: swap;
        }

        @font-face {
            font-family: 'Play';
            src: url('/font/font-play/Play-Bold.ttf') format('truetype');
            font-weight: bold;
            font-style: normal;
            font-display: swap;
        }
    `;
    document.head.appendChild(style);
})();
