import { OpacusClient } from '../opacus-client';

export interface MaintenanceTicket {
  ticketId: string;
  roomId: string;
  hotelId: string;
  issue: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'assigned' | 'in_progress' | 'resolved';
  createdAt: string;
  assignedTo?: string;
  resolvedAt?: string;
}

export interface MaintenanceIssue {
  type: 'plumbing' | 'electrical' | 'hvac' | 'furniture' | 'other';
  description: string;
}

export class MaintenanceAgent {
  private opacus: OpacusClient;
  private tickets: Map<string, MaintenanceTicket> = new Map();

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async createTicket(roomId: string, hotelId: string, issue: MaintenanceIssue): Promise<MaintenanceTicket> {
    const priority = this.assessPriority(issue.type);
    const ticketId = 'MNT-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6);

    const ticket: MaintenanceTicket = {
      ticketId,
      roomId,
      hotelId,
      issue: issue.description,
      priority,
      status: 'open',
      createdAt: new Date().toISOString()
    };

    this.tickets.set(ticketId, ticket);

    await this.opacus.logEvent('maintenance.ticket_created', {
      ticketId,
      roomId,
      hotelId,
      issueType: issue.type,
      priority
    });

    return ticket;
  }

  async assignTicket(ticketId: string, staffMemberId: string): Promise<MaintenanceTicket | null> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) return null;

    ticket.status = 'assigned';
    ticket.assignedTo = staffMemberId;
    this.tickets.set(ticketId, ticket);

    await this.opacus.logEvent('maintenance.ticket_assigned', {
      ticketId,
      assignedTo: staffMemberId
    });

    return ticket;
  }

  async resolveTicket(ticketId: string): Promise<MaintenanceTicket | null> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) return null;

    ticket.status = 'resolved';
    ticket.resolvedAt = new Date().toISOString();
    this.tickets.set(ticketId, ticket);

    await this.opacus.logEvent('maintenance.ticket_resolved', {
      ticketId,
      resolvedAt: ticket.resolvedAt
    });

    return ticket;
  }

  private assessPriority(issueType: string): 'low' | 'medium' | 'high' | 'urgent' {
    switch (issueType) {
      case 'plumbing':
      case 'electrical':
        return 'urgent';
      case 'hvac':
        return 'high';
      case 'furniture':
        return 'medium';
      default:
        return 'low';
    }
  }

  async getOpenTickets(hotelId: string): Promise<MaintenanceTicket[]> {
    return Array.from(this.tickets.values()).filter(
      t => t.hotelId === hotelId && (t.status === 'open' || t.status === 'assigned')
    );
  }

  async getTicketStatus(ticketId: string): Promise<MaintenanceTicket | null> {
    return this.tickets.get(ticketId) || null;
  }
}
