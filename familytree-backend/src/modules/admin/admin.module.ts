import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { AuthModule } from '../auth/auth.module';
import {
  AdminAccessRequestsController,
  AdminAdminsController,
  AdminAuditController,
  AdminAuthController,
  AdminDashboardController,
  AdminPasswordResetsController,
  AdminTreesController,
  AdminUsersController,
} from './admin.controller';
import { AdminAdminsService } from './adminAdmins.service';
import { AdminDashboardService } from './adminDashboard.service';
import { AdminPasswordResetsService } from './adminPasswordResets.service';
import { AdminTreesService } from './adminTrees.service';
import { AdminUsersService } from './adminUsers.service';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';
import { AdminAuditService } from './adminAudit.service';

/** Backend for the separate admin app (familytree-admin). Every route needs an admin account. */
@Module({
  imports: [SharedModule, AuthModule],
  controllers: [
    AdminAuthController,
    AdminAccessRequestsController,
    AdminPasswordResetsController,
    AdminDashboardController,
    AdminUsersController,
    AdminTreesController,
    AdminAdminsController,
    AdminAuditController,
  ],
  providers: [
    AdminService,
    AdminAuditService,
    AdminDashboardService,
    AdminUsersService,
    AdminPasswordResetsService,
    AdminTreesService,
    AdminAdminsService,
    AdminGuard,
  ],
})
export class AdminModule {}
