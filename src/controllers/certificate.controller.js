const certService = require('../services/certificate.service');
const { parseBody, sendJSON } = require('../utils/http');

async function issueCertificate(req, res) {
  const body = await parseBody(req);
  const result = certService.issueCertificate(body);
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
