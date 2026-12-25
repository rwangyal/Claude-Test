import db from '../database/db';
import { User, UserRole } from '../types';
import { hashPassword, comparePassword, validatePassword } from '../utils/password';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { AppError, UnauthorizedError, ValidationError } from '../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

export interface RegisterData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone?: string;
}

export type StaffRole = Exclude<UserRole, UserRole.CUSTOMER>;

export interface CreateStaffData extends RegisterData {
  role: StaffRole;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: Omit<User, 'password_hash'>;
  tokens: AuthTokens;
}

class AuthService {
  // Public sign-up: always a customer with no company, whatever the caller sent.
  async register(data: RegisterData): Promise<AuthResponse> {
    const user = await this.createUser(data, UserRole.CUSTOMER);
    const tokens = await this.generateTokens(user);

    await this.saveRefreshToken(user.user_id, tokens.refreshToken);

    const { password_hash: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      tokens,
    };
  }

  // Callers must restrict this to admins.
  async createStaff(data: CreateStaffData): Promise<Omit<User, 'password_hash'>> {
    const user = await this.createUser(data, data.role);
    const { password_hash: _, ...userWithoutPassword } = user;

    return userWithoutPassword;
  }

  private async createUser(data: RegisterData, role: UserRole): Promise<User> {
    const passwordValidation = validatePassword(data.password);
    if (!passwordValidation.valid) {
      throw new ValidationError('Invalid password', {
        password: passwordValidation.errors.join(', '),
      });
    }

    const existingUser = await db.query(
      'SELECT user_id FROM users WHERE email = $1',
      [data.email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      throw new AppError('Email already registered', 400);
    }

    const password_hash = await hashPassword(data.password);
    const user_id = uuidv4();

    const result = await db.query<User>(
      `INSERT INTO users (
        user_id, email, password_hash, role, first_name, last_name, phone
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        user_id,
        data.email.toLowerCase(),
        password_hash,
        role,
        data.first_name,
        data.last_name,
        data.phone,
      ]
    );

    return result.rows[0];
  }

  async login(data: LoginData): Promise<AuthResponse> {
    const result = await db.query<User>(
      'SELECT * FROM users WHERE email = $1',
      [data.email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = result.rows[0];

    if (user.status !== 'active') {
      throw new UnauthorizedError('Account is not active');
    }

    const isPasswordValid = await comparePassword(data.password, user.password_hash);

    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    await db.query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = $1',
      [user.user_id]
    );

    const tokens = await this.generateTokens(user);
    await this.saveRefreshToken(user.user_id, tokens.refreshToken);

    const { password_hash: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      tokens,
    };
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = verifyRefreshToken(refreshToken);

      const tokenResult = await db.query(
        'SELECT * FROM refresh_tokens WHERE token = $1 AND revoked = false',
        [refreshToken]
      );

      if (tokenResult.rows.length === 0) {
        throw new UnauthorizedError('Invalid refresh token');
      }

      const userResult = await db.query<User>(
        'SELECT * FROM users WHERE user_id = $1 AND status = $2',
        [payload.user_id, 'active']
      );

      if (userResult.rows.length === 0) {
        throw new UnauthorizedError('User not found or inactive');
      }

      const user = userResult.rows[0];
      const tokens = await this.generateTokens(user);

      await db.query(
        'UPDATE refresh_tokens SET revoked = true WHERE token = $1',
        [refreshToken]
      );

      await this.saveRefreshToken(user.user_id, tokens.refreshToken);

      return tokens;
    } catch (error) {
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  async logout(refreshToken: string): Promise<void> {
    await db.query(
      'UPDATE refresh_tokens SET revoked = true WHERE token = $1',
      [refreshToken]
    );
  }

  private async generateTokens(user: User): Promise<AuthTokens> {
    const payload = {
      user_id: user.user_id,
      email: user.email,
      role: user.role,
      company_id: user.company_id,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    return { accessToken, refreshToken };
  }

  private async saveRefreshToken(user_id: string, token: string): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await db.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user_id, token, expiresAt]
    );
  }

  async getUserById(user_id: string): Promise<Omit<User, 'password_hash'> | null> {
    const result = await db.query<User>(
      'SELECT * FROM users WHERE user_id = $1',
      [user_id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const { password_hash: _, ...user } = result.rows[0];
    return user;
  }
}

export const authService = new AuthService();
export default authService;
