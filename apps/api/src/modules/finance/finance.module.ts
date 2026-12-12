import { Module } from '@nestjs/common';
import { AdminFinanceController } from './admin-finance.controller';
import { FinanceService } from './finance.service';
import { TeacherFinanceController } from './teacher-finance.controller';

@Module({
  controllers: [TeacherFinanceController, AdminFinanceController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
