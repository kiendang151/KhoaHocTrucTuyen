const eventRepo = require('../repositories/event.repository');
const { sanitizeText } = require('../utils/security');
const { AppError } = require('../utils/http');

const ALLOWED_EVENTS = [
  'page_view',
  'product_view',
  'add_to_cart',
  'begin_checkout',
  'purchase',
  'mock_exam_start',
  'mock_exam_submit',
  'video_play'
];

function trackEvent(payload, context = {}) {
  const eventName = sanitizeText(payload.eventName || payload.event);
  if (!eventName || !ALLOWED_EVENTS.includes(eventName)) {
    throw new AppError(
      400,
      `eventName không hợp lệ. Chỉ chấp nhận: ${ALLOWED_EVENTS.join(', ')}.`
    );
  }

  return eventRepo.addEvent({
    eventName,
    userId: context.userId || sanitizeText(payload.userId) || null,
    courseId: sanitizeText(payload.courseId) || null,
    orderId: sanitizeText(payload.orderId) || null,
    amount: payload.amount !== undefined && payload.amount !== null ? Number(payload.amount) : null,
    utmSource: sanitizeText(payload.utmSource || payload.utm_source) || 'direct',
    utmCampaign: sanitizeText(payload.utmCampaign || payload.utm_campaign) || null,
    refCode: sanitizeText(payload.refCode) || null,
    deviceType: sanitizeText(payload.deviceType || payload.device_type) || context.deviceType || 'desktop',
    path: sanitizeText(payload.path) || '/'
  });
}

function listEvents(filters) {
  return eventRepo.findEvents(filters);
}

module.exports = {
  ALLOWED_EVENTS,
  trackEvent,
  listEvents
};
