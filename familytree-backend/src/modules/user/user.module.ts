import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { AuthController } from './auth.controller';
import { GoogleVerifier } from './google.verifier';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [SharedModule],
  controllers: [AuthController, UserController],
  providers: [UserService, GoogleVerifier],
  exports: [UserService],
})
export class UserModule {}
