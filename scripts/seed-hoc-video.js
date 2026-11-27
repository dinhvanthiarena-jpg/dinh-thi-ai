/**
 * Nạp 2 khoá video đầu tiên (các video ĐÃ công khai trên YouTube) vào /hoc-video.
 * Chạy lại nhiều lần không sao (upsert). Bài mới thêm bằng trang /admin/hoc-video.
 *
 *   source ~/nodevenv/dinh-thi-ai/20/bin/activate
 *   node scripts/seed-hoc-video.js
 */
require('dotenv').config();
const connectDB = require('../config/db');
const { VideoCourse, VideoLesson } = require('../models');

const KHOA = [
  {
    slug: 'kiem-tien-shopee-affiliate-a-z',
    title: 'Kiếm tiền Shopee Affiliate từ A đến Z',
    subtitle: 'Từ đăng ký, chọn sản phẩm, đăng bài đến rút hoa hồng — thầy Đinh Thi hướng dẫn từng bước cho người mới',
    description:
      'Khoá 100 bài, đi từ nền tảng, đăng ký tài khoản, hiểu đúng về hoa hồng, chọn ngách, kiếm hoa hồng với Facebook, video ngắn, Zalo, mùa sale, đo lường và mở rộng.\n' +
      '10 bài đầu xem miễn phí. Muốn xem tiếp, mời thầy ly cà phê 59.000đ để mở khoá cả khoá.',
    coverUrl: '/images/affiliate/slide-0-cover.png',
    emoji: '🛒',
    sortOrder: 1,
    bai: [
      [1, 'Shopee Affiliate là gì và vì sao đáng học', 'fd1t92QKvzA'],
      [2, 'Một đơn hàng tạo ra hoa hồng như thế nào', '1jqAqr0kxmo'],
      [3, 'Ai phù hợp làm Shopee Affiliate', 'M2KKTuk76Y8'],
      [4, 'Tư duy đúng: giới thiệu giúp người mua, không spam', 'VllB3WjBmT8'],
      [5, 'Những hiểu lầm phổ biến khiến người mới bỏ cuộc', 'CRq60FWlTlA'],
    ],
  },
  {
    slug: 'dung-claude-tu-a-den-z',
    title: 'Dùng Claude từ A đến Z cho người mới',
    subtitle: 'Học Claude và Claude Code từ con số 0: cài đặt, lệnh cơ bản, nhờ Claude làm việc và tự động làm video',
    description: '10 bài đầu xem miễn phí. Muốn xem tiếp, mời thầy ly cà phê 59.000đ để mở khoá cả khoá.',
    coverUrl: '',
    emoji: '🤖',
    sortOrder: 2,
    bai: [
      [1, 'Hướng dẫn dùng Claude từ A đến Z cho người mới 2026', 'KnvL1w-HmUE'],
      [2, 'Claude Code cho người mới: cài đặt, lệnh cơ bản, tự động làm video', 'ujofxVFr7Qc'],
    ],
  },
];

async function run() {
  await connectDB();
  for (const k of KHOA) {
    const { bai, ...data } = k;
    const [c, created] = await VideoCourse.findOrCreate({ where: { slug: data.slug }, defaults: data });
    console.log(created ? 'Tạo khoá' : 'Khoá đã có', c.slug);
    for (const [order, title, youtubeId] of bai) {
      const [l, moi] = await VideoLesson.findOrCreate({
        where: { VideoCourseId: c.id, order },
        defaults: { VideoCourseId: c.id, order, title, youtubeId },
      });
      if (!moi) await l.update({ title, youtubeId });
      console.log('  bài', order, moi ? 'mới' : 'cập nhật');
    }
  }
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
