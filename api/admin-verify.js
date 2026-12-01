import { verifySuperAdminRequest } from '../lib/serverSecurity.js';
import {
  createServerStore,
  getClientIp,
  handleCorsAndMethod,
  readServerConfig,
  sendApiResult
} from '../lib/vercelHelper.js';

export default async function handler(req, res) {
  if (!handleCorsAndMethod(req, res, ['POST', 'GET'])) return;
  try {
    const { store } = createServerStore();
    const { adminPasscode } = readServerConfig();
    const result = await verifySuperAdminRequest({
      store,
      authHeader: req.headers?.authorization || '',
      passcodeHeader: req.headers?.['x-admin-passcode'] || '',
      expectedPasscode: adminPasscode,
      ip: getClientIp(req)
    });
    if (!result.ok) {
      return sendApiResult(res, result);
    }
    return sendApiResult(res, {
      ok: true,
      status: 200,
      data: {
        authenticated: true,
        user: {
          id: result.user.id,
          email: result.user.email,
          is_super_admin: true
        }
      }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: err.message });
  }
}
