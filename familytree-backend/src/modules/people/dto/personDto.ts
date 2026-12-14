import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PartialDateDto } from '../../../shared/dto/partialDateDto';
import { GENDERS } from '../model/person.model';
import { PARTNERSHIP_STATUS } from '../model/partnership.model';
import { PHASE1_LINK_TYPES } from '../model/parentChild.model';
import { RELATIONS } from '../relationships.helpers';

const trim = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const OBJECT_ID = /^[a-f\d]{24}$/i;
const PHONE = /^\+?[\d\s-]{7,20}$/;

class BirthDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => PartialDateDto)
  date?: PartialDateDto | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120, { message: 'Place must be 120 characters or fewer' })
  place?: string;
}

class DeathDto extends BirthDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120, { message: 'Place must be 120 characters or fewer' })
  finalRestPlace?: string;
}

const culture = (label: string) => MaxLength(80, { message: `${label} must be 80 characters or fewer` });

/** Fields shared by create and update. */
export class PersonFieldsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60, { message: 'Middle name must be 60 characters or fewer' })
  middleName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60, { message: 'Last name must be 60 characters or fewer' })
  lastName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120, { message: 'Name in regional script must be 120 characters or fewer' })
  regionalName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(40, { message: 'Nickname must be 40 characters or fewer' })
  nickname?: string;

  @IsOptional()
  @IsBoolean()
  isLiving?: boolean;

  @IsOptional()
  @IsBoolean()
  isFamilyFriend?: boolean;

  @IsOptional()
  @IsBoolean()
  nameUnknown?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => BirthDto)
  birth?: BirthDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DeathDto)
  death?: DeathDto;

  @IsOptional() @Transform(trim) @IsString() @culture('Gotra') gotra?: string;
  @IsOptional() @Transform(trim) @IsString() @culture('Kuldevi') kuldevi?: string;
  @IsOptional() @Transform(trim) @IsString() @culture('Native place') nativePlace?: string;
  @IsOptional() @Transform(trim) @IsString() @culture('Community') community?: string;
  @IsOptional() @Transform(trim) @IsString() @culture('Religion') religion?: string;
  @IsOptional() @Transform(trim) @IsString() @culture('Occupation') occupation?: string;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((o) => o.phone !== '')
  @Matches(PHONE, { message: 'Enter a valid phone number' })
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((o) => o.email !== '')
  @IsEmail({}, { message: 'Enter a valid email address' })
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000, { message: 'Notes must be 5,000 characters or fewer' })
  notes?: string;
}

export class ReorderChildrenDto {
  @IsArray({ message: 'Send the children in their new order' })
  @ArrayMaxSize(200)
  @Matches(OBJECT_ID, { each: true, message: 'The id is not valid' })
  childIds: string[];
}

export class RelativeOfDto {
  @IsNotEmpty({ message: 'Choose the person to add a relative to' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  personId: string;

  @IsIn(RELATIONS as unknown as string[], { message: 'Choose Father, Mother, Spouse, Son, Daughter, Brother, Sister or Friend.' })
  relation: (typeof RELATIONS)[number];

  @IsOptional()
  @ValidateIf((o) => o.otherParentId !== null)
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  otherParentId?: string | null;

  @IsOptional()
  @IsIn(PHASE1_LINK_TYPES as unknown as string[], { message: 'Choose Biological or Adopted.' })
  linkType?: string;

  @IsOptional()
  @IsIn(PARTNERSHIP_STATUS as unknown as string[], { message: 'Choose a valid relationship status.' })
  status?: string;
}

export class CreatePersonDto extends PersonFieldsDto {
  @Transform(trim)
  // Not needed when the name is not remembered (nameUnknown).
  @ValidateIf((o) => !o.nameUnknown || !!o.firstName)
  @IsNotEmpty({ message: 'First name is required' })
  @IsString()
  @Length(1, 60, { message: 'First name must be 1 to 60 characters' })
  firstName: string;

  @IsIn(GENDERS as unknown as string[], { message: 'Choose male, female, other or unknown.' })
  gender: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => RelativeOfDto)
  relativeOf?: RelativeOfDto;

  @IsOptional()
  @IsBoolean()
  isSelf?: boolean;
}

export class UpdatePersonDto extends PersonFieldsDto {
  @IsOptional()
  @Transform(trim)
  @ValidateIf((o) => !o.nameUnknown || !!o.firstName)
  @IsNotEmpty({ message: 'First name is required' })
  @IsString()
  @Length(1, 60, { message: 'First name must be 1 to 60 characters' })
  firstName?: string;

  @IsOptional()
  @IsIn(GENDERS as unknown as string[], { message: 'Choose male, female, other or unknown.' })
  gender?: string;
}
