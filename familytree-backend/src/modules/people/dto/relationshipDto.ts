import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { PartialDateDto } from '../../../shared/dto/partialDateDto';
import { PHASE1_LINK_TYPES } from '../model/parentChild.model';
import { PARTNERSHIP_STATUS } from '../model/partnership.model';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const LINK_MSG = 'Choose Biological or Adopted.';
const STATUS_MSG = 'Choose a valid relationship status.';

export class CreateFriendshipDto {
  @IsNotEmpty({ message: 'Choose the first person' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  personAId: string;

  @IsNotEmpty({ message: 'Choose the second person' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  personBId: string;
}

export class CreateParentChildDto {
  @IsNotEmpty({ message: 'Choose the parent' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  parentId: string;

  @IsNotEmpty({ message: 'Choose the child' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  childId: string;

  @IsOptional()
  @IsIn(PHASE1_LINK_TYPES as unknown as string[], { message: LINK_MSG })
  type?: string;

  /**
   * The child's other parent. Left out → the parent's current spouse (if exactly one) is linked too.
   * null → link only this parent. An id → must be a partner of the parent.
   */
  @IsOptional()
  @ValidateIf((o) => o.otherParentId !== null)
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  otherParentId?: string | null;
}

export class UpdateParentChildDto {
  @IsOptional()
  @IsIn(PHASE1_LINK_TYPES as unknown as string[], { message: LINK_MSG })
  type?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}

class StartDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => PartialDateDto)
  date?: PartialDateDto | null;

  @IsOptional()
  @IsString()
  @MaxLength(120, { message: 'Place must be 120 characters or fewer' })
  place?: string;
}

class EndDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => PartialDateDto)
  date?: PartialDateDto | null;
}

export class UpdatePartnershipDto {
  @IsOptional()
  @IsIn(PARTNERSHIP_STATUS as unknown as string[], { message: STATUS_MSG })
  status?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => StartDto)
  start?: StartDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => EndDto)
  end?: EndDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}

export class CreatePartnershipDto extends UpdatePartnershipDto {
  @IsNotEmpty({ message: 'Choose the first person' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  personAId: string;

  @IsNotEmpty({ message: 'Choose the second person' })
  @Matches(OBJECT_ID, { message: 'The id is not valid' })
  personBId: string;
}
