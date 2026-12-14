import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { TreeGraphModule } from '../treeGraph/treeGraph.module';
import { LifeEventsController } from './lifeEvents.controller';
import { LifeEventsService } from './lifeEvents.service';
import { PeopleController } from './people.controller';
import { PeopleService } from './people.service';
import { RelationshipsController } from './relationships.controller';
import { RelationshipsService } from './relationships.service';

@Module({
  imports: [SharedModule, TreeGraphModule],
  controllers: [PeopleController, RelationshipsController, LifeEventsController],
  providers: [PeopleService, RelationshipsService, LifeEventsService],
  exports: [PeopleService],
})
export class PeopleModule {}
