import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthController } from './health.controller';
import { ActivityLogModule } from './modules/activityLog/activityLog.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PeopleModule } from './modules/people/people.module';
import { TreeGraphModule } from './modules/treeGraph/treeGraph.module';
import { TreesModule } from './modules/trees/trees.module';
import { UserModule } from './modules/user/user.module';
import { SharedModule } from './shared/shared.module';

/**
 * Root module. Register every feature module in `imports`
 * (see docs/ARCHITECTURE.md and templates/backend-feature).
 */
@Module({
  imports: [ScheduleModule.forRoot(), SharedModule, ActivityLogModule, AuthModule, UserModule, TreesModule, TreeGraphModule, PeopleModule, DashboardModule, AdminModule],
  controllers: [HealthController],
})
export class AppModule {}
