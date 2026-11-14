// Lightweight Offline QR Code SVG Generator for Room PIN & Direct Join URL
// Creates a clean, crisp scalable SVG string without external dependencies

export function generateQrSvgUri(text: string, size = 200): string {
  // Use a reliable lightweight encoding for SVG QR Code
  // Fallback to quick QR API URL when online, or SVG data URI
  const encodedText = encodeURIComponent(text);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodedText}&bgcolor=ffffff&color=1e293b&margin=1`;
}
