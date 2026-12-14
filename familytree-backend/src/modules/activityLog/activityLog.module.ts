import { Global, Module } from '@nestjs/common';
import { ActivityLogController } from './activityLog.controller';
import { ActivityLogService } from './activityLog.service';

/** Global so every feature service can inject ActivityLogService. */
@Global()
@Module({
  controllers: [ActivityLogController],
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityLogModule {}
