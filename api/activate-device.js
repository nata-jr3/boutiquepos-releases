import { handleActivateDevice } from '../lib/serverSecurity.js';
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
    const { privateKeyJwk } = readServerConfig();
    const result = await handleActivateDevice({
      store,
      body: parseJsonBody(req),
      ip: getClientIp(req),
      privateKeyJwk
    });
    return sendApiResult(res, result);
  } catch (err) {
    return res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: err.message });
  }
}
