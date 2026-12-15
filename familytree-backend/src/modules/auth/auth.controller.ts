import { Body, Controller, Get, HttpCode, Post, Query, Request, UseGuards } from '@nestjs/common';
import { AttemptLimitGuard } from '../../shared/attemptLimit/attemptLimit.guard';
import { UserAuthGuard } from '../../shared/guards/auth.guard';
import { AllowDuringPasswordChange } from '../../shared/guards/passwordChange.decorator';
import { AuthService } from './auth.service';
import {
  AccessRequestDto,
  ChangePasswordDto,
  EmailOnlyDto,
  GoogleDto,
  LoginDto,
  RequestOtpDto,
  ResetPasswordDto,
  TokenDto,
  VerifyOtpDto,
} from './dto/authDto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  //desc Send a 6-digit sign-in code to a mobile number
  //route POST /auth/otp/request
  //access Public
  @Post('otp/request')
  @HttpCode(200)
  requestOtp(@Body() body: RequestOtpDto) {
    return this.authService.requestOtp(body);
  }

  //desc Verify the code and sign in (existing accounts only)
  //route POST /auth/otp/verify
  //access Public
  @Post('otp/verify')
  @HttpCode(200)
  verifyOtp(@Body() body: VerifyOtpDto) {
    return this.authService.verifyOtp(body);
  }

  //desc Ask for an account (name, email, mobile). An admin approves it and shares a temporary password.
  //route POST /auth/access-request
  //access Public
  @UseGuards(AttemptLimitGuard)
  @Post('access-request')
  requestAccess(@Body() body: AccessRequestDto) {
    return this.authService.requestAccess(body);
  }

  //desc Verify email from the emailed link, then sign in
  //route GET /auth/verify-email?token=
  //access Public
  @Get('verify-email')
  verifyEmail(@Query() query: TokenDto) {
    return this.authService.verifyEmail(query.token);
  }

  //desc Send a new verification email (always answers the same)
  //route POST /auth/resend-verification
  //access Public
  @Post('resend-verification')
  @HttpCode(200)
  resendVerification(@Body() body: EmailOnlyDto) {
    return this.authService.resendVerification(body.email);
  }

  //desc Sign in with email and password
  //route POST /auth/login
  //access Public
  @UseGuards(AttemptLimitGuard)
  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  //desc Forgot password: ask a super admin for a temporary password (always answers the same)
  //route POST /auth/password-help
  //access Public
  @UseGuards(AttemptLimitGuard)
  @Post('password-help')
  @HttpCode(200)
  passwordHelp(@Body() body: EmailOnlyDto) {
    return this.authService.requestPasswordHelp(body.email);
  }

  //desc Email a password reset link (always answers the same). Not used by the app for now; kept for later.
  //route POST /auth/forgot-password
  //access Public
  @UseGuards(AttemptLimitGuard)
  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(@Body() body: EmailOnlyDto) {
    return this.authService.forgotPassword(body.email);
  }

  //desc Set a new password from the emailed link
  //route POST /auth/reset-password
  //access Public
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body.token, body.password);
  }

  //desc Sign in or sign up with a Google ID token
  //route POST /auth/google
  //access Public
  @UseGuards(AttemptLimitGuard)
  @Post('google')
  @HttpCode(200)
  google(@Body() body: GoogleDto) {
    return this.authService.google(body);
  }

  //desc Change my password (required first after signing in with a temporary password)
  //route POST /auth/change-password
  //access Private
  @UseGuards(UserAuthGuard)
  @AllowDuringPasswordChange()
  @Post('change-password')
  @HttpCode(200)
  changePassword(@Body() body: ChangePasswordDto, @Request() req) {
    return this.authService.changePassword(req.headers.user_id, body);
  }
}
