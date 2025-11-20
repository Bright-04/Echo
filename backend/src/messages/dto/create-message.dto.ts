import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class CreateMessageDto {
  @IsString()
  @IsNotEmpty()
  channelId!: string;

  @IsOptional()
  @IsString()
  authorId?: string | null;

  @IsString()
  @IsNotEmpty()
  content!: string;
}
