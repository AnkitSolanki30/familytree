import { Body, Controller, Delete, Get, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { Create__Feature__Dto } from './dto/create__Feature__Dto';
import { Update__Feature__Dto } from './dto/update__Feature__Dto';
import { __Feature__Service } from './__feature__.service';

@UseGuards(UserAuthGuard, TreeAccessGuard)
@Controller('__route__')
export class __Feature__Controller {
  constructor(private readonly service: __Feature__Service) {}

  //desc List __feature__ (paged)
  //route GET /__route__
  //access Private
  @Get()
  @UseGuards(new HasAccessGuard(PERMISSIONS.__PERM___VIEW))
  list(@Query() query, @Request() req) {
    return this.service.list(req.headers.tree, query);
  }

  //desc Get one __feature__
  //route GET /__route__/:id
  //access Private
  @Get(':id')
  @UseGuards(new HasAccessGuard(PERMISSIONS.__PERM___VIEW))
  getOne(@Param('id') id: string, @Request() req) {
    return this.service.getOne(req.headers.tree, id);
  }

  //desc Create __feature__
  //route POST /__route__
  //access Private
  @Post()
  @UseGuards(new HasAccessGuard(PERMISSIONS.__PERM___CREATE))
  create(@Body() body: Create__Feature__Dto, @Request() req) {
    body.tree = req.headers.tree;
    body.createdBy = req.headers.user_id;
    return this.service.create(body, req);
  }

  //desc Update __feature__
  //route PUT /__route__/:id
  //access Private
  @Put(':id')
  @UseGuards(new HasAccessGuard(PERMISSIONS.__PERM___EDIT))
  update(@Param('id') id: string, @Body() body: Update__Feature__Dto, @Request() req) {
    return this.service.update(req.headers.tree, id, body, req);
  }

  //desc Soft delete __feature__
  //route DELETE /__route__/:id
  //access Private
  @Delete(':id')
  @UseGuards(new HasAccessGuard(PERMISSIONS.__PERM___DELETE))
  remove(@Param('id') id: string, @Request() req) {
    return this.service.remove(req.headers.tree, id, req);
  }
}
