import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { TreeGraphService } from './treeGraph.service';

@UseGuards(UserAuthGuard, TreeAccessGuard, new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
@Controller('tree-view')
export class TreeGraphController {
  constructor(private readonly treeGraphService: TreeGraphService) {}

  //desc The people and links to draw for a view (family | pedigree | descendants)
  //route GET /tree-view?mode=&focus=&generations=
  //access Private
  @Get()
  view(@Query() query: Record<string, any>, @Request() req) {
    return this.treeGraphService.treeView(req.headers.tree, query, req);
  }
}
