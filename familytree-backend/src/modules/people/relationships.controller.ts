import { Body, Controller, Delete, Param, Post, Put, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { CreateFriendshipDto, CreateParentChildDto, CreatePartnershipDto, UpdateParentChildDto, UpdatePartnershipDto } from './dto/relationshipDto';
import { RelationshipsService } from './relationships.service';

@UseGuards(UserAuthGuard, TreeAccessGuard, new HasAccessGuard(PERMISSIONS.PEOPLE_EDIT))
@Controller('relationships')
export class RelationshipsController {
  constructor(private readonly relationshipsService: RelationshipsService) {}

  //desc Link a parent and a child
  //route POST /relationships/parent-child
  //access Private
  @Post('parent-child')
  addParentChild(@Body() body: CreateParentChildDto, @Request() req) {
    return this.relationshipsService.addParentChild(req.headers.tree, body, req);
  }

  //desc Change a parent link's type or order
  //route PUT /relationships/parent-child/:id
  //access Private
  @Put('parent-child/:id')
  updateParentChild(@Param('id') id: string, @Body() body: UpdateParentChildDto, @Request() req) {
    return this.relationshipsService.updateParentChild(req.headers.tree, id, body, req);
  }

  //desc Remove a parent link
  //route DELETE /relationships/parent-child/:id
  //access Private
  @Delete('parent-child/:id')
  removeParentChild(@Param('id') id: string, @Request() req) {
    return this.relationshipsService.removeParentChild(req.headers.tree, id, req);
  }

  //desc Link two people as friends (family friend → relative)
  //route POST /relationships/friends
  //access Private
  @Post('friends')
  addFriendship(@Body() body: CreateFriendshipDto, @Request() req) {
    return this.relationshipsService.addFriendship(req.headers.tree, body, req);
  }

  //desc Remove a friendship
  //route DELETE /relationships/friends/:id
  //access Private
  @Delete('friends/:id')
  removeFriendship(@Param('id') id: string, @Request() req) {
    return this.relationshipsService.removeFriendship(req.headers.tree, id, req);
  }

  //desc Link two partners
  //route POST /relationships/partnerships
  //access Private
  @Post('partnerships')
  addPartnership(@Body() body: CreatePartnershipDto, @Request() req) {
    return this.relationshipsService.addPartnership(req.headers.tree, body, req);
  }

  //desc Edit a partnership (status, dates, order)
  //route PUT /relationships/partnerships/:id
  //access Private
  @Put('partnerships/:id')
  updatePartnership(@Param('id') id: string, @Body() body: UpdatePartnershipDto, @Request() req) {
    return this.relationshipsService.updatePartnership(req.headers.tree, id, body, req);
  }

  //desc Remove a partnership
  //route DELETE /relationships/partnerships/:id
  //access Private
  @Delete('partnerships/:id')
  removePartnership(@Param('id') id: string, @Request() req) {
    return this.relationshipsService.removePartnership(req.headers.tree, id, req);
  }
}
