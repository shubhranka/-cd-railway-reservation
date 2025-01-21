import { Router } from 'express';
const router = Router();
import { body, param } from 'express-validator';

import { bookTicket, cancelTicket, getBookedTickets, getAvailableTickets } from '../controllers/ticketController.js';
import validate from '../middleware/validate.js';

// Booking Route with Input Validation
router.post('/tickets/book',
  [
    body('name')
      .trim()
      .notEmpty().withMessage('Name is required.')
      .isLength({ max: 255 }).withMessage('Name must be less than 255 characters.'),
    body('age')
      .notEmpty().withMessage('Age is required.')
      .isInt({ min: 0, max: 120 }).withMessage('Age must be a valid integer between 0 and 120.'),
    body('gender')
      .notEmpty().withMessage('Gender is required.')
      .isIn(['Male', 'Female', 'Other']).withMessage('Gender must be Male, Female, or Other.'),
    body('hasChild')
      .optional()
      .isBoolean().withMessage('hasChild must be a boolean value.')
      .custom((value, { req }) => {
        if (value && (!req.body.childDetails || !Array.isArray(req.body.childDetails) || req.body.childDetails.length === 0)) {
          throw new Error('childDetails must be provided when hasChild is true.');
        }
        return true;
      }),
    body('childDetails')
      .optional()
      .isArray().withMessage('childDetails must be an array.'),
    // Validate each child in childDetails
    body('childDetails.*.name')
      .if(body('childDetails').exists())
      .notEmpty().withMessage('Child name is required.')
      .isLength({ max: 255 }).withMessage('Child name must be less than 255 characters.'),
    body('childDetails.*.age')
      .if(body('childDetails').exists())
      .notEmpty().withMessage('Child age is required.')
      .isInt({ min: 0, max: 4 }).withMessage('Child age must be under 5.'),
    body('childDetails.*.gender')
      .if(body('childDetails').exists())
      .notEmpty().withMessage('Child gender is required.')
      .isIn(['Male', 'Female', 'Other']).withMessage('Child gender must be Male, Female, or Other.'),
  ],
  validate,
  bookTicket
);

// Cancellation Route with Input Validation
router.post('/tickets/cancel/:ticketId',
  [
    param('ticketId')
      .notEmpty().withMessage('Ticket ID is required.')
      .isUUID().withMessage('Ticket ID must be a valid UUID.'),
  ],
  validate,
  cancelTicket
);

// Other routes remain the same
router.get('/tickets/booked', getBookedTickets);
router.get('/tickets/available', getAvailableTickets);

export default router;