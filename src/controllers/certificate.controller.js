const certService = require('../services/certificate.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON } = require('../utils/http');
const { requireAuth } = require('../utils/security');

async function issueCertificate(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const body = await parseBody(req);
  const result = certService.issueCertificate(body, authPayload);
  return sendJSON(res, result.created ? 201 : 200, {
    certificate: result.certificate,
    verifyUrl: result.verifyUrl
  });
}

async function verifyCertificate(req, res, parsedUrl) {
  const code = parsedUrl.searchParams.get('code');
  const result = certService.verifyCertificate(code);
  return sendJSON(res, 200, result);
}

module.exports = {
  issueCertificate,
  verifyCertificate
};
