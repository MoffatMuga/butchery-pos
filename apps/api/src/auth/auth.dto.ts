import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsEmail, IsEnum, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';
import { ShopType } from '@prisma/client';
import { StrongPassword } from '../common/password';

const clean = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim() : value;

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class LoginDto {
  /** An email address (owners) or a phone number (cashiers and older owner accounts) */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  identifier?: string;

  /** The old name for the same thing, still accepted so older apps keep working */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password: string;
}

export class CheckPhoneDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  identifier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;
}

/** Step 1 of signing up: who you are. The shop comes after the email is confirmed. */
export class SignupDto {
  @Transform(clean)
  @IsString()
  @Length(2, 60)
  ownerName: string;

  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(120)
  email: string;

  @StrongPassword()
  password: string;

  /** Must be true: the person agreed to the terms and privacy policy */
  @IsBoolean()
  @Equals(true, { message: 'You must accept the terms to continue' })
  acceptTerms: boolean;
}

/** Step 3 of signing up: the shop. Its phone number goes on the receipts. */
export class ShopDto {
  @IsEnum(ShopType)
  shopType: ShopType;

  @Transform(clean)
  @IsString()
  @Length(2, 60)
  shopName: string;

  /** Name of the first branch. Defaults to "Main branch". */
  @IsOptional()
  @Transform(clean)
  @IsString()
  @Length(2, 60)
  branchName?: string;

  @IsOptional()
  @Transform(clean)
  @IsString()
  @Length(2, 80)
  location?: string;

  @IsString()
  @MaxLength(40)
  phone: string;
}

export class AvatarDto {
  /** a small image as a data URL, or null to remove the picture */
  @IsOptional()
  @IsString()
  @MaxLength(80_000)
  avatar?: string | null;
}

/** A shop owner signing themselves up from the app or the website */
export class RegisterDto {
  @Transform(clean)
  @IsString()
  @Length(2, 60)
  shopName: string;

  @IsEnum(ShopType)
  shopType: ShopType;

  /** Town or area of the shop, for example Homa Bay town */
  @IsOptional()
  @Transform(clean)
  @IsString()
  @Length(2, 80)
  location?: string;

  /** Used to confirm the account and to reset the password */
  @IsOptional()
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(120)
  email?: string;

  @Transform(clean)
  @IsString()
  @Length(2, 60)
  ownerName: string;

  @IsString()
  @MaxLength(40)
  phone: string;

  @StrongPassword()
  password: string;

  /** Must be true: the person agreed to the terms and privacy policy */
  @IsBoolean()
  @Equals(true, { message: 'You must accept the terms to continue' })
  acceptTerms: boolean;
}

export class EmailDto {
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(120)
  email: string;
}

export class SendCodeDto {
  /** Add or change the email at the same time as asking for the code */
  @IsOptional()
  @Transform(lower)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(120)
  email?: string;
}

export class VerifyEmailDto {
  @Matches(/^\d{6}$/, { message: 'The code is 6 digits' })
  code: string;
}

export class ForgotDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  identifier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;
}

export class ResetDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  identifier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @Matches(/^\d{6}$/, { message: 'The code is 6 digits' })
  code: string;

  @StrongPassword()
  newPassword: string;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(72)
  currentPassword: string;

  @StrongPassword()
  newPassword: string;
}

export class DeleteAccountDto {
  @IsString()
  @MaxLength(72)
  password: string;
}
