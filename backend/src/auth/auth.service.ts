import { Injectable, UnauthorizedException, Inject, ConflictException } from '@nestjs/common';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { ConfigType } from '@nestjs/config';
import { configuration } from '../config/configuration';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';

type UserWithoutPassword = Omit<
  {
    id: string;
    email: string;
    username: string | null;
    password: string | null;
    name: string | null;
    avatarUrl: string | null;
    isAdmin: boolean;
    createdAt: Date;
  },
  'password'
>;

@Injectable()
export class AuthService {
  constructor(
    @Inject(configuration.KEY) private appConfig: ConfigType<typeof configuration>,
    private usersService: UsersService,
  ) {}

  /**
   * Verify a raw JWT using NEXTAUTH_SECRET and return decoded payload.
   * Throws UnauthorizedException when invalid.
   */
  verifyToken(token: string): JwtPayload | string {
    const secret = this.appConfig.nextAuthSecret;
    if (!secret) throw new Error('NEXTAUTH_SECRET not configured');
    try {
      return jwt.verify(token, secret) as JwtPayload | string;
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  /**
   * Validate username/email and password, return user if valid
   */
  async validateUser(username: string, password: string): Promise<UserWithoutPassword | null> {
    const user = await this.usersService.findByEmailOrUsername(username);
    if (!user) {
      return null;
    }

    const isValid = await this.usersService.validatePassword(user, password);
    if (!isValid) {
      return null;
    }

    // Return user without password
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...result } = user;
    return result;
  }

  /**
   * Register a new user with username, email, and password
   */
  async register(data: RegisterDto): Promise<UserWithoutPassword> {
    // Check if username or email already exists
    const existingUser = await this.usersService.findByEmailOrUsername(data.username);
    if (existingUser) {
      if (existingUser.username === data.username) {
        throw new ConflictException('Username already taken');
      }
      if (existingUser.email === data.email) {
        throw new ConflictException('Email already registered');
      }
    }

    const emailUser = await this.usersService.findByEmail(data.email);
    if (emailUser) {
      throw new ConflictException('Email already registered');
    }

    // Create user with hashed password
    const user = await this.usersService.createWithPassword({
      email: data.email,
      username: data.username,
      password: data.password,
      name: data.name || data.username,
    });

    // Return user without password
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...result } = user;
    return result;
  }
}
