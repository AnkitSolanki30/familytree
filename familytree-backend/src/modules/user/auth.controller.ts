import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import {
  EmailOnlyDto,
  GoogleDto,
  LoginDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  TokenDto,
  VerifyOtpDto,
} from './dto/authDto';
import { UserService } from './user.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly userService: UserService) {}

  //desc Send a 6-digit sign-in code to a mobile number
  //route POST /auth/otp/request
  //access Public
  @Post('otp/request')
  @HttpCode(200)
  requestOtp(@Body() body: RequestOtpDto) {
    return this.userService.requestOtp(body);
  }

  //desc Verify the code; signs in or signs up (name needed for new users)
  //route POST /auth/otp/verify
  //access Public
  @Post('otp/verify')
  @HttpCode(200)
  verifyOtp(@Body() body: VerifyOtpDto) {
    return this.userService.verifyOtp(body);
  }

  //desc Create an account with email and password (sends a verification email)
  //route POST /auth/register
  //access Public
  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.userService.register(body);
  }

  //desc Verify email from the emailed link, then sign in
  //route GET /auth/verify-email?token=
  //access Public
  @Get('verify-email')
  verifyEmail(@Query() query: TokenDto) {
    return this.userService.verifyEmail(query.token);
  }

  //desc Send a new verification email (always answers the same)
  //route POST /auth/resend-verification
  //access Public
  @Post('resend-verification')
  @HttpCode(200)
  resendVerification(@Body() body: EmailOnlyDto) {
    return this.userService.resendVerification(body.email);
  }

  //desc Sign in with email and password
  //route POST /auth/login
  //access Public
  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto) {
    return this.userService.login(body);
  }

  //desc Email a password reset link (always answers the same)
  //route POST /auth/forgot-password
  //access Public
  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(@Body() body: EmailOnlyDto) {
    return this.userService.forgotPassword(body.email);
  }

  //desc Set a new password from the emailed link
  //route POST /auth/reset-password
  //access Public
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.userService.resetPassword(body.token, body.password);
  }

  //desc Sign in or sign up with a Google ID token
  //route POST /auth/google
  //access Public
  @Post('google')
  @HttpCode(200)
  google(@Body() body: GoogleDto) {
    return this.userService.google(body);
  }
}
