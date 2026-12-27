const certController = require('../controllers/certificate.controller');

async function handleCertificateRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/certificates/issue' && req.method === 'POST') {
    await certController.issueCertificate(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/certificates/verify' && req.method === 'GET') {
    await certController.verifyCertificate(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleCertificateRoutes;
