import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);

export class RequestOtpDto {
  @IsNotEmpty({ message: 'Mobile number is required' })
  @IsString()
  @MaxLength(20)
  phone: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?\d{1,4}$/, { message: 'Country code is not valid' })
  countryCode?: string;
}

export class VerifyOtpDto extends RequestOtpDto {
  @IsNotEmpty({ message: 'Enter the 6-digit code' })
  @Matches(/^\d{6}$/, { message: 'The code has 6 digits' })
  otp: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 80, { message: 'Name must be 2 to 80 characters' })
  name?: string;

  @IsOptional()
  @IsBoolean()
  keepSignedIn?: boolean;
}

export class LoginDto {
  @Transform(trim)
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Enter a valid email' })
  email: string;

  @IsNotEmpty({ message: 'Password is required' })
  @IsString()
  @MaxLength(128)
  password: string;

  @IsOptional()
  @IsBoolean()
  keepSignedIn?: boolean;
}

export class EmailOnlyDto {
  @Transform(trim)
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Enter a valid email' })
  email: string;
}

export class TokenDto {
  @IsNotEmpty({ message: 'The link is not valid' })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/, { message: 'The link is not valid' })
  token: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsNotEmpty({ message: 'Password is required' })
  @IsString()
  @MaxLength(128)
  password: string;
}

export class GoogleDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(4096)
  idToken: string;

  @IsOptional()
  @IsBoolean()
  keepSignedIn?: boolean;
}

/** Sign-up asks for access; an admin approves it and shares a temporary password. */
export class AccessRequestDto {
  @Transform(trim)
  @IsNotEmpty({ message: 'Name is required' })
  @Length(2, 80, { message: 'Name must be 2 to 80 characters' })
  name: string;

  @Transform(trim)
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Enter a valid email' })
  @MaxLength(254)
  email: string;

  @IsNotEmpty({ message: 'Mobile number is required' })
  @IsString()
  @MaxLength(20)
  phone: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?\d{1,4}$/, { message: 'Country code is not valid' })
  countryCode?: string;
}

export class ChangePasswordDto {
  @IsNotEmpty({ message: 'Current password is required' })
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @IsNotEmpty({ message: 'New password is required' })
  @IsString()
  @MaxLength(128)
  newPassword: string;

  @IsNotEmpty({ message: 'Please type the new password again' })
  @IsString()
  @MaxLength(128)
  confirmPassword: string;

  @IsOptional()
  @IsBoolean()
  keepSignedIn?: boolean;
}
