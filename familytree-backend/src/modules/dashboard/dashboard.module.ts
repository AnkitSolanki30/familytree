import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { TreeGraphModule } from '../treeGraph/treeGraph.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [SharedModule, TreeGraphModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
