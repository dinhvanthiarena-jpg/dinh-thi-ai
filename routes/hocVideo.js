// Khoá học video: video nằm trên YouTube nhưng phát ngay trên web, nhẹ vì chỉ nạp khung phát khi người xem bấm.
//  - Bài 1..freeLessons: xem tự do (không cần đăng nhập).
//  - Bài sau đó: phải đăng nhập + "mời thầy ly cà phê" (mặc định 59.000đ/khoá) — thu qua QR/ví có sẵn.
//  - Mã video YouTube KHÔNG nằm trong HTML trang; chỉ trả về qua /api/phat sau khi kiểm quyền xem.
const express = require('express');
const { Op } = require('sequelize');
const rateLimit = require('express-rate-limit');
const { VideoCourse, VideoLesson, VideoUnlock, WalletTransaction } = require('../models');
const hocVideoPay = require('../services/hocVideoPayService');
const wallet = require('../services/walletService');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const phatLimiter = rateLimit({ windowMs: 60 * 1000, max: 60 });
const moKhoaLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

const an = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function daMoKhoa(user, course) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const u = await VideoUnlock.findOne({ where: { UserId: user.id, VideoCourseId: course.id } });
  return Boolean(u);
}

router.get('/', an(async (req, res) => {
  const courses = await VideoCourse.findAll({
    where: { isPublished: true },
    order: [['sortOrder', 'ASC'], ['id', 'ASC']],
    include: [{ model: VideoLesson, as: 'lessons', attributes: ['id'], where: { isPublished: true }, required: false }],
  });
  res.render('hoc-video/index', {
    title: 'Khoá học video — Đinh Thi Ai',
    description: 'Học qua video ngay trên web: 5 bài đầu xem miễn phí, muốn xem tiếp chuyển khoản 59.000đ.',
    courses,
  });
}));

// Bản code đang chạy trên server (để kiểm tra việc tự cập nhật từ GitHub).
router.get('/api/phien-ban', (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const fs = require('fs');
    const path = require('path');
    const git = path.join(__dirname, '..', '.git');
    const head = fs.readFileSync(path.join(git, 'HEAD'), 'utf8').trim();
    const ref = head.startsWith('ref: ') ? fs.readFileSync(path.join(git, head.slice(5)), 'utf8').trim() : head;
    res.json({ commit: ref.slice(0, 8) });
  } catch (e) {
    res.json({ commit: 'khong-ro' });
  }
});

// Khung phát: chỉ trả mã video khi đủ quyền. Không cache.
router.get('/api/phat/:lessonId', phatLimiter, an(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const lesson = await VideoLesson.findOne({ where: { id: Number(req.params.lessonId) || 0, isPublished: true } });
  if (!lesson) return res.status(404).json({ error: 'Không tìm thấy bài' });
  const course = await VideoCourse.findByPk(lesson.VideoCourseId);
  if (!course || !course.isPublished) return res.status(404).json({ error: 'Không tìm thấy khoá' });
  // "Bài miễn phí" tính theo THỨ TỰ trong số bài đang có (không theo số bài), để khoá có số bài thưa vẫn công bằng.
  const thuTu = (await VideoLesson.count({ where: { VideoCourseId: course.id, isPublished: true, order: { [Op.lte]: lesson.order } } }));
  if (thuTu > course.freeLessons) {
    const user = res.locals.currentUser;
    if (!user) return res.status(401).json({ error: 'Cần đăng nhập', dangNhap: `/auth/login?next=/hoc-video/${course.slug}?bai=${lesson.order}` });
    if (!(await daMoKhoa(user, course))) return res.status(402).json({ error: 'Cần chuyển khoản để xem tiếp', moKhoa: `/hoc-video/${course.slug}` });
  }
  res.json({ id: lesson.youtubeId });
}));

