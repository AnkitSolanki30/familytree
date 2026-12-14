import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { ChangeRoleDto, ConfirmNameDto, CreateTreeDto, HomePersonDto, TransferDto, UpdateTreeDto } from './dto/treeDto';
import { TreesService } from './trees.service';

@UseGuards(UserAuthGuard)
@Controller('trees')
export class TreesController {
  constructor(private readonly treesService: TreesService) {}

  //desc Create a family tree (creator becomes Owner)
  //route POST /trees
  //access Private
  @Post()
  create(@Body() body: CreateTreeDto, @Request() req) {
    return this.treesService.create(req.headers.user_id, body, req);
  }

  //desc My trees with my role; ?deleted=true lists my deleted trees that can still be restored
  //route GET /trees
  //access Private
  @Get()
  list(@Query('deleted') deleted: string, @Request() req) {
    return this.treesService.listMine(req.headers.user_id, deleted === 'true');
  }

  //desc Selected tree (X-Tree-Id) with my role, permissions and usage
  //route GET /trees/current
  //access Private
  @Get('current')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_VIEW))
  getCurrent(@Request() req) {
    return this.treesService.getCurrent(req.headers.tree, req);
  }

  //desc Rename the tree or change its description
  //route PUT /trees/current
  //access Private
  @Put('current')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_EDIT))
  update(@Body() body: UpdateTreeDto, @Request() req) {
    return this.treesService.updateCurrent(req.headers.tree, body, req);
  }

  //desc Set the tree's home person
  //route PUT /trees/current/home-person
  //access Private
  @Put('current/home-person')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_EDIT))
  setTreeHomePerson(@Body() body: HomePersonDto, @Request() req) {
    return this.treesService.setHomePerson(req.headers.tree, body.personId, 'tree', req);
  }

  //desc Set my own home person in this tree
  //route PUT /trees/current/my-home-person
  //access Private
  @Put('current/my-home-person')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_VIEW))
  setMyHomePerson(@Body() body: HomePersonDto, @Request() req) {
    return this.treesService.setHomePerson(req.headers.tree, body.personId, 'me', req);
  }

  //desc Delete the tree (restorable for 30 days)
  //route DELETE /trees/current
  //access Private
  @Delete('current')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_DELETE))
  remove(@Body() body: ConfirmNameDto, @Request() req) {
    return this.treesService.deleteCurrent(req.headers.tree, body.confirmName, req);
  }

  //desc Give ownership to an Editor
  //route POST /trees/current/transfer
  //access Private
  @Post('current/transfer')
  @HttpCode(200)
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_DELETE))
  transfer(@Body() body: TransferDto, @Request() req) {
    return this.treesService.transfer(req.headers.tree, body, req);
  }

  //desc Leave the tree (not for the Owner)
  //route POST /trees/current/leave
  //access Private
  @Post('current/leave')
  @HttpCode(200)
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.TREE_VIEW))
  leave(@Request() req) {
    return this.treesService.leave(req);
  }

  //desc Members of the tree
  //route GET /trees/current/members
  //access Private
  @Get('current/members')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.MEMBERS_VIEW))
  members(@Request() req) {
    return this.treesService.listMembers(req.headers.tree);
  }

  //desc Change a member's role (Owner only)
  //route PUT /trees/current/members/:id
  //access Private
  @Put('current/members/:id')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.MEMBERS_MANAGE))
  changeRole(@Param('id') id: string, @Body() body: ChangeRoleDto, @Request() req) {
    return this.treesService.changeRole(req.headers.tree, id, body.role, req);
  }

  //desc Remove a member (Owner only)
  //route DELETE /trees/current/members/:id
  //access Private
  @Delete('current/members/:id')
  @UseGuards(TreeAccessGuard, new HasAccessGuard(PERMISSIONS.MEMBERS_MANAGE))
  removeMember(@Param('id') id: string, @Request() req) {
    return this.treesService.removeMember(req.headers.tree, id, req);
  }

  //desc Restore one of my deleted trees within 30 days
  //route POST /trees/:id/restore
  //access Private
  @Post(':id/restore')
  @HttpCode(200)
  restore(@Param('id') id: string, @Request() req) {
    return this.treesService.restore(req.headers.user_id, id, req);
  }
}
