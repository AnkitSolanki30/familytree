import { Transform, Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PartialDateDto } from '../../../shared/dto/partialDateDto';
import { LIFE_EVENT_TYPES } from '../model/lifeEvent.model';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const TYPE_MSG = 'Choose a type of life event.';

export class UpdateLifeEventDto {
  @IsOptional()
  @IsIn(LIFE_EVENT_TYPES as unknown as string[], { message: TYPE_MSG })
  type?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100, { message: 'Title must be 100 characters or fewer' })
  title?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PartialDateDto)
  date?: PartialDateDto | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120, { message: 'Place must be 120 characters or fewer' })
  place?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'Description must be 2,000 characters or fewer' })
  description?: string;
}

export class CreateLifeEventDto extends UpdateLifeEventDto {
  @IsIn(LIFE_EVENT_TYPES as unknown as string[], { message: TYPE_MSG })
  type: string;
}
