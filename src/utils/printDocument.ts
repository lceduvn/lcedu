/**
 * Tiện ích in / xuất PDF chỉ riêng phần nội dung tài liệu thông qua iframe ẩn,
 * tránh in cả thanh điều hướng (Navbar), sidebar và khung ứng dụng SPA.
 */

function copyHeadStyles(targetDoc: Document): void {
  const headNodes = document.head.querySelectorAll('link[rel="stylesheet"], style');
  headNodes.forEach((node) => {
    targetDoc.head.appendChild(node.cloneNode(true));
  });

  const printStyle = targetDoc.createElement('style');
  printStyle.textContent = `
    @page {
      size: A4;
      margin: 16mm;
    }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      margin: 0 !important;
      padding: 0 !important;
      height: auto !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-hidden, [data-print-hidden="true"] {
      display: none !important;
    }
  `;
  targetDoc.head.appendChild(printStyle);
}

export function printHtmlInIframe(bodyHtml: string, title = 'Tài liệu LC Edu'): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title></head><body></body></html>`);
  doc.close();

  copyHeadStyles(doc);

  const wrapper = doc.createElement('div');
  wrapper.className = 'lc-print-root';
  wrapper.innerHTML = bodyHtml;
  doc.body.appendChild(wrapper);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  }, 250);
}

export function printElementInIframe(element: HTMLElement | null, title = 'Tài liệu LC Edu'): void {
  if (!element) return;
  printHtmlInIframe(element.outerHTML, title);
}
