export type UserRole = 'creator' | 'admin';

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface AuthResponseDTO {
  token: string;
  user: AuthUserDTO;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}
