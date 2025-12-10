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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService, CreateUserDto, UpdateUserDto } from './users.service';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';
import { StorageService } from '../storage/storage.service';

@Controller('users')
export class UsersController {
  constructor(
    private usersService: UsersService,
    private storageService: StorageService,
  ) {}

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

  // Protected: Upload avatar for user
  @Post(':id/avatar')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(FileInterceptor('file'))
  async uploadAvatar(
    @Param('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: { user: JwtUser },
  ) {
    // Verify user can only upload their own avatar
    const requestingUserId = extractUserId(req.user);
    if (requestingUserId !== userId) {
      throw new ForbiddenException('You can only upload your own avatar');
    }

    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Upload to storage
    const result = await this.storageService.uploadFile(
      file,
      'avatars',
      this.storageService.getAvatarValidation(),
    );

    // Update user's avatarUrl
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Delete old avatar if exists
    if (user.avatarUrl) {
      try {
        const oldPath = user.avatarUrl.split('/').slice(-2).join('/');
        await this.storageService.deleteFile(oldPath);
      } catch (error) {
        // Ignore errors when deleting old avatar
      }
    }

    // Update user with new avatar URL
    await this.usersService.updateById(userId, { avatarUrl: result.url });

    return {
      message: 'Avatar uploaded successfully',
      avatarUrl: result.url,
    };
  }
}

export default UsersController;
