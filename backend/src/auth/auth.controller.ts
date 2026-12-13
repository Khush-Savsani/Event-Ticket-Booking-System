import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  AuthService,
  type LoginTokensResult,
  type MessageResponse,
} from '@/auth/auth.service.js';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  buildAccessCookieOptions,
  buildClearAccessCookieOptions,
  buildClearRefreshCookieOptions,
  buildRefreshCookieOptions,
} from '@/auth/constants/auth-cookies.js';
import { AUTH_MESSAGES } from '@/auth/constants/auth.messages.js';
import { type ForgotPasswordDto, forgotPasswordSchema } from '@/auth/dto/forgot-password.dto.js';
import { type LoginDto, loginSchema } from '@/auth/dto/login.dto.js';
import { type RegisterDto, registerSchema } from '@/auth/dto/register.dto.js';
import { type ResendOtpDto, resendOtpSchema } from '@/auth/dto/resend-otp.dto.js';
import { type ResetPasswordDto, resetPasswordSchema } from '@/auth/dto/reset-password.dto.js';
import { type VerifyOtpDto, verifyOtpSchema } from '@/auth/dto/verify-otp.dto.js';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  register(@Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto): Promise<MessageResponse> {
    return this.authService.register(dto);
  }

  @Post('verify-otp')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  verifyOtp(
    @Body(new ZodValidationPipe(verifyOtpSchema)) dto: VerifyOtpDto,
  ): Promise<MessageResponse> {
    return this.authService.verifyOtp(dto);
  }

  @Post('resend-otp')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  resendOtp(
    @Body(new ZodValidationPipe(resendOtpSchema)) dto: ResendOtpDto,
  ): Promise<MessageResponse> {
    return this.authService.resendOtp(dto);
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MessageResponse> {
    const tokens = await this.authService.login(dto);
    this.setAuthCookies(response, tokens);

    return { message: AUTH_MESSAGES.LOGIN_SUCCESS };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MessageResponse> {
    const rawRefreshToken = this.extractRefreshCookie(request);
    const tokens = await this.authService.refresh(rawRefreshToken);
    this.setAuthCookies(response, tokens);

    return { message: AUTH_MESSAGES.REFRESH_SUCCESS };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MessageResponse> {
    const rawRefreshToken = this.extractRefreshCookie(request);
    const { isProduction } = await this.authService.logout(rawRefreshToken);

    response.clearCookie(ACCESS_TOKEN_COOKIE_NAME, buildClearAccessCookieOptions(isProduction));
    response.clearCookie(REFRESH_TOKEN_COOKIE_NAME, buildClearRefreshCookieOptions(isProduction));

    return { message: AUTH_MESSAGES.LOGOUT_SUCCESS };
  }

  @Post('forgot-password')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto,
  ): Promise<MessageResponse> {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto,
  ): Promise<MessageResponse> {
    return this.authService.resetPassword(dto);
  }

  private setAuthCookies(response: Response, tokens: LoginTokensResult): void {
    response.cookie(
      ACCESS_TOKEN_COOKIE_NAME,
      tokens.accessToken,
      buildAccessCookieOptions(tokens.accessMaxAgeMs, tokens.isProduction),
    );
    response.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      tokens.refreshToken,
      buildRefreshCookieOptions(tokens.refreshMaxAgeMs, tokens.isProduction),
    );
  }

  private extractRefreshCookie(request: Request): string | undefined {
    const cookies: Record<string, unknown> | undefined = request.cookies;
    if (!cookies) {
      return undefined;
    }

    const token = cookies[REFRESH_TOKEN_COOKIE_NAME];
    return typeof token === 'string' ? token : undefined;
  }
}
