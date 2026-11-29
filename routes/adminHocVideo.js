// Quản trị khoá học video (/admin/hoc-video): tạo khoá, dán danh sách bài "số | tiêu đề | link YouTube".
const express = require('express');
const router = express.Router();
const slugify = require('slugify');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { VideoCourse, VideoLesson, VideoUnlock } = require('../models');

router.use(requireAuth, requireAdmin);
router.use((req, res, next) => {
  res.locals.layout = 'layouts/admin';
  next();
});

const an = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const back = (res, msg) => res.redirect('/admin/hoc-video' + (msg ? `?msg=${encodeURIComponent(msg)}` : ''));

/** Lấy mã video 11 ký tự từ link youtu.be / watch?v= / shorts / embed (hoặc chính mã đó). */
function layMaYoutube(s) {
  const t = String(s || '').trim();
  const m = t.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/) || t.match(/^([A-Za-z0-9_-]{11})$/);
  return m ? m[1] : null;
}

router.get('/', an(async (req, res) => {
  const courses = await VideoCourse.findAll({ order: [['sortOrder', 'ASC'], ['id', 'ASC']] });
  const dem = {};
  for (const c of courses) {
    dem[c.id] = {
      bai: await VideoLesson.count({ where: { VideoCourseId: c.id } }),
      mo: await VideoUnlock.count({ where: { VideoCourseId: c.id } }),
    };
  }
  res.render('admin/hoc-video', { title: 'Khoá học video', courses, dem, msg: String(req.query.msg || '').slice(0, 300) });
}));

router.post('/khoa', an(async (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) return back(res, 'Thiếu tên khoá');
  let slug = slugify(String(req.body.slug || title), { lower: true, strict: true });
  if (!slug) slug = `khoa-${Date.now().toString(36)}`;
  const data = {
    title,
    subtitle: String(req.body.subtitle || '').trim().slice(0, 250),
    description: String(req.body.description || '').trim(),
    coverUrl: String(req.body.coverUrl || '').trim().slice(0, 250),
    emoji: String(req.body.emoji || '🎬').trim().slice(0, 8) || '🎬',
    freeLessons: Math.max(0, (Number.isNaN(parseInt(req.body.freeLessons, 10)) ? 5 : parseInt(req.body.freeLessons, 10))),
    unlockPrice: Math.max(0, parseInt(req.body.unlockPrice, 10) || 59000),
    sortOrder: parseInt(req.body.sortOrder, 10) || 0,
  };
  const [c, created] = await VideoCourse.findOrCreate({ where: { slug }, defaults: { slug, ...data } });
  if (!created) await c.update(data);
  back(res, `${created ? 'Đã tạo' : 'Đã cập nhật'} khoá "${title}" (${slug})`);
}));

router.post('/khoa/:id/bai', an(async (req, res) => {
  const course = await VideoCourse.findByPk(req.params.id);
  if (!course) return back(res, 'Không thấy khoá');
  let ok = 0;
  const loi = [];
  for (const dong of String(req.body.danhSach || '').split(/\r?\n/)) {
    const d = dong.trim();
    if (!d) continue;
    const phan = d.split(/\s*\|\s*|\t/);
    if (phan.length < 3) { loi.push(d.slice(0, 40)); continue; }
    const order = parseInt(phan[0], 10);
    const youtubeId = layMaYoutube(phan[phan.length - 1]);
    const tieuDe = phan.slice(1, -1).join(' | ').trim();
    if (!order || !youtubeId || !tieuDe) { loi.push(d.slice(0, 40)); continue; }
    const [l, created] = await VideoLesson.findOrCreate({
      where: { VideoCourseId: course.id, order },
      defaults: { VideoCourseId: course.id, order, title: tieuDe.slice(0, 250), youtubeId },
    });
    if (!created) await l.update({ title: tieuDe.slice(0, 250), youtubeId, isPublished: true });
    ok += 1;
  }
  back(res, `Đã lưu ${ok} bài vào "${course.title}"` + (loi.length ? ` — bỏ qua ${loi.length} dòng sai: ${loi.join(' / ')}` : ''));
}));

router.post('/khoa/:id/an-hien', an(async (req, res) => {
  const c = await VideoCourse.findByPk(req.params.id);
  if (c) await c.update({ isPublished: !c.isPublished });
  back(res, c ? `${c.isPublished ? 'Đã hiện' : 'Đã ẩn'} khoá "${c.title}"` : 'Không thấy khoá');
}));

module.exports = router;
