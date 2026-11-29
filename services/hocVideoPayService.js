/**
 * Thu tiền khoá video: khách quét QR chuyển khoản → bấm "Tôi đã chuyển khoản" → Telegram nhắn thầy kèm nút
 * "✅ Đã nhận tiền – mở bài học" → thầy bấm là mở khoá cho khách (dùng lại cơ chế đơn trong WalletTransaction).
 */
const { WalletTransaction, VideoCourse, User } = require('../models');
const wallet = require('./walletService');
const telegram = require('./telegramService');
const museReg = require('./museRegistrationService');

const DA_BAO = 'khach-bao-da-chuyen';

async function baoDaChuyen(tx, user, course) {
  if (tx.status === 'paid') return { daMoRoi: true };
  if (tx.rawPayload === DA_BAO) return { daBao: true };
  const chat = await museReg.layAdminChat();
  if (!chat) return { loi: 'Chưa liên kết Telegram của thầy — nhắn Zalo 0977 317 988, thầy sẽ mở bài cho bạn ngay.' };
  await tx.update({ rawPayload: DA_BAO });
  const text =
    `💰 Khách báo ĐÃ CHUYỂN KHOẢN ${Number(tx.amount).toLocaleString('vi-VN')}đ\n` +
    `Khoá video: ${course.title}\n` +
    `Người chuyển: ${user.name} (${user.email || user.phone || '#' + user.id})\n` +
    `Nội dung chuyển khoản: ${tx.code}\n\n` +
    `Thầy kiểm tra tiền về rồi bấm nút bên dưới để mở bài học cho khách.`;
  await telegram.sendMessageWithButtons(chat, text, [
    [{ text: '✅ Đã nhận tiền – mở bài học', callback_data: `vd_paid:${tx.id}` }],
    [{ text: '❌ Chưa thấy tiền', callback_data: `vd_no:${tx.id}` }],
  ]);
  return { ok: true };
}

/** Thầy bấm "Đã nhận tiền" → mở khoá. Idempotent. */
async function xacNhanDaNhan(txId) {
  const tx = await WalletTransaction.findByPk(Number(txId));
  if (!tx || tx.relatedType !== 'VideoUnlock') return { loi: 'Không tìm thấy đơn này.' };
  const course = await VideoCourse.findByPk(tx.relatedId);
  const user = await User.findByPk(tx.UserId);
  if (tx.status === 'paid') return { daXuLyTruoc: true, tx, course, user };
  await wallet.ghiNhanNapVi(tx, { boi: 'telegram', bankAmount: tx.amount });
  return { ok: true, tx, course, user };
}

/** Thầy bấm "Chưa thấy tiền" → cho khách báo lại được. */
async function chuaThayTien(txId) {
  const tx = await WalletTransaction.findByPk(Number(txId));
  if (!tx || tx.relatedType !== 'VideoUnlock') return { loi: 'Không tìm thấy đơn này.' };
  if (tx.status === 'paid') return { daXuLyTruoc: true, tx };
  await tx.update({ rawPayload: '' });
  return { ok: true, tx };
}

module.exports = { baoDaChuyen, xacNhanDaNhan, chuaThayTien, DA_BAO };
