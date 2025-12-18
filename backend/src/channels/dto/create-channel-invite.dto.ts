import { IsOptional, IsInt, IsDateString, Min } from 'class-validator';

export class CreateChannelInviteDto {
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxUses?: number;
}
