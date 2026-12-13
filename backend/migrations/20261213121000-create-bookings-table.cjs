'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bookings', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      event_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'events',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      tickets: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      total_price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('CONFIRMED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'CONFIRMED',
      },
      booked_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      cancelled_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });

    await queryInterface.addIndex('bookings', ['user_id'], {
      name: 'bookings_user_id_idx',
    });

    await queryInterface.addIndex('bookings', ['event_id'], {
      name: 'bookings_event_id_idx',
    });

    await queryInterface.addIndex('bookings', ['status'], {
      name: 'bookings_status_idx',
    });

    await queryInterface.addIndex('bookings', ['booked_at'], {
      name: 'bookings_booked_at_idx',
    });

    await queryInterface.sequelize.query(
      'ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tickets_positive_check" CHECK ("tickets" >= 1);',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "bookings" ADD CONSTRAINT "bookings_total_price_non_negative_check" CHECK ("total_price" >= 0);',
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('bookings');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_bookings_status";');
  },
};
