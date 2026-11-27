const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

/** 1 bài = 1 video YouTube. Chỉ lưu mã video (11 ký tự), KHÔNG lưu đường dẫn. */
const VideoLesson = sequelize.define(
  'VideoLesson',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    VideoCourseId: { type: DataTypes.INTEGER, allowNull: false },
    order: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING, allowNull: false },
    youtubeId: { type: DataTypes.STRING(20), allowNull: false },
    channel: { type: DataTypes.STRING, defaultValue: '' },
    isPublished: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  {
    tableName: 'video_lessons',
    indexes: [{ unique: true, fields: ['VideoCourseId', 'order'] }],
  }
);

module.exports = VideoLesson;
