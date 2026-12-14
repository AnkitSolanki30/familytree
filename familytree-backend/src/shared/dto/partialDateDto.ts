import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DATE_ACCURACY } from '../utils/partialDate';

/** Body shape of a PartialDate. Calendar checks happen in validatePartialDate (clear messages). */
export class PartialDateDto {
  @IsOptional()
  @IsInt({ message: 'Enter a valid year' })
  @Min(1000, { message: 'Enter a valid year' })
  @Max(9999, { message: 'Enter a valid year' })
  year?: number | null;

  @IsOptional()
  @IsInt({ message: 'Enter a valid month' })
  month?: number | null;

  @IsOptional()
  @IsInt({ message: 'Enter a valid day' })
  day?: number | null;

  @IsOptional()
  @IsIn(DATE_ACCURACY as unknown as string[], { message: 'Choose exact, about, before, after or between' })
  accuracy?: (typeof DATE_ACCURACY)[number];

  @IsOptional()
  @IsInt({ message: 'Enter a valid year' })
  toYear?: number | null;

  @IsOptional()
  @IsInt({ message: 'Enter a valid month' })
  toMonth?: number | null;

  @IsOptional()
  @IsInt({ message: 'Enter a valid day' })
  toDay?: number | null;
}
