import {
  AllowNull,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { User } from '@/database/models/user.model.js';

export interface UserSessionAttributes {
  id: string;
  user_id: string;
  refresh_token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface UserSessionCreationAttributes {
  id?: string;
  user_id: string;
  refresh_token_hash: string;
  expires_at: Date;
  revoked_at?: Date | null;
}

@Table({
  tableName: 'user_sessions',
  timestamps: true,
  paranoid: false,
  underscored: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      name: 'user_sessions_user_id_idx',
      fields: ['user_id'],
    },
    {
      name: 'user_sessions_active_user_unique_idx',
      unique: true,
      fields: ['user_id'],
      where: {
        revoked_at: null,
      },
    },
  ],
})
export class UserSession extends Model<
  UserSessionAttributes,
  UserSessionCreationAttributes
> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column(DataType.UUID)
  declare user_id: string;

  @AllowNull(false)
  @Column(DataType.STRING(255))
  declare refresh_token_hash: string;

  @AllowNull(false)
  @Column(DataType.DATE)
  declare expires_at: Date;

  @AllowNull(true)
  @Column(DataType.DATE)
  declare revoked_at: Date | null;

  @CreatedAt
  @AllowNull(false)
  @Column(DataType.DATE)
  declare created_at: Date;

  @UpdatedAt
  @AllowNull(false)
  @Column(DataType.DATE)
  declare updated_at: Date;

  @BelongsTo(() => User, { foreignKey: 'user_id', as: 'user' })
  declare user?: ReturnType<() => User>;
}
