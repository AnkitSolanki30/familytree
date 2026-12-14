import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { DashboardService } from './dashboard.service';

@UseGuards(UserAuthGuard, TreeAccessGuard, new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  //desc Home dashboard: stats, suggestions, recent activity, upcoming dates
  //route GET /dashboard
  //access Private
  @Get()
  summary(@Request() req) {
    return this.dashboardService.summary(req.headers.tree, req);
  }
}
