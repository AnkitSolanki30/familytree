import { IsOptional, IsString, MaxLength } from 'class-validator';

export class Update__Feature__Dto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
