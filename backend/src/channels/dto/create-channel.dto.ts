import { IsNotEmpty, IsString, IsOptional, IsBoolean } from 'class-validator';

export class CreateChannelDto {
  @IsString()
  @IsNotEmpty()
  serverId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsBoolean()
  voiceEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  videoEnabled?: boolean;
}
