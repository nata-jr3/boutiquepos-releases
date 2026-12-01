import { handleSubmitPayment } from '../lib/serverSecurity.js';
import {
  createServerStore,
  getClientIp,
  handleCorsAndMethod,
  parseJsonBody,
  sendApiResult
} from '../lib/vercelHelper.js';

export default async function handler(req, res) {
  if (!handleCorsAndMethod(req, res, ['POST'])) return;
  try {
    const { store } = createServerStore();
    const result = await handleSubmitPayment({
      store,
      body: parseJsonBody(req),
      ip: getClientIp(req)
    });
    return sendApiResult(res, result);
  } catch (err) {
    return res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: err.message });
  }
}
