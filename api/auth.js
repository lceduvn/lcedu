/**
 * Vercel Serverless Function Adapter for LC Edu Canonical Auth
 *
 * Implements a standard Node.js HTTP request listener for Vercel Functions:
 * - Replaces firebase-functions v2 onRequest wrapper
 * - Integrates directly with functions/src/index.js (Canonical Foundation)
 * - Strict CORS policy: https://lcedu-vn.web.app (plus local dev)
 * - Exposes all 21 Canonical Auth endpoints under /api/:endpoint or /api/auth?action=:endpoint
 */

'use strict';

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const canonicalFoundation = require('../functions/src/index');

const ALLOWED_ORIGINS = [
  'https://lcedu-vn.web.app',
  'https://lcedu-vn.firebaseapp.com',
  'http://localhost:3000',
  'http://localhost:5000',
  'http://localhost:5500',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5500'
];

function setCORSHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://lcedu-vn.web.app');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

async function parseBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let bodyStr = '';
    req.on('data', chunk => { bodyStr += chunk; });
    req.on('end', () => {
      try {
        resolve(bodyStr ? JSON.parse(bodyStr) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

async function getAuthenticatedCodeId(req, auth) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.split('Bearer ')[1];
  try {
    const decoded = await auth.verifyIdToken(idToken);
    return decoded.uid;
  } catch {
    return null;
  }
}

async function handleCanonicalAuth(req, res) {
  setCORSHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  // Parse URL pathname to determine action
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathParts = urlObj.pathname.split('/').filter(Boolean);
  let action = urlObj.searchParams.get('action');

  if (!action) {
    action = pathParts[pathParts.length - 1];
    if (action === 'auth' || action === 'index' || action === 'api') {
      action = pathParts[pathParts.length - 2] || '';
    }
  }

  // Fallback check query parameter
  if (!action || action === 'api') {
    action = urlObj.searchParams.get('endpoint') || urlObj.searchParams.get('action') || '';
  }

  if (req.method === 'GET' && (action === 'health' || !action)) {
    const emailDiag = canonicalFoundation.validateEmailConfig ? canonicalFoundation.validateEmailConfig() : null;
    sendJson(res, 200, {
      status: 'ok',
      service: 'nd-canonical-auth',
      runtime: 'vercel-node',
      email: emailDiag ? {
        provider: emailDiag.provider,
        configured: emailDiag.apiKeyConfigured,
        ready: emailDiag.isProductionReady,
        sender: emailDiag.senderAddress,
      } : undefined,
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'ChĂ¡Â»â€° hĂ¡Â»â€” trĂ¡Â»Â£ phĂ†Â°Ă†Â¡ng thĂ¡Â»Â©c POST' } });
    return;
  }

  const body = await parseBody(req);
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || null;
  const userAgent = req.headers['user-agent'] || null;

  const db = canonicalFoundation.getFirestoreDb();
  const auth = canonicalFoundation.getAuth();

  try {
    switch (action) {
      case 'registerUser': {
        const result = await canonicalFoundation.registerUser({
          db,
          auth,
          ndid: body.ndid || body.lcid,
          password: body.password,
          email: body.email,
          name: body.name,
          displayName: body.displayName,
          ip,
          userAgent,
          idempotencyKey: body.idempotencyKey,
        });
        sendJson(res, 201, result);
        return;
      }

      case 'loginUser': {
        const result = await canonicalFoundation.loginUser({
          db,
          auth,
          identifier: body.identifier || body.lcid || body.ndid || body.email,
          password: body.password,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'changePassword': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.changePassword({
          db,
          auth,
          codeId,
          currentPassword: body.currentPassword,
          newPassword: body.newPassword,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'changeNdid': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.changeNdid({
          db,
          codeId,
          newNdid: body.newNdid,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'linkGoogleIdentity': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.linkGoogleIdentity({
          db,
          auth,
          codeId,
          googleSubjectId: body.googleSubjectId || null,
          googleEmail: body.googleEmail || null,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'unlinkGoogleIdentity': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.unlinkGoogleIdentity({
          db,
          auth,
          codeId,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'requestRecoveryCode': {
        const result = await canonicalFoundation.requestAccountRecovery({
          db,
          identifier: body.identifier || '',
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'verifyRecoveryCode': {
        const result = await canonicalFoundation.verifyRecoveryCode({
          db,
          identifier: body.identifier || '',
          code: body.code || '',
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'resetPasswordWithRecovery': {
        const result = await canonicalFoundation.resetPasswordWithRecovery({
          db,
          auth,
          identifier: body.identifier || '',
          resetToken: body.resetToken || '',
          newPassword: body.newPassword || '',
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'registerSession': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.registerSession({
          db,
          codeId,
          sessionId: body.sessionId || null,
          deviceId: body.deviceId || null,
          deviceLabel: body.deviceLabel || null,
          userAgent,
          ip,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'getActiveSessions': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const currentSessionId = urlObj.searchParams.get('currentSessionId') || body.currentSessionId || null;
        const result = await canonicalFoundation.listActiveSessions({
          db,
          codeId,
          currentSessionId,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'revokeSession': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.revokeUserSession({
          db,
          auth,
          codeId,
          sessionId: body.sessionId,
          currentSessionId: body.currentSessionId || null,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'revokeOtherSessions': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.revokeOtherUserSessions({
          db,
          auth,
          codeId,
          currentSessionId: body.currentSessionId || null,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'registerTrustedDevice': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.registerTrustedDeviceForUser({
          db,
          codeId,
          deviceId: body.deviceId || null,
          deviceLabel: body.deviceLabel || null,
          deviceFingerprint: body.deviceFingerprint || null,
          userAgent,
          ip,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'getTrustedDevices': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const currentDeviceId = urlObj.searchParams.get('currentDeviceId') || body.currentDeviceId || null;
        const result = await canonicalFoundation.listTrustedDevicesForUser({
          db,
          codeId,
          currentDeviceId,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'revokeTrustedDevice': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.revokeTrustedDeviceForUser({
          db,
          codeId,
          deviceId: body.deviceId,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'getSecurityActivity': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const limitParam = urlObj.searchParams.get('limit') || body.limit || '20';
        const limit = parseInt(limitParam, 10);
        const result = await canonicalFoundation.getRecentSecurityActivityForUser({
          db,
          codeId,
          limit: isNaN(limit) ? 20 : limit,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'updateUserStatus': {
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YĂªu cáº§u phiĂªn Ä‘Äƒng nháº­p há»£p lá»‡.' } });
          return;
        }
        await canonicalFoundation.assertAdmin(db, callerCodeId);
        if (body.targetCodeId === callerCodeId) {
           throw new canonicalFoundation.ForbiddenError('KhĂ´ng thá»ƒ tá»± Ä‘á»•i tráº¡ng thĂ¡i cá»§a chĂ­nh mĂ¬nh.');
        }
        await db.collection('users').doc(body.targetCodeId).update({
           status: body.status,
           updatedAt: canonicalFoundation.admin.firestore.FieldValue.serverTimestamp()
        });
        sendJson(res, 200, { success: true, message: 'Cáº­p nháº­t tráº¡ng thĂ¡i thĂ nh cĂ´ng' });
        return;
      }

      case 'deleteUser': {
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YĂªu cáº§u phiĂªn Ä‘Äƒng nháº­p há»£p lá»‡.' } });
          return;
        }
        await canonicalFoundation.assertOwner(db, callerCodeId);
        if (body.targetCodeId === callerCodeId) {
           throw new canonicalFoundation.ForbiddenError('KhĂ´ng thá»ƒ tá»± xĂ³a chĂ­nh mĂ¬nh.');
        }
        try {
           await canonicalFoundation.admin.auth().deleteUser(body.targetCodeId);
        } catch (e) {
           // ignore if user not found in auth
        }
        await db.collection('users').doc(body.targetCodeId).delete();
        sendJson(res, 200, { success: true, message: 'XĂ³a ngÆ°á»i dĂ¹ng thĂ nh cĂ´ng' });
        return;
      }

      case 'lockUser': {
        // KhĂ³a tĂ i khoáº£n cĂ³ thá»i háº¡n â€” Admin hoáº·c Owner
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YĂªu cáº§u phiĂªn Ä‘Äƒng nháº­p há»£p lá»‡.' } });
          return;
        }
        const callerCtx = await canonicalFoundation.getUserAuthorizationContext(db, callerCodeId);
        canonicalFoundation.assertAdmin(callerCtx);

        const { targetCodeId, reason, durationMs } = body;
        if (!targetCodeId) {
          sendJson(res, 400, { success: false, error: { code: 'VALIDATION_ERROR', message: 'Thiáº¿u targetCodeId.' } });
          return;
        }
        if (targetCodeId === callerCodeId) {
          sendJson(res, 403, { success: false, error: { code: 'FORBIDDEN', message: 'KhĂ´ng thá»ƒ tá»± khĂ³a chĂ­nh mĂ¬nh.' } });
          return;
        }

        // Max 5 nÄƒm = 5 * 365.25 * 24 * 3600 * 1000
        const MAX_LOCK_MS = 5 * 365.25 * 24 * 3600 * 1000;
        const lockMs = Math.min(Math.max(Number(durationMs) || 86400000, 1000), MAX_LOCK_MS);
        const lockedUntil = Date.now() + lockMs;

        const lockPayload = {
          status: 'banned',
          lockedUntil,
          lockReason: reason || 'Vi pháº¡m quy Ä‘á»‹nh há»‡ thá»‘ng.',
          lockedBy: callerCodeId,
          lockedAt: canonicalFoundation.admin.firestore.FieldValue.serverTimestamp(),
          pendingAction: {
            type: 'lock',
            lockedUntil,
            reason: reason || 'Vi pháº¡m quy Ä‘á»‹nh há»‡ thá»‘ng.',
            performedBy: callerCodeId,
            performedAt: Date.now(),
          },
        };

        await db.collection('users').doc(targetCodeId).update(lockPayload);

        // Ghi vĂ o Realtime Database Ä‘á»ƒ trigger realtime overlay ngay láº­p tá»©c
        try {
          const rtdb = canonicalFoundation.admin.database();
          await rtdb.ref(`userActions/${targetCodeId}`).set({
            type: 'lock',
            lockedUntil,
            reason: reason || 'Vi pháº¡m quy Ä‘á»‹nh há»‡ thá»‘ng.',
            performedBy: callerCodeId,
            performedAt: Date.now(),
          });
        } catch (_) {}

        await canonicalFoundation.recordSecurityEvent(db, {
          eventType: 'user_locked',
          actorCodeID: callerCodeId,
          targetCodeID: targetCodeId,
          ip, userAgent,
          details: { reason: reason || '', durationMs: lockMs, lockedUntil },
        });

        sendJson(res, 200, { success: true, message: 'ÄĂ£ khĂ³a tĂ i khoáº£n thĂ nh cĂ´ng.' });
        return;
      }

      case 'unlockUser': {
        // Má»Ÿ khĂ³a tĂ i khoáº£n â€” Admin hoáº·c Owner
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YĂªu cáº§u phiĂªn Ä‘Äƒng nháº­p há»£p lá»‡.' } });
          return;
        }
        const callerCtx = await canonicalFoundation.getUserAuthorizationContext(db, callerCodeId);
        canonicalFoundation.assertAdmin(callerCtx);

        const { targetCodeId } = body;
        if (!targetCodeId) {
          sendJson(res, 400, { success: false, error: { code: 'VALIDATION_ERROR', message: 'Thiáº¿u targetCodeId.' } });
          return;
        }

        await db.collection('users').doc(targetCodeId).update({
          status: 'active',
          lockedUntil: canonicalFoundation.admin.firestore.FieldValue.delete(),
          lockReason: canonicalFoundation.admin.firestore.FieldValue.delete(),
          lockedBy: canonicalFoundation.admin.firestore.FieldValue.delete(),
          lockedAt: canonicalFoundation.admin.firestore.FieldValue.delete(),
          pendingAction: canonicalFoundation.admin.firestore.FieldValue.delete(),
        });

        // XĂ³a khá»i RTDB
        try {
          const rtdb = canonicalFoundation.admin.database();
          await rtdb.ref(`userActions/${targetCodeId}`).remove();
        } catch (_) {}

        await canonicalFoundation.recordSecurityEvent(db, {
          eventType: 'user_unlocked',
          actorCodeID: callerCodeId,
          targetCodeID: targetCodeId,
          ip, userAgent,
          details: {},
        });

        sendJson(res, 200, { success: true, message: 'ÄĂ£ má»Ÿ khĂ³a tĂ i khoáº£n.' });
        return;
      }

      case 'deleteUserPermanent': {
        // XĂ³a vÄ©nh viá»…n â€” CHá»ˆ OWNER
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YĂªu cáº§u phiĂªn Ä‘Äƒng nháº­p há»£p lá»‡.' } });
          return;
        }
        await canonicalFoundation.assertOwner(db, callerCodeId);

        const { targetCodeId, reason } = body;
        if (!targetCodeId) {
          sendJson(res, 400, { success: false, error: { code: 'VALIDATION_ERROR', message: 'Thiáº¿u targetCodeId.' } });
          return;
        }
        if (targetCodeId === callerCodeId) {
          sendJson(res, 403, { success: false, error: { code: 'FORBIDDEN', message: 'KhĂ´ng thá»ƒ tá»± xĂ³a chĂ­nh mĂ¬nh.' } });
          return;
        }

        // ÄĂ¡nh dáº¥u pendingAction = 'delete' trÆ°á»›c Ä‘á»ƒ trigger realtime overlay
        const rtdb = canonicalFoundation.admin.database();
        try {
          await rtdb.ref(`userActions/${targetCodeId}`).set({
            type: 'delete',
            reason: reason || 'TĂ i khoáº£n bá»‹ xĂ³a vÄ©nh viá»…n.',
            performedBy: callerCodeId,
            performedAt: Date.now(),
          });
        } catch (_) {}

        // Láº¥y thĂ´ng tin user
        const userDoc = await db.collection('users').doc(targetCodeId).get();
        const userData = userDoc.exists ? userDoc.data() : {};

        // Xá»­ lĂ½ tĂ i liá»‡u chung (exams): chuyá»ƒn thĂ nh khĂ´ng cĂ³ createdBy
        try {
          const examsSnap = await db.collection('exams').where('createdBy', '==', targetCodeId).get();
          const batch = db.batch();
          examsSnap.docs.forEach(d => {
            batch.update(d.ref, {
              createdBy: null,
              ownerDeleted: true,
              ownerDeletedAt: canonicalFoundation.admin.firestore.FieldValue.serverTimestamp(),
            });
          });
          if (!examsSnap.empty) await batch.commit();
        } catch (_) {}

        // XĂ³a tĂ i liá»‡u cĂ¡ nhĂ¢n (timetable)
        try {
          const timetableSnap = await db.collection('timetables').where('uid', '==', targetCodeId).get();
          const batch2 = db.batch();
          timetableSnap.docs.forEach(d => batch2.delete(d.ref));
          if (!timetableSnap.empty) await batch2.commit();
        } catch (_) {}

        // XĂ³a NDID mapping
        if (userData.ndid) {
          try {
            await db.collection('ndids').doc(userData.ndid.toLowerCase()).delete();
          } catch (_) {}
        }
        if (userData.email) {
          try {
            await db.collection('emails').doc(userData.email.toLowerCase()).delete();
          } catch (_) {}
        }

        // XĂ³a Firebase Auth account
        try {
          await canonicalFoundation.admin.auth().deleteUser(targetCodeId);
        } catch (_) {}

        // XĂ³a Firestore user document
        await db.collection('users').doc(targetCodeId).delete();

        // XĂ³a RTDB userActions (dá»n dáº¹p)
        try {
          await rtdb.ref(`userActions/${targetCodeId}`).remove();
        } catch (_) {}

        await canonicalFoundation.recordSecurityEvent(db, {
          eventType: 'user_deleted_permanent',
          actorCodeID: callerCodeId,
          targetCodeID: targetCodeId,
          ip, userAgent,
          details: { reason: reason || '', targetNdid: userData.ndid || '' },
        });

        sendJson(res, 200, { success: true, message: 'ÄĂ£ xĂ³a vÄ©nh viá»…n tĂ i khoáº£n.' });
        return;
      }

      case 'updateUserRole': {
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.updateUserRoleAndLevel({
          db,
          callerCodeId,
          targetCodeId: body.targetCodeId,
          newRole: body.role,
          newAdminLevel: body.adminLevel !== undefined ? body.adminLevel : null,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'adminGetUsers': {
        const callerCodeId = await getAuthenticatedCodeId(req, auth);
        if (!callerCodeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const callerContext = await canonicalFoundation.getUserAuthorizationContext(db, callerCodeId);
        canonicalFoundation.assertAdmin(callerContext);

        const rawPageSize = parseInt(urlObj.searchParams.get('pageSize') || body.pageSize || '20', 10);
        const pageSize = Math.min(Math.max(isNaN(rawPageSize) ? 20 : rawPageSize, 1), 100);
        const cursor = (urlObj.searchParams.get('cursor') || body.cursor || '').trim() || null;
        const roleFilter = (urlObj.searchParams.get('role') || body.role || '').trim().toLowerCase();

        let query = db.collection('users').orderBy('codeId').limit(pageSize + 1);
        if (roleFilter && (roleFilter === 'admin' || roleFilter === 'user')) {
          query = query.where('role', '==', roleFilter);
        }
        if (cursor) {
          query = query.startAfter(cursor);
        }

        const snapshot = await query.get();
        const docs = snapshot.docs;
        const hasMore = docs.length > pageSize;
        const userDocs = hasMore ? docs.slice(0, pageSize) : docs;
        const nextCursor = hasMore && userDocs.length > 0 ? userDocs[userDocs.length - 1].id : null;

        const users = userDocs.map((doc) => {
          const data = doc.data() || {};
          let formattedCreatedAt = null;
          if (data.createdAt) {
            if (typeof data.createdAt.toDate === 'function') {
              formattedCreatedAt = data.createdAt.toDate().toISOString();
            } else if (typeof data.createdAt === 'number') {
              formattedCreatedAt = new Date(data.createdAt).toISOString();
            } else if (typeof data.createdAt === 'string') {
              formattedCreatedAt = data.createdAt;
            }
          }
          return {
            codeId: doc.id,
            ndid: data.ndid || null,
            email: data.email || null,
            displayName: data.displayName || data.name || null,
            role: data.role || 'user',
            adminLevel: data.adminLevel || null,
            eduRole: data.eduRole || null,
            status: data.status || 'active',
            createdAt: formattedCreatedAt,
            photoURL: data.photoURL || null,
            lockedUntil: data.lockedUntil || null,
            lockReason: data.lockReason || null,
            lockedBy: data.lockedBy || null,
          };
        });

        sendJson(res, 200, {
          success: true,
          users,
          nextCursor,
          hasMore,
        });
        return;
      }

      case 'loginWithGoogle': {
        // Expected fields:
        // - googleSubjectId (string) Ă¢â‚¬â€œ always present
        // - googleEmail (optional) Ă¢â‚¬â€œ may be sent for email verification
        // - googleDisplayName (optional)
        // - ndid (optional) Ă¢â‚¬â€œ present when client is provisioning a new account
        // - pendingSessionId (optional) Ă¢â‚¬â€œ present when provisioning request follows a pending session
        const { googleSubjectId, googleEmail = null, googleDisplayName = null, ndid, pendingSessionId } = body;
        if (!googleSubjectId || typeof googleSubjectId !== 'string') {
          sendJson(res, 400, { success: false, error: { code: 'VALIDATION_ERROR', message: 'Google Subject ID khÄ‚Â´ng hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const cleanSubjectId = googleSubjectId.trim();
        // Try to resolve an existing linked Google identity
        const mapping = await canonicalFoundation.resolveGoogleSubjectToCodeId(db, cleanSubjectId);
        if (mapping && mapping.codeId) {
          // Existing linked account Ă¢â‚¬â€œ issue custom token (same as original flow)
          const codeId = mapping.codeId;
          const userDoc = await db.collection(canonicalFoundation.USERS_COLLECTION).doc(codeId).get();
          if (!userDoc.exists) {
            sendJson(res, 401, { success: false, error: { code: 'AUTH_CREDENTIALS_INVALID', message: 'ThÄ‚Â´ng tin Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p khÄ‚Â´ng hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
            return;
          }
          const userData = userDoc.data();
          if (userData.status === 'locked') {
            sendJson(res, 403, { success: false, error: { code: 'ACCOUNT_LOCKED', message: 'TÄ‚Â i khoĂ¡ÂºÂ£n Ă„â€˜Ä‚Â£ bĂ¡Â»â€¹ khÄ‚Â³a do Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p sai nhiĂ¡Â»Âu lĂ¡ÂºÂ§n. Vui lÄ‚Â²ng khÄ‚Â´i phĂ¡Â»Â¥c tÄ‚Â i khoĂ¡ÂºÂ£n.' } });
            return;
          }
          if (userData.status === 'disabled' || userData.status === 'banned') {
            sendJson(res, 403, { success: false, error: { code: 'ACCOUNT_DISABLED', message: 'TÄ‚Â i khoĂ¡ÂºÂ£n nÄ‚Â y Ă„â€˜Ä‚Â£ bĂ¡Â»â€¹ vÄ‚Â´ hiĂ¡Â»â€¡u hÄ‚Â³a hoĂ¡ÂºÂ·c tĂ¡ÂºÂ¡m khÄ‚Â³a.' } });
            return;
          }
          const customToken = await auth.createCustomToken(codeId);
          await canonicalFoundation.recordSecurityEvent(db, {
            eventType: 'google_login_success',
            actorCodeID: codeId,
            targetCodeID: codeId,
            ip,
            userAgent,
            details: { googleSubjectId: cleanSubjectId },
          });
          await db.collection(canonicalFoundation.USERS_COLLECTION).doc(codeId).update({
            lastLoginAt: canonicalFoundation.admin.firestore.FieldValue.serverTimestamp(),
          });
          sendJson(res, 200, {
            success: true,
            codeId,
            customToken,
            user: {
              codeId,
              ndid: userData.ndid || '',
              displayName: userData.displayName || userData.name || userData.ndid || '',
              role: userData.role || 'user',
              adminLevel: userData.adminLevel || null,
            },
          });
          return;
        }
        // No existing mapping Ă¢â‚¬â€œ this is a firstĂ¢â‚¬â€˜time Google login
        if (ndid && pendingSessionId) {
          // Client is provisioning a new account using the pending session
          const provisionResult = await canonicalFoundation.provisionGoogleAccount({
            db,
            auth,
            pendingSessionId,
            ndid,
            ip,
            userAgent,
          });
          // provisionGoogleAccount returns { success, codeId, customToken, user }
          sendJson(res, 200, provisionResult);
          return;
        }
        // Otherwise create a pending session and ask client to provide NDID
        const pending = await canonicalFoundation.createGooglePendingSession(db, {
          googleSubjectId: cleanSubjectId,
          googleEmail,
          googleDisplayName,
        });
        sendJson(res, 200, {
          success: false,
          needsProvisioning: true,
          pendingSessionId: pending.pendingSessionId,
          expiresAt: pending.expiresAt,
        });
        return;
      }

      case 'sendVerificationEmail': {
        const codeId = await getAuthenticatedCodeId(req, auth);
        if (!codeId) {
          sendJson(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: 'YÄ‚Âªu cĂ¡ÂºÂ§u phiÄ‚Âªn Ă„â€˜Ă„Æ’ng nhĂ¡ÂºÂ­p hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.generateEmailVerification({
          db,
          codeId,
          email: body.email || null,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      case 'verifyEmail': {
        const token = body.token || urlObj.searchParams.get('token');
        if (!token || typeof token !== 'string') {
          sendJson(res, 400, { success: false, error: { code: 'INVALID_ARGUMENT', message: 'Vui lÄ‚Â²ng cung cĂ¡ÂºÂ¥p mÄ‚Â£ xÄ‚Â¡c thĂ¡Â»Â±c email hĂ¡Â»Â£p lĂ¡Â»â€¡.' } });
          return;
        }
        const result = await canonicalFoundation.verifyEmailToken({
          db,
          auth,
          token,
          ip,
          userAgent,
        });
        sendJson(res, 200, result);
        return;
      }

      default: {
        sendJson(res, 404, { success: false, error: { code: 'NOT_FOUND', message: `Endpoint '${action}' khÄ‚Â´ng tĂ¡Â»â€œn tĂ¡ÂºÂ¡i trÄ‚Âªn hĂ¡Â»â€¡ thĂ¡Â»â€˜ng xÄ‚Â¡c thĂ¡Â»Â±c.` } });
        return;
      }
    }
  } catch (err) {
    let status = err.status;
    let code = err.code || 'INTERNAL_ERROR';
    let message = err.message || 'ÄĂ£ xáº£y ra lá»—i mĂ¡y chá»§ ná»™i bá»™';

    if (String(message).includes('RESOURCE_EXHAUSTED') || code === 8 || code === 'RESOURCE_EXHAUSTED') {
      status = 503;
      code = 'RESOURCE_EXHAUSTED';
      message = 'Háº¡n má»©c káº¿t ná»‘i cÆ¡ sá»Ÿ dá»¯ liá»‡u táº¡m thá»i vÆ°á»£t quĂ¡ giá»›i háº¡n (Quota exceeded). Vui lĂ²ng thá»­ láº¡i sau Ă­t phĂºt.';
    } else if (!status) {
      status = (action === 'loginUser' ? 401 : 400);
    }

    sendJson(res, status, {
      success: false,
      error: {
        code,
        message,
      },
    });
  }
}

export default handleCanonicalAuth;
export { handleCanonicalAuth };

