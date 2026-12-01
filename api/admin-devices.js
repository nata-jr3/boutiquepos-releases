import { handleAdminDeviceOverride } from '../lib/serverSecurity.js';
import {
  createServerStore,
  getClientIp,
  handleCorsAndMethod,
  parseJsonBody,
  readServerConfig,
  sendApiResult
} from '../lib/vercelHelper.js';

export default async function handler(req, res) {
  if (!handleCorsAndMethod(req, res, ['POST'])) return;
  try {
    const { store } = createServerStore();
    const { privateKeyJwk, adminPasscode } = readServerConfig();
    const result = await handleAdminDeviceOverride({
      store,
      body: parseJsonBody(req),
      authHeader: req.headers?.authorization || '',
      passcodeHeader: req.headers?.['x-admin-passcode'] || '',
      expectedPasscode: adminPasscode,
      ip: getClientIp(req),
      privateKeyJwk
    });
    return sendApiResult(res, result);
  } catch (err) {
    return res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: err.message });
  }
}
