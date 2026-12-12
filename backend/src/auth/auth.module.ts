import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthController } from '@/auth/auth.controller.js';
import { AuthService } from '@/auth/auth.service.js';
import {
  getValidatedAccessTokenConfig,
  getValidatedRefreshTokenTtlMs,
} from '@/auth/constants/auth-cookies.js';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '@/auth/guards/roles.guard.js';
import { JwtStrategy } from '@/auth/strategies/jwt.strategy.js';
import { Otp } from '@/database/models/otp.model.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User } from '@/database/models/user.model.js';
import { EmailModule } from '@/email/email.module.js';

@Module({
  imports: [
    SequelizeModule.forFeature([User, Otp, UserSession]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService): JwtModuleOptions => {
        const { secret, expiresInSeconds } =
          getValidatedAccessTokenConfig(configService);

        return {
          secret,
          signOptions: {
            expiresIn: expiresInSeconds,
          },
        };
      },
    }),
    EmailModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, RolesGuard],
  exports: [AuthService, JwtModule, PassportModule, JwtAuthGuard, RolesGuard],
})
export class AuthModule implements OnModuleInit {
  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    getValidatedAccessTokenConfig(this.configService);
    getValidatedRefreshTokenTtlMs(this.configService);
  }
}
