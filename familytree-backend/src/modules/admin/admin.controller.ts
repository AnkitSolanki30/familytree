import { Body, Controller, Get, HttpCode, Param, Post, Query, Request, UseGuards } from '@nestjs/common';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { LoginDto } from '../auth/dto/authDto';
import { ADMIN_ROLE } from '../user/model/user.model';
import { AdminGuard, AdminRoles } from './admin.guard';
import { AdminService } from './admin.service';
import { ListAccessRequestsDto, RejectAccessRequestDto } from './dto/adminDto';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminService: AdminService) {}

  //desc Sign in to the admin console (admins only)
  //route POST /admin/auth/login
  //access Public
  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto, @Request() req) {
    return this.adminService.login(body, req.ip);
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
    return this.adminService.approve(id, req.headers.user_details, req.ip);
  }

  //desc Reject a request (optional reason)
  //route POST /admin/access-requests/:id/reject
  //access Super admin
  @AdminRoles(ADMIN_ROLE.SUPER_ADMIN)
  @Post(':id/reject')
  @HttpCode(200)
  reject(@Param('id') id: string, @Body() body: RejectAccessRequestDto, @Request() req) {
    return this.adminService.reject(id, body, req.headers.user_details, req.ip);
  }
}
