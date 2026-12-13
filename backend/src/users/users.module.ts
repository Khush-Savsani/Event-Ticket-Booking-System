import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '@/auth/auth.module.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User } from '@/database/models/user.model.js';
import { UsersController } from '@/users/users.controller.js';
import { UsersService } from '@/users/users.service.js';

@Module({
  imports: [SequelizeModule.forFeature([User, UserSession]), AuthModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
