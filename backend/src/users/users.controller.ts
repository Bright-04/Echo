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
  Patch,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService, CreateUserDto, UpdateUserDto } from './users.service';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  // Public endpoint for user registration (OAuth and credentials flows)
  @Post()
  async create(@Body() body: CreateUserDto) {
    return this.usersService.create(body);
  }

  // Public endpoint for checking username availability
  @Get('check-username/:username')
  async checkUsernameAvailability(@Param('username') username: string) {
    const user = await this.usersService.findByUsername(username);
    return { available: !user, username };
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
    const userId = extractUserId(req.user);

    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // Protected: Update user profile by email
  @Patch(':email')
  @UseGuards(AuthGuard('jwt'))
  async updateByEmail(
    @Param('email') email: string,
    @Body() body: UpdateUserDto,
    @Req() req: { user: JwtUser },
  ) {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new NotFoundException('User not found');

    // Check if requesting user owns this account
    const userId = extractUserId(req.user);

    if (userId !== user.id) {
      throw new ForbiddenException('You can only update your own profile');
    }

    return this.usersService.updateByEmail(email, body);
  }

  // Protected: Users can only delete their own account
  @Delete(':email')
  @HttpCode(204)
  @UseGuards(AuthGuard('jwt'))
  async deleteByEmail(@Param('email') email: string, @Req() req: { user: JwtUser }) {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new NotFoundException('User not found');

    // Check if requesting user owns this account
    const userId = extractUserId(req.user);

    if (userId !== user.id) {
      throw new ForbiddenException('You can only delete your own account');
    }

    await this.usersService.deleteByEmail(email);
  }
}

export default UsersController;
