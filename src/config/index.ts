/**
 * LC Edu — Central Application Configuration & Environment Settings
 * Typed configuration module.
 */

export interface SystemConfig {
  geminiApiKey: string;
  firebaseApiKey: string;
  firebaseAuthDomain: string;
  firebaseDatabaseURL: string;
  firebaseProjectId: string;
  firebaseStorageBucket: string;
  firebaseMessagingSenderId: string;
  firebaseAppId: string;
  firebaseMeasurementId: string;
  geminiFunctionUrl: string;
  cloudflareWorkerUrl: string;
  imgbbApiKey: string;
  stableModel: string;
  version: string;
  lastUpdated: string;
}

export const EDU_CONFIG: SystemConfig = {
  geminiApiKey: "",
  firebaseApiKey: "AIzaSyCHaXsCkXrxG8r3pT_-WveneQi6Kq-2G94",
  firebaseAuthDomain: "lcedu-vn.firebaseapp.com",
  firebaseDatabaseURL: "https://lcedu-vn-default-rtdb.asia-southeast1.firebasedatabase.app",
  firebaseProjectId: "lcedu-vn",
  firebaseStorageBucket: "lcedu-vn.firebasestorage.app",
  firebaseMessagingSenderId: "154689700353",
  firebaseAppId: "1:154689700353:web:505b15434e54b049deb600",
  firebaseMeasurementId: "G-E3CE1V401L",
  geminiFunctionUrl: "__GEMINI_FUNCTION_URL_PLACEHOLDER__",
  cloudflareWorkerUrl: "__CLOUDFLARE_WORKER_URL_PLACEHOLDER__",
  imgbbApiKey: "2a4cdcb0b45544f03ee3d0450ce04556",
  stableModel: "gemini-3.1-flash-lite",
  version: "2.8.0",
  lastUpdated: "2026-11-14",
};

export function isConfigSet(val?: string | null): boolean {
  return Boolean(val && !val.includes("PLACEHOLDER") && val.trim() !== "");
}

// Expose on window for backward-compatibility with remaining legacy scripts
if (typeof window !== "undefined") {
  (window as any).EDU_CONFIG = EDU_CONFIG;
}
