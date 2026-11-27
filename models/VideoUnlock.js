const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

/** Người này đã "mời thầy ly cà phê" → được xem hết khoá video này. */
const VideoUnlock = sequelize.define(
  'VideoUnlock',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    VideoCourseId: { type: DataTypes.INTEGER, allowNull: false },
    amount: { type: DataTypes.INTEGER, defaultValue: 0 },
    WalletTransactionId: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    tableName: 'video_unlocks',
    indexes: [{ unique: true, fields: ['UserId', 'VideoCourseId'] }],
  }
);

module.exports = VideoUnlock;
