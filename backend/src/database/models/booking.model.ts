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
import { Event } from '@/database/models/event.model.js';
import { User } from '@/database/models/user.model.js';

export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export interface BookingAttributes {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: string | number;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface BookingCreationAttributes {
  id?: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  status?: BookingStatus;
  booked_at: Date;
  cancelled_at?: Date | null;
}

@Table({
  tableName: 'bookings',
  timestamps: true,
  paranoid: false,
  underscored: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      name: 'bookings_user_id_idx',
      fields: ['user_id'],
    },
    {
      name: 'bookings_event_id_idx',
      fields: ['event_id'],
    },
    {
      name: 'bookings_status_idx',
      fields: ['status'],
    },
    {
      name: 'bookings_booked_at_idx',
      fields: ['booked_at'],
    },
  ],
})
export class Booking extends Model<BookingAttributes, BookingCreationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column(DataType.UUID)
  declare user_id: string;

  @ForeignKey(() => Event)
  @AllowNull(false)
  @Column(DataType.UUID)
  declare event_id: string;

  @AllowNull(false)
  @Column(DataType.INTEGER)
  declare tickets: number;

  @AllowNull(false)
  @Column(DataType.DECIMAL(10, 2))
  declare total_price: string | number;

  @AllowNull(false)
  @Default(BookingStatus.CONFIRMED)
  @Column(DataType.ENUM(...Object.values(BookingStatus)))
  declare status: BookingStatus;

  @AllowNull(false)
  @Column(DataType.DATE)
  declare booked_at: Date;

  @AllowNull(true)
  @Column(DataType.DATE)
  declare cancelled_at: Date | null;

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

  @BelongsTo(() => Event, { foreignKey: 'event_id', as: 'event' })
  declare event?: ReturnType<() => Event>;
}
