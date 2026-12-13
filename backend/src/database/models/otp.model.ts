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
} from 'sequelize-typescript';
import { User } from '@/database/models/user.model.js';

export enum OtpPurpose {
  REGISTER = 'REGISTER',
  PASSWORD_RESET = 'PASSWORD_RESET',
}

export interface OtpAttributes {
  id: string;
  user_id: string;
  code_hash: string;
  purpose: OtpPurpose;
  expires_at: Date;
  consumed_at: Date | null;
  created_at: Date;
}

export interface OtpCreationAttributes {
  id?: string;
  user_id: string;
  code_hash: string;
  purpose: OtpPurpose;
  expires_at: Date;
  consumed_at?: Date | null;
}

@Table({
  tableName: 'otps',
  timestamps: true,
  paranoid: false,
  underscored: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      name: 'otps_user_id_idx',
      fields: ['user_id'],
    },
    {
      name: 'otps_user_id_purpose_idx',
      fields: ['user_id', 'purpose'],
    },
  ],
})
export class Otp extends Model<OtpAttributes, OtpCreationAttributes> {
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
  declare code_hash: string;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(OtpPurpose)))
  declare purpose: OtpPurpose;

  @AllowNull(false)
  @Column(DataType.DATE)
  declare expires_at: Date;

  @AllowNull(true)
  @Column(DataType.DATE)
  declare consumed_at: Date | null;

  @CreatedAt
  @AllowNull(false)
  @Column(DataType.DATE)
  declare created_at: Date;

  @BelongsTo(() => User, { foreignKey: 'user_id', as: 'user' })
  declare user?: ReturnType<() => User>;
}
