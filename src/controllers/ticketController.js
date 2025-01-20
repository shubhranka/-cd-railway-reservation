import { bookTicket, cancelTicket, getBookedTickets, getAvailableTickets } from '../services/ticketService.js';

export async function bookTicket(req, res) {
  try {
    const ticket = await bookTicket(req.body);
    res.status(201).json(ticket);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

export async function cancelTicket(req, res) {
  try {
    await cancelTicket(req.params.ticketId);
    res.status(200).json({ message: 'Ticket cancelled successfully.' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

export async function getBookedTickets(req, res) {
  try {
    const tickets = await getBookedTickets();
    res.status(200).json(tickets);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

export async function getAvailableTickets(req, res) {
  try {
    const availability = await getAvailableTickets();
    res.status(200).json(availability);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}