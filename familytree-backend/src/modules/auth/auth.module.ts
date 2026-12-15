import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleVerifier } from './google.verifier';

@Module({
  imports: [SharedModule],
  controllers: [AuthController],
  providers: [AuthService, GoogleVerifier],
  exports: [AuthService],
})
export class AuthModule {}
