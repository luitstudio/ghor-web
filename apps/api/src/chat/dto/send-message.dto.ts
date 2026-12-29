import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;

  // Chosen by the client and kept for every retry of the same message, so sending it twice
  // stores it once. Optional: older clients don't send it.
  @IsOptional()
  @IsUUID('4')
  id?: string;
}
