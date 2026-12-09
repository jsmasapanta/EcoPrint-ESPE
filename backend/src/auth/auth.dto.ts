import {
  Equals,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Carreras de grado de la ESPE (lista compartida con la web y la app vía GET /auth/options) */
export const CAREERS = [
  'Administración de Empresas',
  'Agropecuaria',
  'Biotecnología',
  'Comercio Exterior',
  'Contabilidad y Auditoría',
  'Educación Inicial',
  'Electricidad',
  'Electrónica y Automatización',
  'Ingeniería Civil',
  'Ingeniería Geoespacial',
  'Mecánica',
  'Mecatrónica',
  'Mercadotecnia',
  'Pedagogía de la Actividad Física y Deporte',
  'Software',
  'Tecnologías de la Información',
  'Telecomunicaciones',
  'Turismo',
  'Otra',
];
export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Al menos 8 caracteres con mayúscula, minúscula y número
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,64}$/;
const STRONG_MSG = 'La contraseña necesita 8+ caracteres con mayúscula, minúscula y número';
const PHONE = /^09\d{8}$/;

export class RegisterDto {
  @IsEmail() @MaxLength(120) email!: string;
  @IsString() @MinLength(5) @MaxLength(100) name!: string;
  @Matches(/^\d{10}$/, { message: 'La cédula tiene 10 dígitos' }) cedula!: string;
  @Matches(PHONE, { message: 'Celular en formato 09XXXXXXXX' }) phone!: string;
  @IsOptional() @IsEmail() @MaxLength(120) altEmail?: string;
  @IsIn(CAREERS, { message: 'Elige una carrera de la lista' }) career!: string;
  @IsInt() @Min(1) @Max(10) level!: number;
  @Matches(STRONG, { message: STRONG_MSG }) password!: string;
  @Equals(true, { message: 'Debes aceptar el tratamiento de tus datos' }) acceptTerms!: boolean;
}

export class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MaxLength(64) password!: string;
}

export class VerifyDto {
  @IsEmail() email!: string;
  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos' }) code!: string;
}

export class ResendDto {
  @IsEmail() email!: string;
}

export class UpdateProfileDto {
  @IsOptional() @Matches(PHONE, { message: 'Celular en formato 09XXXXXXXX' }) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(120) altEmail?: string;
  @IsOptional() @IsIn(CAREERS) career?: string;
  @IsOptional() @IsInt() @Min(1) @Max(10) level?: number;
  /** Foto recortada en el cliente; máx. ~500 KB */
  @IsOptional()
  @Matches(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, { message: 'Foto no válida' })
  @MaxLength(700_000, { message: 'La foto es muy pesada' })
  photo?: string;
}

export class ChangePasswordDto {
  @IsString() @MaxLength(64) current!: string;
  @Matches(STRONG, { message: STRONG_MSG }) password!: string;
}

export class DeleteAccountDto {
  @IsString() @MaxLength(64) password!: string;
}
