// Cổng cho script đồng bộ: mỗi video vừa đăng YouTube xong thì đẩy thẳng vào /hoc-video.
//   POST /api/hoc-video/bai   Authorization: Bearer <AUTOPOST_API_TOKEN>
//   { "course": {"slug","title","subtitle","description","emoji","coverUrl","sortOrder"}  (tạo khoá nếu chưa có)
//     "bai": [ {"order":1,"title":"...","url":"https://youtu.be/xxxxxxxxxxx"} , ... ] }
const express = require('express');
const crypto = require('crypto');
const { VideoCourse, VideoLesson } = require('../models');

const router = express.Router();

function tokenOk(req) {
  const key = process.env.AUTOPOST_API_TOKEN || '';
  const gui = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!key || !gui || gui.length !== key.length) return false;
  return crypto.timingSafeEqual(Buffer.from(gui), Buffer.from(key));
}

function layMa(s) {
  const t = String(s || '').trim();
  const m = t.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/) || t.match(/^([A-Za-z0-9_-]{11})$/);
  return m ? m[1] : null;
}

router.post('/bai', async (req, res) => {
  if (!tokenOk(req)) return res.status(401).json({ error: 'Sai mã xác thực' });
  try {
    const b = req.body || {};
    const c = b.course || {};
    if (!c.slug) return res.status(400).json({ error: 'Thiếu course.slug' });
    let course = await VideoCourse.findOne({ where: { slug: String(c.slug) } });
    if (!course) {
      if (!c.title) return res.status(400).json({ error: 'Khoá chưa có, cần course.title để tạo' });
      course = await VideoCourse.create({
        slug: String(c.slug), title: String(c.title).slice(0, 250), subtitle: String(c.subtitle || '').slice(0, 250),
        description: String(c.description || ''), coverUrl: String(c.coverUrl || ''), emoji: String(c.emoji || '🎬').slice(0, 8),
        sortOrder: parseInt(c.sortOrder, 10) || 0,
        freeLessons: Number.isNaN(parseInt(c.freeLessons, 10)) ? 5 : parseInt(c.freeLessons, 10),
        unlockPrice: Number.isNaN(parseInt(c.unlockPrice, 10)) ? 59000 : parseInt(c.unlockPrice, 10),
      });
    } else {
      // Cap nhat khoa da co: chi doi cac truong duoc gui kem.
      const capNhat = {};
      if (c.title) capNhat.title = String(c.title).slice(0, 250);
      if (c.subtitle !== undefined) capNhat.subtitle = String(c.subtitle).slice(0, 250);
      if (c.description !== undefined) capNhat.description = String(c.description);
      if (c.coverUrl) capNhat.coverUrl = String(c.coverUrl).slice(0, 250);
      if (c.emoji) capNhat.emoji = String(c.emoji).slice(0, 8);
      if (c.freeLessons !== undefined && !Number.isNaN(parseInt(c.freeLessons, 10))) capNhat.freeLessons = Math.max(0, parseInt(c.freeLessons, 10));
      if (c.unlockPrice !== undefined && !Number.isNaN(parseInt(c.unlockPrice, 10))) capNhat.unlockPrice = Math.max(0, parseInt(c.unlockPrice, 10));
      if (c.sortOrder !== undefined && !Number.isNaN(parseInt(c.sortOrder, 10))) capNhat.sortOrder = parseInt(c.sortOrder, 10);
      if (Object.keys(capNhat).length) await course.update(capNhat);
    }
    let ok = 0;
    const loi = [];
    for (const x of Array.isArray(b.bai) ? b.bai.slice(0, 200) : []) {
      const order = parseInt(x.order, 10);
      const youtubeId = layMa(x.url);
      const title = String(x.title || '').trim().slice(0, 250);
      if (!order || !youtubeId || !title) { loi.push(x.order); continue; }
      const [l, created] = await VideoLesson.findOrCreate({
        where: { VideoCourseId: course.id, order },
        defaults: { VideoCourseId: course.id, order, title, youtubeId },
      });
      if (!created) await l.update({ title, youtubeId, isPublished: true });
      ok += 1;
    }
    res.json({ ok, loi, course: course.slug });
  } catch (e) {
    console.error('[hoc-video/api]', e.message);
    res.status(500).json({ error: 'Lỗi máy chủ' });
  }
});

module.exports = router;
