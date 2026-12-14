import { Body, Controller, Delete, Param, Put, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { UpdateLifeEventDto } from './dto/lifeEventDto';
import { LifeEventsService } from './lifeEvents.service';

@UseGuards(UserAuthGuard, TreeAccessGuard, new HasAccessGuard(PERMISSIONS.PEOPLE_EDIT))
@Controller('life-events')
export class LifeEventsController {
  constructor(private readonly lifeEventsService: LifeEventsService) {}

  //desc Edit a life event
  //route PUT /life-events/:id
  //access Private
  @Put(':id')
  update(@Param('id') id: string, @Body() body: UpdateLifeEventDto, @Request() req) {
    return this.lifeEventsService.update(req.headers.tree, id, body, req);
  }

  //desc Delete a life event
  //route DELETE /life-events/:id
  //access Private
  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    return this.lifeEventsService.remove(req.headers.tree, id, req);
  }
}
