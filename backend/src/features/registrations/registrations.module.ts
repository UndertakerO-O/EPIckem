import { Module } from '@nestjs/common';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';
import { NeonAuthGuard } from '../../core/auth/neon-auth.guard';

@Module({
  controllers: [RegistrationsController],
  providers: [RegistrationsService, NeonAuthGuard],
  exports: [RegistrationsService],
})
export class RegistrationsModule {}
