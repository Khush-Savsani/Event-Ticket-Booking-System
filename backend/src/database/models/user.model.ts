import {
  AllowNull,
  BeforeValidate,
  Column,
  CreatedAt,
  DataType,
  Default,
  DeletedAt,
  HasMany,
  Model,
  PrimaryKey,
  Table,
  Unique,
  UpdatedAt,
} from 'sequelize-typescript';
import { Otp } from '@/database/models/otp.model.js';
import { UserSession } from '@/database/models/user-session.model.js';

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export interface UserAttributes {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_email_verified: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface UserCreationAttributes {
  id?: string;
  name: string;
  email: string;
  password_hash: string;
  role?: UserRole;
  is_email_verified?: boolean;
  deleted_at?: Date | null;
}

@Table({
  tableName: 'users',
  timestamps: true,
  paranoid: true,
  underscored: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  deletedAt: 'deleted_at',
})
export class User extends Model<UserAttributes, UserCreationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.STRING(100))
  declare name: string;

  @AllowNull(false)
  @Unique
  @Column(DataType.STRING(255))
  declare email: string;

  @AllowNull(false)
  @Column(DataType.STRING(255))
  declare password_hash: string;

  @AllowNull(false)
  @Default(UserRole.USER)
  @Column(DataType.ENUM(...Object.values(UserRole)))
  declare role: UserRole;

  @AllowNull(false)
  @Default(false)
  @Column(DataType.BOOLEAN)
  declare is_email_verified: boolean;

  @CreatedAt
  @AllowNull(false)
  @Column(DataType.DATE)
  declare created_at: Date;

  @UpdatedAt
  @AllowNull(false)
  @Column(DataType.DATE)
  declare updated_at: Date;

  @DeletedAt
  @AllowNull(true)
  @Column(DataType.DATE)
  declare deleted_at: Date | null;

  @HasMany(() => Otp, { foreignKey: 'user_id', as: 'otps' })
  declare otps?: Otp[];

  @HasMany(() => UserSession, { foreignKey: 'user_id', as: 'sessions' })
  declare sessions?: UserSession[];

  @BeforeValidate
  static normalizeEmail(instance: User): void {
    if (typeof instance.email === 'string') {
      instance.email = instance.email.trim().toLowerCase();
    }
  }
}
