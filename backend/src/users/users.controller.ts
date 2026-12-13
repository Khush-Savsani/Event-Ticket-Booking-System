import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  buildClearAccessCookieOptions,
  buildClearRefreshCookieOptions,
} from '@/auth/constants/auth-cookies.js';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '@/common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '@/common/interfaces/authenticated-user.interface.js';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';
import { USERS_MESSAGES } from '@/users/constants/users.messages.js';
import { type ChangePasswordDto, changePasswordSchema } from '@/users/dto/change-password.dto.js';
import { type UpdateProfileDto, updateProfileSchema } from '@/users/dto/update-profile.dto.js';
import {
  type UpdateProfileResponse,
  type UserProfileResponse,
  UsersService,
} from '@/users/users.service.js';

@Controller('api/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @HttpCode(HttpStatus.OK)
  getProfile(@CurrentUser() user: AuthenticatedUser): Promise<UserProfileResponse> {
    return this.usersService.getProfile(user.id);
  }

  @Patch('me')
  @HttpCode(HttpStatus.OK)
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileDto,
  ): Promise<UpdateProfileResponse> {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Patch('me/password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ message: string }> {
    const { isProduction } = await this.usersService.changePassword(user.id, dto);

    response.clearCookie(ACCESS_TOKEN_COOKIE_NAME, buildClearAccessCookieOptions(isProduction));
    response.clearCookie(REFRESH_TOKEN_COOKIE_NAME, buildClearRefreshCookieOptions(isProduction));

    return { message: USERS_MESSAGES.PASSWORD_CHANGED };
  }
}
