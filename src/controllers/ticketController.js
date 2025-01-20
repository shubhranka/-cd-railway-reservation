import sleep from 'sleep-promise';
import { getMutex, setMutex } from '../config/semaphore.js';
import * as TicketService from '../services/ticketService.js';

export async function bookTicket(req, res) {
  try {
    let mutex = getMutex();
    while (mutex){
      await sleep(100)
      mutex = getMutex();
    }
    setMutex(true);
    const ticket = await TicketService.bookTicket(req.body);
    setMutex(false);
    res.status(201).json(ticket);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

export async function cancelTicket(req, res) {
  try {
    await TicketService.cancelTicket(req.params.ticketId);
    res.status(200).json({ message: 'Ticket cancelled successfully.' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

export async function getBookedTickets(req, res) {
  try {
    const tickets = await TicketService.getBookedTickets();
    res.status(200).json(tickets);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

export async function getAvailableTickets(req, res) {
  try {
    const availability = await TicketService.getAvailableTickets();
    res.status(200).json(availability);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}