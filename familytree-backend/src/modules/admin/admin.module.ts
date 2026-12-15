import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import { AdminAccessRequestsController, AdminAuthController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';
import { AdminAuditService } from './adminAudit.service';

/** Backend for the separate admin app (familytree-admin). Every route needs an admin account. */
@Module({
  imports: [SharedModule, AuthModule],
  controllers: [AdminAuthController, AdminAccessRequestsController],
  providers: [AdminService, AdminAuditService, AdminGuard],
})
export class AdminModule {}
