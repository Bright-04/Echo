import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  NotFoundException,
  Delete,
  HttpCode,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService, CreateUserDto } from './users.service';

type JwtUser = { sub?: string; email?: string; user?: { id?: string; email?: string } };

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  // Public endpoint for user registration (OAuth and credentials flows)
  @Post()
  async create(@Body() body: CreateUserDto) {
    return this.usersService.create(body);
  }

  // Public endpoint for checking if user exists (used during auth flow)
  @Get(':email')
  async findByEmail(@Param('email') email: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // Protected: Return current user's profile only
  @Get()
  @UseGuards(AuthGuard('jwt'))
  async getCurrentUser(@Req() req: { user: JwtUser }) {
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (!userId || typeof userId !== 'string') {
      throw new ForbiddenException('User ID not found in token');
    }

    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // Protected: Users can only delete their own account
  @Delete(':email')
  @HttpCode(204)
  @UseGuards(AuthGuard('jwt'))
  async deleteByEmail(@Param('email') email: string, @Req() req: { user: JwtUser }) {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new NotFoundException('User not found');

    // Check if requesting user owns this account
    const userId =
      req.user.sub ||
      (req.user.user && typeof req.user.user === 'object'
        ? (req.user.user as Record<string, unknown>).id
        : null);

    if (userId !== user.id) {
      throw new ForbiddenException('You can only delete your own account');
    }

    await this.usersService.deleteByEmail(email);
  }
}

export default UsersController;
