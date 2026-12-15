import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { AttemptLimitGuard } from '../../shared/attemptLimit/attemptLimit.guard';
import { clientIp } from '../../shared/attemptLimit/clientIp';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { LoginDto } from '../auth/dto/authDto';
import { ADMIN_ROLE } from '../user/model/user.model';
import { AdminGuard, AdminRoles } from './admin.guard';
import { AdminService } from './admin.service';
import { AdminAdminsService } from './adminAdmins.service';
import { AdminAuditService } from './adminAudit.service';
import { AdminDashboardService } from './adminDashboard.service';
import { AdminPasswordResetsService } from './adminPasswordResets.service';
import { AdminTreesService } from './adminTrees.service';
import { AdminUsersService } from './adminUsers.service';
import {
  AddAdminDto,
  ChangeRoleDto,
  ListAccessRequestsDto,
  ListAuditDto,
  ListPasswordResetsDto,
  ListTreesDto,
  ListUsersDto,
  RejectAccessRequestDto,
} from './dto/adminDto';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminService: AdminService) {}

  //desc Sign in to the admin console (admins only)
  //route POST /admin/auth/login
  //access Public
  @UseGuards(AttemptLimitGuard)
  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto, @Request() req) {
    return this.adminService.login(body, clientIp(req));
  }

  //desc The signed-in admin
  //route GET /admin/auth/me
  //access Admin
  @UseGuards(UserAuthGuard, AdminGuard)
  @Get('me')
  me(@Request() req) {
    return this.adminService.me(req.headers.user_details);
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@Controller('admin/access-requests')
export class AdminAccessRequestsController {
  constructor(private readonly adminService: AdminService) {}

  //desc List sign-up requests by status, newest first, with a count per status
  //route GET /admin/access-requests?status=&search=&page=&limit=
  //access Admin
  @Get()
  list(@Query() query: ListAccessRequestsDto) {
    return this.adminService.listRequests(query);
  }

  //desc Approve: create the account and return a one-time temporary password
  //route POST /admin/access-requests/:id/approve
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/approve')
  @HttpCode(200)
  approve(@Param('id') id: string, @Request() req) {
    return this.adminService.approve(id, req.headers.user_details, clientIp(req));
  }

  //desc Reject a request (optional reason)
  //route POST /admin/access-requests/:id/reject
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/reject')
  @HttpCode(200)
  reject(@Param('id') id: string, @Body() body: RejectAccessRequestDto, @Request() req) {
    return this.adminService.reject(id, body, req.headers.user_details, clientIp(req));
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@Controller('admin/password-resets')
export class AdminPasswordResetsController {
  constructor(private readonly resets: AdminPasswordResetsService) {}

  //desc "Forgot password" requests by status, newest first, with a count per status
  //route GET /admin/password-resets?status=&search=&page=&limit=
  //access Admin
  @Get()
  list(@Query() query: ListPasswordResetsDto) {
    return this.resets.list(query);
  }

  //desc Set a temporary password for the person who asked (shown once)
  //route POST /admin/password-resets/:id/temp-password
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/temp-password')
  @HttpCode(200)
  setTempPassword(@Param('id') id: string, @Request() req) {
    return this.resets.setTempPassword(id, req.headers.user_details, clientIp(req));
  }

  //desc Dismiss without changing the password
  //route POST /admin/password-resets/:id/dismiss
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/dismiss')
  @HttpCode(200)
  dismiss(@Param('id') id: string, @Request() req) {
    return this.resets.dismiss(id, req.headers.user_details, clientIp(req));
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  //desc Platform figures: users, active users, trees, people, sign-ups per day, things needing attention
  //route GET /admin/dashboard
  //access Admin
  @Get()
  summary() {
    return this.dashboard.summary();
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  //desc Search users (filter: all | mustChangePassword | blocked)
  //route GET /admin/users?filter=&search=&page=&limit=
  //access Admin
  @Get()
  list(@Query() query: ListUsersDto) {
    return this.users.list(query);
  }

  //desc One user's account facts and their trees with roles (no tree contents)
  //route GET /admin/users/:id
  //access Admin
  @Get(':id')
  details(@Param('id') id: string) {
    return this.users.details(id);
  }

  //desc End every session of this user
  //route POST /admin/users/:id/sign-out
  //access Admin
  @Post(':id/sign-out')
  @HttpCode(200)
  signOut(@Param('id') id: string, @Request() req) {
    return this.users.signOutEverywhere(id, req.headers.user_details, clientIp(req));
  }

  //desc New temporary password (shown once; must be changed at the next sign-in)
  //route POST /admin/users/:id/temp-password
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/temp-password')
  @HttpCode(200)
  tempPassword(@Param('id') id: string, @Request() req) {
    return this.users.issueTempPassword(id, req.headers.user_details, clientIp(req));
  }

  //desc Block: signed out at once and cannot sign in
  //route POST /admin/users/:id/block
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/block')
  @HttpCode(200)
  block(@Param('id') id: string, @Request() req) {
    return this.users.block(id, req.headers.user_details, clientIp(req));
  }

  //desc Unblock
  //route POST /admin/users/:id/unblock
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/unblock')
  @HttpCode(200)
  unblock(@Param('id') id: string, @Request() req) {
    return this.users.unblock(id, req.headers.user_details, clientIp(req));
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@Controller('admin/trees')
export class AdminTreesController {
  constructor(private readonly trees: AdminTreesService) {}

  //desc Search trees by name or owner, with people and member counts
  //route GET /admin/trees?search=&page=&limit=
  //access Admin
  @Get()
  list(@Query() query: ListTreesDto) {
    return this.trees.list(query);
  }

  //desc A tree's members and roles (no people or details)
  //route GET /admin/trees/:id/members
  //access Admin
  @Get(':id/members')
  members(@Param('id') id: string) {
    return this.trees.members(id);
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
@Controller('admin/admins')
export class AdminAdminsController {
  constructor(private readonly admins: AdminAdminsService) {}

  //desc Everyone who can use the admin console
  //route GET /admin/admins
  //access Super admin
  @Get()
  list() {
    return this.admins.list();
  }

  //desc Add an admin: an existing account by email, or a new account with a temporary password
  //route POST /admin/admins
  //access Super admin
  @Post()
  add(@Body() body: AddAdminDto, @Request() req) {
    return this.admins.add(body, req.headers.user_details, clientIp(req));
  }

  //desc Change an admin's role (never your own; one super admin must remain)
  //route PUT /admin/admins/:id/role
  //access Super admin
  @Put(':id/role')
  changeRole(@Param('id') id: string, @Body() body: ChangeRoleDto, @Request() req) {
    return this.admins.changeRole(id, body.role, req.headers.user_details, clientIp(req));
  }

  //desc Remove admin rights (the account stays as a family account)
  //route DELETE /admin/admins/:id
  //access Super admin
  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    return this.admins.remove(id, req.headers.user_details, clientIp(req));
  }
}

@UseGuards(UserAuthGuard, AdminGuard)
@Controller('admin/audit')
export class AdminAuditController {
  constructor(private readonly audit: AdminAuditService) {}

  //desc Admin actions, newest first (filter by action, admin and India-time dates)
  //route GET /admin/audit?action=&actor=&from=&to=&page=&limit=
  //access Admin
  @Get()
  list(@Query() query: ListAuditDto) {
    return this.audit.list(query);
  }
}
