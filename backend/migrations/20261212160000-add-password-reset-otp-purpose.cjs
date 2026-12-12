'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TYPE "enum_otps_purpose" ADD VALUE IF NOT EXISTS \'PASSWORD_RESET\';',
    );
  },

  async down(queryInterface) {
    const [rows] = await queryInterface.sequelize.query(
      'SELECT COUNT(*)::int AS count FROM "otps" WHERE "purpose" = \'PASSWORD_RESET\';',
    );
    const count = rows[0]?.count ?? 0;
    if (count > 0) {
      throw new Error(
        'Cannot roll back enum_otps_purpose while PASSWORD_RESET rows exist in otps.',
      );
    }

    await queryInterface.sequelize.query(
      'ALTER TYPE "enum_otps_purpose" RENAME TO "enum_otps_purpose_old";',
    );
    await queryInterface.sequelize.query(
      'CREATE TYPE "enum_otps_purpose" AS ENUM(\'REGISTER\');',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "otps" ALTER COLUMN "purpose" TYPE "enum_otps_purpose" USING "purpose"::text::"enum_otps_purpose";',
    );
    await queryInterface.sequelize.query('DROP TYPE "enum_otps_purpose_old";');
  },
};
