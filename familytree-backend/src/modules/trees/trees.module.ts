import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { TreesController } from './trees.controller';
import { TreesService } from './trees.service';
import { TreesCleanupService } from './treesCleanup.service';

@Module({
  imports: [SharedModule],
  controllers: [TreesController],
  providers: [TreesService, TreesCleanupService],
  exports: [TreesService, TreesCleanupService],
})
export class TreesModule {}
