'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('events', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      event_code: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      venue: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },
      category: {
        type: Sequelize.ENUM(
          'CONCERT',
          'CONFERENCE',
          'SPORTS',
          'THEATRE',
          'WORKSHOP',
          'FESTIVAL',
          'OTHER',
        ),
        allowNull: false,
      },
      start_date_time: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      end_date_time: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      ticket_price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      seats_available: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('events', ['event_code'], {
      name: 'events_event_code_unique_idx',
      unique: true,
    });

    await queryInterface.addIndex('events', ['start_date_time'], {
      name: 'events_start_date_time_idx',
    });

    await queryInterface.addIndex('events', ['category'], {
      name: 'events_category_idx',
    });

    await queryInterface.addIndex('events', ['ticket_price'], {
      name: 'events_ticket_price_idx',
    });

    await queryInterface.sequelize.query(
      'ALTER TABLE "events" ADD CONSTRAINT "events_end_after_start_check" CHECK ("end_date_time" > "start_date_time");',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "events" ADD CONSTRAINT "events_ticket_price_non_negative_check" CHECK ("ticket_price" >= 0);',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "events" ADD CONSTRAINT "events_seats_available_non_negative_check" CHECK ("seats_available" >= 0);',
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('events');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_events_category";');
  },
};
