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
import { UsersService, UpdateUserDto } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { toUserProfile } from './user.mapper';
import { extractUserId, type JwtUser } from '../common/utils/extract-user';
import { StorageService } from '../storage/storage.service';

@Controller('users')
export class UsersController {
  constructor(
    private usersService: UsersService,
    private storageService: StorageService,
  ) {}

  // Public: the web app's OAuth callback calls this before the user has a token.
  // Anyone can call it with any email, so it returns only the id that flow needs.
  @Post()
  async create(@Body() body: CreateUserDto) {
    const { id, email } = await this.usersService.create(body);
    return { id, email };
  }

  // Public endpoint for checking username availability
  @Get('check-username/:username')
  async checkUsernameAvailability(@Param('username') username: string) {
    const user = await this.usersService.findByUsername(username);
    return { available: !user, username };
  }

  // Protected: your own profile only. Compares against the caller's email rather
  // than looking up the one in the URL, so it cannot reveal which accounts exist.
  @Get(':email')
  @UseGuards(AuthGuard('jwt'))
  async findByEmail(@Param('email') email: string, @Req() req: { user: JwtUser }) {
    const user = await this.usersService.findById(extractUserId(req.user));
    if (user?.email !== email) {
      throw new ForbiddenException('You can only view your own profile');
    }
    return toUserProfile(user);
  }

  // Protected: Return current user's profile only
  @Get()
  @UseGuards(AuthGuard('jwt'))
  async getCurrentUser(@Req() req: { user: JwtUser }) {
    const userId = extractUserId(req.user);

    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return toUserProfile(user);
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

    return toUserProfile(await this.usersService.updateByEmail(email, body));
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
