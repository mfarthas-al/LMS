import { Module } from '@nestjs/common';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { ManualPaymentService } from './manual/manual-payment.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PayHereProvider } from './providers/payhere/payhere.provider';
import { SettingsService } from './settings.service';

@Module({
  imports: [EnrollmentsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, PayHereProvider, ManualPaymentService, SettingsService],
  exports: [PaymentsService, ManualPaymentService, SettingsService],
})
export class PaymentsModule {}
