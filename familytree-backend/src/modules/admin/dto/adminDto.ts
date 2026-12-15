import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ACCESS_REQUEST_STATUS } from '../../auth/model/accessRequest.model';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);

export class ListAccessRequestsDto {
  @IsOptional()
  @IsIn(Object.values(ACCESS_REQUEST_STATUS), { message: 'Choose pending, approved or rejected' })
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  page?: string;

  @IsOptional()
  limit?: string;
}

export class RejectAccessRequestDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300, { message: 'Keep the reason under 300 characters' })
  reason?: string;
}
