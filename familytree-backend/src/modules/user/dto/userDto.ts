import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateMeDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 80, { message: 'Name must be 2 to 80 characters' })
  name?: string;

  @IsOptional()
  @IsIn(['en', 'hi'], { message: 'Choose English or Hindi' })
  language?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;

  @IsOptional()
  @IsIn(['DD MMM YYYY', 'DD-MM-YYYY', 'MMM D, YYYY'], { message: 'Choose a listed date format' })
  dateFormat?: string;
}

export class OnboardingDto {
  @IsOptional()
  @IsIn([0, 1, 2, 3, 4])
  step?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[a-f\d]{24}$/i, { message: 'The id is not valid' })
  treeId?: string;

  @IsOptional()
  @IsBoolean()
  completed?: boolean;
}

export class DeleteMeDto {
  @IsNotEmpty({ message: 'Type DELETE to confirm.' })
  @IsIn(['DELETE'], { message: 'Type DELETE to confirm.' })
  confirm: string;
}
