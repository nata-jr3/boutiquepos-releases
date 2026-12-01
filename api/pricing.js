import { handleManagePricing } from '../lib/serverSecurity.js';
import {
  createServerStore,
  getClientIp,
  handleCorsAndMethod,
  parseJsonBody,
  readServerConfig,
  sendApiResult
} from '../lib/vercelHelper.js';

export default async function handler(req, res) {
  if (!handleCorsAndMethod(req, res, ['GET', 'POST', 'PUT'])) return;
  try {
    const { store } = createServerStore();
    const { adminPasscode } = readServerConfig();
    const result = await handleManagePricing({
      store,
      method: req.method === 'PUT' ? 'POST' : req.method,
      body: parseJsonBody(req),
      authHeader: req.headers?.authorization || '',
      passcodeHeader: req.headers?.['x-admin-passcode'] || '',
      expectedPasscode: adminPasscode,
      ip: getClientIp(req)
    });
    return sendApiResult(res, result);
  } catch (err) {
    return res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: err.message });
  }
}
