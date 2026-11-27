import { LocalMetricRecord, StemUserParticipant } from './types';

let syncBatchQueue: LocalMetricRecord[] = [];
let syncBatchTimer: any = null;
let isFlushingSync = false;

/**
 * Sanitize an object to ensure no `undefined` fields are sent to Firestore
 */
function sanitizeForFirestore(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        result[key] = sanitizeForFirestore(value as Record<string, unknown>);
      } else {
        result[key] = value;
      }
    }
  }
  return result;
}

/**
 * Get Firestore instance safely with fallback waiting
 */
async function getFirestoreInstance(): Promise<any> {
  if (typeof window === 'undefined') return null;
  let db = (window as any).firebaseFirestore || (window as any).firestoreDb;
  if (!db) {
    for (let i = 0; i < 15 && !((window as any).firebaseFirestore || (window as any).firestoreDb); i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    db = (window as any).firebaseFirestore || (window as any).firestoreDb;
  }
  return db;
}

/**
 * Flush queued records to Cloud Firestore `stem_analytics_records` in a single batch
 */
async function flushSyncQueue(): Promise<void> {
  if (isFlushingSync || syncBatchQueue.length === 0) return;
  isFlushingSync = true;
  const recordsToSync = [...syncBatchQueue];
  syncBatchQueue = [];

  try {
    const db = await getFirestoreInstance();
    if (!db) {
      // Re-queue if db not available yet
      syncBatchQueue.unshift(...recordsToSync);
      isFlushingSync = false;
      return;
    }

    const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);

    // Write records concurrently (up to 10 at a time)
    const chunks: LocalMetricRecord[][] = [];
    for (let i = 0; i < recordsToSync.length; i += 10) {
      chunks.push(recordsToSync.slice(i, i + 10));
    }

    for (const chunk of chunks) {
      await Promise.allSettled(
        chunk.map((rec) => {
          const docRef = doc(db, 'stem_analytics_records', rec.id);
          const sanitizedPayload = sanitizeForFirestore(rec as unknown as Record<string, unknown>);
          return setDoc(docRef, sanitizedPayload, { merge: true });
        })
      );
    }
  } catch (err) {
    console.warn('[Analytics CloudSync] Background sync notice:', err);
    // Put back up to 50 records to retry later
    if (syncBatchQueue.length < 50) {
      syncBatchQueue.unshift(...recordsToSync.slice(-20));
    }
  } finally {
    isFlushingSync = false;
  }
}

/**
 * Queue a metric record for asynchronous background synchronization to Firestore
 */
export function queueRecordForCloudSync(record: LocalMetricRecord): void {
  // Never sync records created from admin path
  const p = (record.path || '').toLowerCase();
  if (p.startsWith('/admin') || p.includes('/admin/') || p.includes('/admin') || p.startsWith('/edu/admin')) {
    return;
  }

  syncBatchQueue.push(record);

  if (syncBatchQueue.length >= 5) {
    if (syncBatchTimer) clearTimeout(syncBatchTimer);
    flushSyncQueue();
  } else if (!syncBatchTimer) {
    syncBatchTimer = setTimeout(() => {
      syncBatchTimer = null;
      flushSyncQueue();
    }, 2000);
  }
}

/**
 * Fetch all historical metric records from Cloud Firestore across ALL users
 */
export async function fetchAllCloudStemRecords(maxLimit = 1500): Promise<LocalMetricRecord[]> {
  try {
    const db = await getFirestoreInstance();
    if (!db) return [];

    const { collection, getDocs, query, orderBy, limit } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const q = query(collection(db, 'stem_analytics_records'), orderBy('timestamp', 'desc'), limit(maxLimit));
    const snap = await getDocs(q);

    const cloudRecords: LocalMetricRecord[] = [];
    snap.forEach((d: any) => {
      const data = d.data();
      if (data && data.name) {
        cloudRecords.push({
          id: d.id,
          sessionId: data.sessionId || 'cloud_session',
          userId: data.userId,
          userLcid: data.userLcid,
          userRole: data.userRole,
          timestamp: data.timestamp || new Date().toISOString(),
          env: data.env || 'staging',
          type: data.type || 'event',
          name: data.name,
          category: data.category,
          durationSeconds: data.durationSeconds,
          properties: data.properties,
          path: data.path || '',
          isMobile: Boolean(data.isMobile),
          viewportWidth: data.viewportWidth || 1024,
          rapidRepeat: Boolean(data.rapidRepeat),
        });
      }
    });

    return cloudRecords;
  } catch (err) {
    console.warn('[Analytics CloudSync] Failed to fetch cloud records:', err);
    return [];
  }
}

/**
 * Fetch system users profile map from Firestore users collection
 */
export async function fetchSystemUsersProfileMap(): Promise<Record<string, { displayName: string; lcid: string; role: string; codeId: string }>> {
  try {
    const db = await getFirestoreInstance();
    if (!db) return {};

    const { collection, getDocs, query, limit } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const snap = await getDocs(query(collection(db, 'users'), limit(500)));
    const userMap: Record<string, { displayName: string; lcid: string; role: string; codeId: string }> = {};

    snap.forEach((d: any) => {
      const u = d.data();
      const codeId = u.codeId || d.id;
      const lcid = u.lcid || u.ndid || codeId;
      const name = u.displayName || u.fullname || u.name || lcid;
      const role = u.role || 'user';

      const info = { displayName: name, lcid, role, codeId };
      if (codeId) userMap[codeId.toLowerCase()] = info;
      if (lcid) userMap[lcid.toLowerCase()] = info;
      if (d.id) userMap[d.id.toLowerCase()] = info;
      if (u.uid) userMap[u.uid.toLowerCase()] = info;
    });

    return userMap;
  } catch (err) {
    console.warn('[Analytics CloudSync] Failed to fetch users profile map:', err);
    return {};
  }
}
