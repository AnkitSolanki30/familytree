import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import mongoose from 'mongoose';

export class Create__Feature__Dto {
  @IsNotEmpty({ message: 'Name is required' })
  @IsString()
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  // Set by the controller from req.headers — never accepted from the body.
  tree?: mongoose.Types.ObjectId | string;
  createdBy?: mongoose.Types.ObjectId | string;
}
