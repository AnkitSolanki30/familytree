import { Module } from '@nestjs/common';
import { SharedModule } from '../../shared/shared.module';
import { __Feature__Controller } from './__feature__.controller';
import { __Feature__Service } from './__feature__.service';

@Module({
  imports: [SharedModule],
  controllers: [__Feature__Controller],
  providers: [__Feature__Service],
  exports: [__Feature__Service],
})
export class __Feature__Module {}
