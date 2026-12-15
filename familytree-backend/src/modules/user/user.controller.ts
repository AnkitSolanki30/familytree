import { Body, Controller, Delete, Get, Put, Request, UseGuards } from '@nestjs/common';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { AllowDuringPasswordChange } from '../../shared/guards/passwordChange.decorator';
import { DeleteMeDto, OnboardingDto, UpdateMeDto } from './dto/userDto';
import { UserService } from './user.service';

@UseGuards(UserAuthGuard)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  //desc My profile and the trees I belong to
  //route GET /users/me
  //access Private (also while a temporary password must be changed)
  @AllowDuringPasswordChange()
  @Get('me')
  getMe(@Request() req) {
    return this.userService.getMe(req.headers.user_id);
  }

  //desc Update my name, language, time zone or date format
  //route PUT /users/me
  //access Private
  @Put('me')
  updateMe(@Body() body: UpdateMeDto, @Request() req) {
    return this.userService.updateMe(req.headers.user_id, body);
  }

  //desc Save onboarding progress
  //route PUT /users/me/onboarding
  //access Private
  @Put('me/onboarding')
  saveOnboarding(@Body() body: OnboardingDto, @Request() req) {
    return this.userService.saveOnboarding(req.headers.user_id, body);
  }

  //desc Schedule my account for deletion in 30 days
  //route DELETE /users/me
  //access Private
  @Delete('me')
  deleteMe(@Body() _body: DeleteMeDto, @Request() req) {
    return this.userService.requestDeletion(req.headers.user_id);
  }
}
