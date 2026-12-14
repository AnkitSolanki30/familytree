import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { ActivityLogService } from './activityLog.service';

@UseGuards(UserAuthGuard, TreeAccessGuard)
@Controller('activity')
export class ActivityLogController {
  constructor(private readonly activityLogService: ActivityLogService) {}

  //desc List activity in the selected tree (newest first)
  //route GET /activity?page&limit&entityType&entityId&actor&action
  //access Private
  @Get()
  @UseGuards(new HasAccessGuard(PERMISSIONS.ACTIVITY_VIEW))
  list(@Query() query, @Request() req) {
    return this.activityLogService.list(req.headers.tree, query);
  }
}
