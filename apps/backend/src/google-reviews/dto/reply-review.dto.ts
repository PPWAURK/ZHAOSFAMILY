import { IsString, MaxLength, MinLength } from 'class-validator';
import { REPLY_MAX } from './common';

export class ReplyReviewDto {
  @IsString()
  @MinLength(1, { message: 'GOOGLE_REVIEW_REPLY_INVALID' })
  @MaxLength(REPLY_MAX, { message: 'GOOGLE_REVIEW_REPLY_INVALID' })
  text!: string;
}
