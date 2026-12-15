import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { ACCESS_REQUEST_STATUS } from '../../auth/model/accessRequest.model';
import { PASSWORD_RESET_STATUS } from '../../auth/model/passwordResetRequest.model';
import { ADMIN_ROLE } from '../../user/model/user.model';
import { ADMIN_ACTION } from '../adminAudit.service';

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

class PageDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  page?: string;

  @IsOptional()
  limit?: string;
}

export class ListPasswordResetsDto extends PageDto {
  @IsOptional()
  @IsIn(Object.values(PASSWORD_RESET_STATUS), { message: 'Choose pending, done or dismissed' })
  status?: string;
}

export class ListUsersDto extends PageDto {
  @IsOptional()
  @IsIn(['all', 'mustChangePassword', 'blocked'], { message: 'Choose all, mustChangePassword or blocked' })
  filter?: string;
}

export class ListTreesDto extends PageDto {}

const ROLES = Object.values(ADMIN_ROLE) as string[];

export class AddAdminDto {
  @Transform(trim)
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Enter a valid email' })
  @MaxLength(254)
  email: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 80, { message: 'Name must be 2 to 80 characters' })
  name?: string;

  @IsIn(ROLES, { message: 'Choose Super admin or Support' })
  role: string;
}

export class ChangeRoleDto {
  @IsIn(ROLES, { message: 'Choose Super admin or Support' })
  role: string;
}

export class ListAuditDto {
  @IsOptional()
  @IsIn(Object.values(ADMIN_ACTION), { message: 'Choose a listed action' })
  action?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-f\d]{24}$/i, { message: 'The id is not valid' })
  actor?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Choose a valid date' })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Choose a valid date' })
  to?: string;

  @IsOptional()
  page?: string;

  @IsOptional()
  limit?: string;
}
