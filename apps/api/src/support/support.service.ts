import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role, TicketStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../common/mailer';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit } from '../common/audit';
import { CreateTicketDto } from './support.dto';

const MAX_OPEN = 5;

@Injectable()
export class SupportService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
    private config: ConfigService,
  ) {}

  /** Where people can reach the platform admin besides tickets. Set on the server, never typed into the app. */
  contact() {
    const wa = (this.config.get<string>('SUPPORT_WHATSAPP') ?? '').replace(/\D/g, '');
    const phone = (this.config.get<string>('SUPPORT_PHONE') ?? '').replace(/[^\d+]/g, '');
    return { whatsapp: wa || null, phone: phone || null, email: this.config.get<string>('SUPPORT_EMAIL')?.trim() || null };
  }

  async create(actor: AuthUser, dto: CreateTicketDto) {
    const businessId = requireBusinessId(actor);
    const open = await this.prisma.supportTicket.count({ where: { businessId, status: { not: TicketStatus.CLOSED } } });
    if (open >= MAX_OPEN) throw new BadRequestException('You have several open requests already. Wait for a reply, or contact us on WhatsApp.');
    const ticket = await this.prisma.supportTicket.create({
      data: { businessId, createdById: actor.id, category: dto.category, subject: dto.subject, message: dto.message },
    });
    await audit(this.prisma, { businessId, userId: actor.id, action: 'support.ticket', entity: 'ticket', entityId: ticket.id });

    // Tell the platform admin by email. Failing to send never loses the ticket: it is in the admin list either way.
    const to = this.config.get<string>('SUPPORT_EMAIL')?.trim();
    if (to) {
      const [biz, user] = await Promise.all([
        this.prisma.business.findUnique({ where: { id: businessId }, select: { name: true, phone: true } }),
        this.prisma.user.findUnique({ where: { id: actor.id }, select: { name: true, email: true } }),
      ]);
      void this.mail.send(
        to,
        `[Kilo Pay] ${dto.category}: ${dto.subject}`,
        `From: ${user?.name ?? ''} <${user?.email ?? 'no email'}>\nShop: ${biz?.name ?? ''} (${biz?.phone ?? 'no phone'})\n\n${dto.message}\n\n---\nTo answer so the shop sees it in the app, reply in the Support inbox${process.env.PUBLIC_WEB_URL ? ` (${process.env.PUBLIC_WEB_URL.replace(/\/+$/, '')}/admin/support)` : ''}. Replying to this email does not update the request.`,
      );
    }
    return ticket;
  }

  mine(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    return this.prisma.supportTicket.findMany({ where: { businessId }, orderBy: { createdAt: 'desc' }, take: 30 });
  }

  /** Super admin: everything, open ones first. */
  async all(status?: TicketStatus) {
    const rows = await this.prisma.supportTicket.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { business: { select: { name: true, phone: true } }, createdBy: { select: { name: true, email: true } } },
    });
    return rows.map((t) => ({
      id: t.id,
      category: t.category,
      subject: t.subject,
      message: t.message,
      status: t.status,
      reply: t.reply,
      repliedAt: t.repliedAt,
      createdAt: t.createdAt,
      businessName: t.business.name,
      businessPhone: t.business.phone,
      ownerName: t.createdBy.name,
      ownerEmail: t.createdBy.email,
    }));
  }

  async reply(id: string, adminId: string, reply: string, close: boolean) {
    const t = await this.prisma.supportTicket.findUnique({ where: { id }, include: { createdBy: { select: { email: true, role: true } } } });
    if (!t) throw new NotFoundException('Ticket not found');
    const out = await this.prisma.supportTicket.update({
      where: { id },
      data: { reply, repliedAt: new Date(), status: close ? TicketStatus.CLOSED : TicketStatus.ANSWERED },
    });
    await audit(this.prisma, { businessId: t.businessId, userId: adminId, action: 'support.reply', entity: 'ticket', entityId: id });
    if (t.createdBy.email && t.createdBy.role === Role.OWNER) {
      void this.mail.send(t.createdBy.email, `Reply to: ${t.subject}`, `${reply}\n\nYou can also see this in the app under More, then Help.`);
    }
    return out;
  }
}
