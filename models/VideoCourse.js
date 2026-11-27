const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

/**
 * Khoá học dạng chuỗi video YouTube phát ngay trên web (/hoc-video).
 * Bài 1..freeLessons xem tự do; từ bài kế tiếp phải "mời thầy ly cà phê"
 * (unlockPrice) rồi mới xem tiếp.
 */
const VideoCourse = sequelize.define(
  'VideoCourse',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
    title: { type: DataTypes.STRING, allowNull: false },
    subtitle: { type: DataTypes.STRING, defaultValue: '' },
    description: { type: DataTypes.TEXT },
    coverUrl: { type: DataTypes.STRING, defaultValue: '' },
    emoji: { type: DataTypes.STRING, defaultValue: '🎬' },
    freeLessons: { type: DataTypes.INTEGER, defaultValue: 10 },
    unlockPrice: { type: DataTypes.INTEGER, defaultValue: 59000 },
    sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
    isPublished: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'video_courses' }
);

module.exports = VideoCourse;
