import {
  AllowNull,
  Column,
  CreatedAt,
  DataType,
  Default,
  DeletedAt,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';

export enum EventCategory {
  CONCERT = 'CONCERT',
  CONFERENCE = 'CONFERENCE',
  SPORTS = 'SPORTS',
  THEATRE = 'THEATRE',
  WORKSHOP = 'WORKSHOP',
  FESTIVAL = 'FESTIVAL',
  OTHER = 'OTHER',
}

export interface EventAttributes {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: Date;
  end_date_time: Date;
  ticket_price: string | number;
  seats_available: number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface EventCreationAttributes {
  id?: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  start_date_time: Date;
  end_date_time: Date;
  ticket_price: number;
  seats_available: number;
  deleted_at?: Date | null;
}

@Table({
  tableName: 'events',
  timestamps: true,
  paranoid: true,
  underscored: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  deletedAt: 'deleted_at',
  indexes: [
    {
      name: 'events_event_code_unique_idx',
      unique: true,
      fields: ['event_code'],
    },
    {
      name: 'events_start_date_time_idx',
      fields: ['start_date_time'],
    },
    {
      name: 'events_category_idx',
      fields: ['category'],
    },
    {
      name: 'events_ticket_price_idx',
      fields: ['ticket_price'],
    },
  ],
})
export class Event extends Model<EventAttributes, EventCreationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.STRING(30))
  declare event_code: string;

  @AllowNull(false)
  @Column(DataType.STRING(150))
  declare name: string;

  @AllowNull(false)
  @Column(DataType.STRING(200))
  declare venue: string;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(EventCategory)))
  declare category: EventCategory;

  @AllowNull(false)
  @Column(DataType.DATE)
  declare start_date_time: Date;

  @AllowNull(false)
  @Column(DataType.DATE)
  declare end_date_time: Date;

  @AllowNull(false)
  @Column(DataType.DECIMAL(10, 2))
  declare ticket_price: string | number;

  @AllowNull(false)
  @Column(DataType.INTEGER)
  declare seats_available: number;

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
}
