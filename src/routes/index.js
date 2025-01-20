import { Router } from 'express';
const router = Router();

import { bookTicket, cancelTicket, getBookedTickets, getAvailableTickets } from '../controllers/ticketController.js';

router.post('/tickets/book', bookTicket);
router.post('/tickets/cancel/:ticketId', cancelTicket);
router.get('/tickets/booked', getBookedTickets);
router.get('/tickets/available', getAvailableTickets);

export default router;