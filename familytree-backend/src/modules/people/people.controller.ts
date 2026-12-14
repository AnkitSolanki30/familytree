import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { PERMISSIONS } from '../../fixtures/permissions';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { HasAccessGuard } from '../../shared/guards/hasAccess.guard';
import { TreeAccessGuard } from '../../shared/guards/treeAccess.guard';
import { CreateLifeEventDto } from './dto/lifeEventDto';
import { CreatePersonDto, ReorderChildrenDto, UpdatePersonDto } from './dto/personDto';
import { LifeEventsService } from './lifeEvents.service';
import { PeopleService } from './people.service';

@UseGuards(UserAuthGuard, TreeAccessGuard)
@Controller('people')
export class PeopleController {
  constructor(
    private readonly peopleService: PeopleService,
    private readonly lifeEventsService: LifeEventsService,
  ) {}

  //desc Add a person, optionally as a relative of someone (creates the links) or as me
  //route POST /people
  //access Private
  @Post()
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_CREATE))
  create(@Body() body: CreatePersonDto, @Request() req) {
    return this.peopleService.create(req.headers.tree, body, req);
  }

  //desc People list with filters, paging and summary
  //route GET /people
  //access Private
  @Get()
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
  list(@Query() query: Record<string, any>, @Request() req) {
    return this.peopleService.list(req.headers.tree, query, req);
  }

  //desc Quick search (top 8) for the top bar
  //route GET /people/search?q=
  //access Private
  @Get('search')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
  search(@Query('q') q: string, @Request() req) {
    return this.peopleService.search(req.headers.tree, q, req);
  }

  //desc People for pickers (other parent, link to someone)
  //route GET /people/options?q=&exclude=
  //access Private
  @Get('options')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
  options(@Query() query: Record<string, any>, @Request() req) {
    return this.peopleService.options(req.headers.tree, query);
  }

  //desc Values already used for gotra, kuldevi, native place… (typeahead)
  //route GET /people/suggestions
  //access Private
  @Get('suggestions')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
  suggestions(@Request() req) {
    return this.peopleService.suggestions(req.headers.tree);
  }

  //desc People deleted in the last 30 days
  //route GET /people/bin
  //access Private
  @Get('bin')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_DELETE))
  bin(@Request() req) {
    return this.peopleService.bin(req.headers.tree);
  }

  //desc Person profile: details, family, timeline, counts
  //route GET /people/:id
  //access Private
  @Get(':id')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
  profile(@Param('id') id: string, @Request() req) {
    return this.peopleService.profile(req.headers.tree, id, req);
  }

  //desc How `to` is related to this person
  //route GET /people/:id/relation?to=
  //access Private
  @Get(':id/relation')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_VIEW))
  relation(@Param('id') id: string, @Query('to') to: string, @Request() req) {
    return this.peopleService.relation(req.headers.tree, id, to);
  }

  //desc Edit a person
  //route PUT /people/:id
  //access Private
  @Put(':id')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_EDIT))
  update(@Param('id') id: string, @Body() body: UpdatePersonDto, @Request() req) {
    return this.peopleService.update(req.headers.tree, id, body, req);
  }

  //desc Save the order of a person's children (dated children always stay in birth order)
  //route PUT /people/:id/children-order
  //access Private
  @Put(':id/children-order')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_EDIT))
  reorderChildren(@Param('id') id: string, @Body() body: ReorderChildrenDto, @Request() req) {
    return this.peopleService.reorderChildren(req.headers.tree, id, body.childIds, req);
  }

  //desc Move a person and their links to the bin
  //route DELETE /people/:id
  //access Private
  @Delete(':id')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_DELETE))
  remove(@Param('id') id: string, @Request() req) {
    return this.peopleService.remove(req.headers.tree, id, req);
  }

  //desc Restore a person from the bin (links come back when the other person exists)
  //route POST /people/:id/restore
  //access Private
  @Post(':id/restore')
  @HttpCode(200)
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_DELETE))
  restore(@Param('id') id: string, @Request() req) {
    return this.peopleService.restore(req.headers.tree, id, req);
  }

  //desc Add a life event to a person
  //route POST /people/:id/events
  //access Private
  @Post(':id/events')
  @UseGuards(new HasAccessGuard(PERMISSIONS.PEOPLE_EDIT))
  addEvent(@Param('id') id: string, @Body() body: CreateLifeEventDto, @Request() req) {
    return this.lifeEventsService.create(req.headers.tree, id, body, req);
  }
}
