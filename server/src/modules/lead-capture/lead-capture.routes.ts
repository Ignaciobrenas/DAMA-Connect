import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware';
import {
  submitContactForm,
  submitLeadMagnet,
  checkProgressiveProfile,
  initiateChatSession,
  bookAppointment,
  getTrackingPixelScript,
  recordTrackingEvent,
  handleAbandonedCart,
  handleEcommerceOrder,
  updateMarketingConsent,
  getConsentStatus,
  submitSupportTicket,
  getClientTickets,
  exportCustomerData,
  submitArcoRequest,
  getArcoRequests,
} from './lead-capture.controller';

const router = Router();

// 1. Puntos de Captura
router.post('/contact', submitContactForm);
router.post('/lead-magnet', submitLeadMagnet);
router.get('/profile-check', checkProgressiveProfile);
router.post('/chat-session', initiateChatSession);
router.post('/appointments', bookAppointment);

// 2. Conectores Técnicos & Píxel
router.get('/pixel.js', getTrackingPixelScript);
router.post('/track', recordTrackingEvent);

// 3. E-commerce & Carrito Abandonado
router.post('/ecommerce/cart-abandoned', handleAbandonedCart);
router.post('/ecommerce/order', handleEcommerceOrder);

// 4. Privacidad RGPD & Consentimientos
router.get('/consent-status', getConsentStatus);
router.post('/consent', updateMarketingConsent);
router.get('/privacy-export', authMiddleware, exportCustomerData);
router.get('/arco-requests', authMiddleware, getArcoRequests);
router.post('/arco-request', submitArcoRequest);

// 5. Helpdesk Ticketing
router.post('/tickets', submitSupportTicket);
router.get('/tickets', authMiddleware, getClientTickets);

export default router;
