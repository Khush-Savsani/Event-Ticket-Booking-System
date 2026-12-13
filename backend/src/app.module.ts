import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { SequelizeModule } from '@nestjs/sequelize';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Dialect } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from '@/auth/auth.module.js';
import { BookingsModule } from '@/bookings/bookings.module.js';
import { EventsModule } from '@/events/events.module.js';
import { UsersModule } from '@/users/users.module.js';
import { Otp } from '@/database/models/otp.model.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User } from '@/database/models/user.model.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        throttlers: [
          {
            ttl: 60_000,
            limit: 60,
          },
        ],
        skipIf: () => configService.get<string>('NODE_ENV') === 'test',
      }),
    }),
    SequelizeModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const host = configService.getOrThrow<string>('DB_HOST');
        const rawPort = configService.getOrThrow<string>('DB_PORT');
        const port = Number(rawPort);

        if (!Number.isInteger(port) || port <= 0) {
          throw new Error('Invalid DB_PORT configuration.');
        }

        const username = configService.getOrThrow<string>('DB_USERNAME');
        const password = configService.getOrThrow<string>('DB_PASSWORD');
        const database = configService.getOrThrow<string>('DB_NAME');
        const dialect = configService.get<string>('DB_DIALECT', 'postgres') as Dialect;

        if (dialect !== 'postgres') {
          throw new Error('Unsupported DB_DIALECT configuration. Expected postgres.');
        }

        return {
          dialect,
          host,
          port,
          username,
          password,
          database,
          autoLoadModels: true,
          synchronize: false,
          logging: false,
        };
      },
    }),
    SequelizeModule.forFeature([User, Otp, UserSession]),
    AuthModule,
    UsersModule,
    EventsModule,
    BookingsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements OnModuleInit {
  private readonly logger = new Logger(AppModule.name);

  constructor(private readonly sequelize: Sequelize) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.sequelize.authenticate();
      this.logger.log('PostgreSQL database connection established.');
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown connection error';
      this.logger.error(`PostgreSQL database connection failed: ${reason}`);
      throw error;
    }
  }
}
