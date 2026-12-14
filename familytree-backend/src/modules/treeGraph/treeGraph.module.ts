import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { TreeGraphController } from './treeGraph.controller';
import { TreeGraphService } from './treeGraph.service';

@Module({
  imports: [SharedModule],
  controllers: [TreeGraphController],
  providers: [TreeGraphService],
  exports: [TreeGraphService],
})
export class TreeGraphModule {}
