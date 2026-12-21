import { handleBootstrapSuperAdmin } from '../lib/serverSecurity.js';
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
    const { adminPasscode } = readServerConfig();
    const result = await handleBootstrapSuperAdmin({
      store,
      body: parseJsonBody(req),
      passcodeHeader: req.headers?.['x-admin-passcode'] || '',
      expectedPasscode: adminPasscode,
      recoveryHeader: req.headers?.['x-admin-recovery'] || '',
      expectedRecoveryToken: process.env.ADMIN_RECOVERY_TOKEN || '',
      ip: getClientIp(req)
    });
    return sendApiResult(res, result);
  } catch (err) {
    return res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: err.message });
  }
}
