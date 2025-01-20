const express = require('express');
const router = express.Router();
const { body, param } = require('express-validator');

const ticketController = require('../controllers/ticketController');
const validate = require('../middleware/validate');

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
      .isBoolean().withMessage('hasChild must be a boolean value.'),
    body('childDetails')
      .optional()
      .isArray().withMessage('childDetails must be an array.'),
    // Validate child details if provided
    body('childDetails.*.name')
      .if(body('childDetails').exists())
      .notEmpty().withMessage('Child name is required.')
      .isLength({ max: 255 }).withMessage('Child name must be less than 255 characters.'),
    body('childDetails.*.age')
      .if(body('childDetails').exists())
      .notEmpty().withMessage('Child age is required.')
      .isInt({ min: 0, max: 5 }).withMessage('Child age must be between 0 and 5.'),
    body('childDetails.*.gender')
      .if(body('childDetails').exists())
      .notEmpty().withMessage('Child gender is required.')
      .isIn(['Male', 'Female', 'Other']).withMessage('Child gender must be Male, Female, or Other.'),
  ],
  validate,
  ticketController.bookTicket
);

// Cancellation Route with Input Validation
router.post('/tickets/cancel/:ticketId',
  [
    param('ticketId')
      .notEmpty().withMessage('Ticket ID is required.')
      .isUUID().withMessage('Ticket ID must be a valid UUID.'),
  ],
  validate,
  ticketController.cancelTicket
);

// Other routes remain the same
router.get('/tickets/booked', ticketController.getBookedTickets);
router.get('/tickets/available', ticketController.getAvailableTickets);

module.exports = router;