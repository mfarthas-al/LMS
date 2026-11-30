import { Injectable } from '@nestjs/common';
import type { BankDetails, BankDetailsInput } from '@lms/shared';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';

const BANK_KEY = 'bank_details';

/** Bank account students pay into. Edited by admins; shown on the slip upload page. */
@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async bankDetails(): Promise<BankDetails | null> {
    const row = await this.prisma.setting.findUnique({ where: { key: BANK_KEY } });
    return (row?.value as unknown as BankDetails) ?? null;
  }

  async setBankDetails(actorId: string, input: BankDetailsInput, ip?: string): Promise<BankDetails> {
    const value: BankDetails = { ...input, instructions: input.instructions ?? null };
    await this.prisma.setting.upsert({
      where: { key: BANK_KEY },
      create: { key: BANK_KEY, value: { ...value }, updatedById: actorId },
      update: { value: { ...value }, updatedById: actorId },
    });
    await this.audit.log({ action: 'settings.bank_details_updated', actorId, ip });
    return value;
  }
}