router.get('/:slug', an(async (req, res, next) => {
  const course = await VideoCourse.findOne({ where: { slug: req.params.slug, isPublished: true } });
  if (!course) return next();
  const lessons = await VideoLesson.findAll({
    where: { VideoCourseId: course.id, isPublished: true },
    attributes: ['id', 'order', 'title'], // KHÔNG lấy youtubeId ra view
    order: [['order', 'ASC']],
  });
  lessons.forEach((l, i) => { l.dataValues.thuTu = i + 1; }); // thứ tự thực trong khoá (1,2,3…)
  const user = res.locals.currentUser;
  const mo = await daMoKhoa(user, course);
  const wanted = parseInt(req.query.bai, 10);
  const current = lessons.find((l) => l.order === wanted) || lessons[0] || null;
  res.render('hoc-video/course', {
    title: `${course.title} — Khoá học video`,
    description: course.subtitle || course.description || course.title,
    course,
    lessons,
    current,
    mo,
    soDu: user ? wallet.soDu(user) : 0,
    sanSang: wallet.sanSangNhanTien(),
  });
}));

// "Mời thầy ly cà phê" bằng QR chuyển khoản (dùng lại trang /vi/nap/:code + SePay tự đối soát).
router.post('/:slug/mo-khoa', moKhoaLimiter, requireAuth, an(async (req, res, next) => {
  const course = await VideoCourse.findOne({ where: { slug: req.params.slug, isPublished: true } });
  if (!course) return next();
  if (await daMoKhoa(req.user, course)) return res.redirect(`/hoc-video/${course.slug}`);
  if (!wallet.sanSangNhanTien()) {
    req.flash('error', 'Chưa cấu hình tài khoản nhận tiền.');
    return res.redirect(`/hoc-video/${course.slug}`);
  }
  const tx = await wallet.taoDonMoKhoaVideo(req.user.id, course);
  res.redirect(`/hoc-video/don/${tx.code}`);
}));

// Trang đơn: QR + nút "Tôi đã chuyển khoản" (báo Telegram cho thầy) + tự mở khi thầy xác nhận.
async function layDon(req) {
  const tx = await WalletTransaction.findOne({ where: { code: String(req.params.code || ''), UserId: req.user.id, relatedType: 'VideoUnlock' } });
  return tx;
}
router.get('/don/:code', requireAuth, an(async (req, res, next) => {
  const tx = await layDon(req);
  if (!tx) return next();
  const course = await VideoCourse.findByPk(tx.relatedId);
  res.render('hoc-video/don', {
    title: 'Chuyển khoản mở khoá học',
    tx, course,
    qr: wallet.anhQR(tx),
    ck: wallet.thongTinChuyenKhoan(tx),
    daBao: tx.rawPayload === hocVideoPay.DA_BAO,
    daTra: tx.status === 'paid',
  });
}));
router.get('/don/:code/trang-thai', requireAuth, an(async (req, res) => {
  const tx = await layDon(req);
  res.set('Cache-Control', 'no-store');
  if (!tx) return res.status(404).json({});
  res.json({ status: tx.status });
}));
router.post('/don/:code/da-chuyen', moKhoaLimiter, requireAuth, an(async (req, res) => {
  const tx = await layDon(req);
  if (!tx) return res.status(404).json({ loi: 'Không tìm thấy đơn.' });
  const course = await VideoCourse.findByPk(tx.relatedId);
  const kq = await hocVideoPay.baoDaChuyen(tx, req.user, course);
  res.json(kq.loi ? { loi: kq.loi } : { ok: true });
}));

router.post('/:slug/mo-khoa/vi', moKhoaLimiter, requireAuth, an(async (req, res, next) => {
  const course = await VideoCourse.findOne({ where: { slug: req.params.slug, isPublished: true } });
  if (!course) return next();
  try {
    await wallet.moKhoaVideoBangVi(req.user, course);
    req.flash('success', 'Cảm ơn bạn! Đã mở khoá toàn bộ khoá học.');
  } catch (err) {
    req.flash('error', err.message);
  }
  res.redirect(`/hoc-video/${course.slug}`);
}));

module.exports = router;
