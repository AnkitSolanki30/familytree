import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { UserAuthGuard } from './guards/auth.guard';
import { TreeAccessGuard } from './guards/treeAccess.guard';
import { NotifierService } from './notifier/notifier.service';

/** Shared providers every feature module can use. Import SharedModule in each feature module. */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [UserAuthGuard, TreeAccessGuard, NotifierService],
  exports: [JwtModule, UserAuthGuard, TreeAccessGuard, NotifierService],
})
export class SharedModule {}
