import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const OBJECT_ID = /^[a-f\d]{24}$/i;

export class CreateTreeDto {
  @Transform(trim)
  @IsNotEmpty({ message: 'Tree name is required' })
  @IsString()
  @Length(3, 60, { message: 'Tree name must be 3 to 60 characters' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Description must be 500 characters or fewer' })
  description?: string;
}

export class UpdateTreeDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(3, 60, { message: 'Tree name must be 3 to 60 characters' })
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Description must be 500 characters or fewer' })
  description?: string;
}

export class ConfirmNameDto {
  @IsNotEmpty({ message: 'Type the tree name to confirm' })
  @IsString()
  @MaxLength(60)
  confirmName: string;
}

export class TransferDto extends ConfirmNameDto {
  @IsNotEmpty()
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  membershipId: string;
}

export class ChangeRoleDto {
  @IsNotEmpty()
  @IsIn(['EDITOR', 'CONTRIBUTOR', 'VIEWER'], { message: 'Choose Editor, Contributor or Viewer.' })
  role: string;
}

export class HomePersonDto {
  @IsOptional()
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  personId?: string | null;
}
