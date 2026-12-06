'use strict';
/**
 * ĐOẠT XÁ · HIẾN THÂN · TRÙNG SINH · LỤC ĐẠO LUÂN HỒI — lệnh tiền tố (?/!) vì bot đã chạm trần 100 lệnh slash của Discord.
 * Lệnh chỉ phân tích đối số rồi gọi game/soulLifecycle.js và giao diện ui/templates/soul.js — không chứa logic gameplay.
 */
const { defineCommand } = require('./framework');
const L = require('../game/soulLifecycle');
const Soul = require('../game/soul');
const Q = require('../game/soulQuest');
const Body = require('../game/soulBody');
const TPL = require('../ui/templates/soul');
const SV = require('../ui/soulViews');   // đăng ký nút tĩnh `soul|…`
const { isAdminApprover } = require('./framework');

const words = (ctx) => (ctx.message ? ctx.message.content.trim().split(/\s+/).slice(1) : String((ctx.args && ctx.args.hanhdong) || '').trim().split(/\s+/).filter(Boolean));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const OPT = [{ name: 'hanhdong', type: 'string', required: false, description: 'Hành động (bỏ trống = xem)' }];
const uidOf = (ctx) => String(ctx.user.id);
const mentionOf = (ctx, ws) => { const m = ctx.message && ctx.message.mentions && ctx.message.mentions.users && ctx.message.mentions.users.first && ctx.message.mentions.users.first(); if (m) return String(m.id); const d = ws.find((w) => /^\d{15,}$/.test(w)); return d || null; };
const bodyIdFrom = (uid, arg) => {
  if (!arg) return null; if (/^\d{1,3}$/.test(arg)) { const c = L.catalog(uid); if (!c.ok) return null; const it = c.items[Number(arg) - 1]; return it ? it.body.body_id : null; }
  return /^(npc|imp|nat):/.test(arg) || /^imp_/.test(arg) ? arg : `npc:${arg}`;
};
const guardMt = (ctx) => { if (require('../game/maintenance').isOn()) { ctx.send('🛠️ Bot đang bảo trì — chưa thể thao tác Linh Hồn (dữ liệu không mất).'); return true; } return false; };

defineCommand({
  name: 'doatxa', description: 'Đoạt Xá: ?doatxa [xem|timthan|danhmuc|chitiet <số>|batdau <số>|tieptuc|hientrang|lichsu|trove|thichnghi|huy|mo|dong|doat @người|doat xacnhan|tuchoi]', needsCultivator: true, prefixOnly: true, options: OPT,
  async run(ctx) {
    const ws = words(ctx); const sub = norm(ws[0] || 'xem'); const uid = uidOf(ctx);
    if (sub === 'xem' || sub === 'hoso') { const ov = L.overview(uid); return ctx.send(ov.ok ? TPL.profileView(uid, ov) : ov.msg); }
    if (sub === 'timthan' || sub === 'danhmuc') { const c = L.catalog(uid, { all: sub === 'danhmuc' }); if (!c.ok) return ctx.send(c.msg); return ctx.send(TPL.catalogView(uid, c, 0)); }
    if (sub === 'chitiet') { const id = bodyIdFrom(uid, ws[1]); if (!id) return ctx.send('❌ Dùng `?doatxa chitiet <số thứ tự trong ?doatxa timthan>`.'); const pv = L.previewBody(uid, id); return ctx.send(pv.ok ? TPL.previewView(uid, pv) : pv.msg); }
    if (guardMt(ctx)) return null;
    if (sub === 'batdau') {
      if (norm(ws[1]) === 'xacnhan') { const r = L.confirmFusion(uid); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
      const id = bodyIdFrom(uid, ws[1]); if (!id) return ctx.send('❌ Dùng `?doatxa batdau <số thứ tự>` (xem `?doatxa timthan`) hoặc `?doatxa batdau xacnhan` ở bước Dung Hợp.');
      const r = L.startPossession(uid, id); if (!r.ok) return ctx.send(r.msg); return ctx.send(SV.questScreen(uid, r.msg));
    }
    if (sub === 'tieptuc') { const r = L.continueQuest(uid); if (!r.ok && !r.eval && !r.quest) return ctx.send(r.msg); return ctx.send(SV.questScreen(uid, r.msg)); }
    if (sub === 'hientrang') return ctx.send(SV.questScreen(uid));
    if (sub === 'lichsu') return ctx.send({ embeds: [TPL.historyEmbed(Soul.historyOf(uid, 12))] });
    if (sub === 'trove') { const r = L.returnNative(uid); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
    if (sub === 'thichnghi') { const r = L.finishAdaptation(uid); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
    if (sub === 'huy') { const r = L.cancelQuest(uid); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
    // ---- Đoạt Xá người chơi (chỉ người ĐÃ MỞ mới bị đoạt được)
    const PL = require('../game/soulPlunder');
    if (sub === 'mo' || sub === 'dong') { const r = PL.setOpen(uid, sub === 'mo'); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
    if (sub === 'tuchoi') { const r = PL.refuse(uid, ws.find((w, i) => i > 0 && /^pl_/.test(w)) || null); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
    if (sub === 'doat') {
      if (norm(ws[1]) === 'xacnhan') { const r = PL.confirmPlunder(uid); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
      const t = mentionOf(ctx, ws.slice(1)); if (!t) return ctx.send('❌ Dùng `?doatxa doat @người` (người đó phải đã `?doatxa mo`), rồi `?doatxa tieptuc` qua Thí Luyện/Cộng Hưởng, cuối cùng `?doatxa doat xacnhan`.');
      const r = PL.startPlunder(uid, t); if (!r.ok) return ctx.send(r.msg); return ctx.send(SV.questScreen(uid, r.msg));
    }
    return ctx.send('❓ Hành động: `xem` · `timthan` · `danhmuc` · `chitiet <số>` · `batdau <số>` · `tieptuc` · `hientrang` · `lichsu` · `trove` · `thichnghi` · `huy` · Đoạt người chơi: `mo` · `dong` · `doat @người` · `doat xacnhan` · `tuchoi`');
  },
});

defineCommand({
  name: 'hienthan', description: 'Hiến thân (bản chụp thân thể): ?hienthan [taoloi @người|xacnhan <mã>|xemloi|chapnhan <mã>|tuchoi <mã>|huy <mã>]', needsCultivator: true, prefixOnly: true, options: OPT,
  async run(ctx) {
    const ws = words(ctx); const sub = norm(ws[0] || 'xemloi'); const uid = uidOf(ctx);
    if (sub !== 'xemloi' && guardMt(ctx)) return null;
    const offerArg = () => ws.find((w, i) => i > 0 && /^of_/.test(w));
    if (sub === 'taoloi') {
      const t = mentionOf(ctx, ws.slice(1)); if (!t) return ctx.send('❌ Dùng `?hienthan taoloi @người_nhận`.');
      const r = L.createOffer(uid, t); if (!r.ok) return ctx.send(r.msg);
      const v = L.viewOffer(uid, r.offer_id); return ctx.send({ ...TPL.offerView(uid, v, 'source'), content: r.msg });
    }
    if (sub === 'xacnhan') { const id = offerArg(); if (!id) return ctx.send('❌ Dùng `?hienthan xacnhan <mã lời mời>`.'); const r = L.confirmOffer(uid, id); return ctx.send(r.msg); }
    if (sub === 'xemloi') {
      const list = L.offersOf(uid); const one = offerArg();
      if (one) { const v = L.viewOffer(uid, one); if (!v.ok) return ctx.send(v.msg); return ctx.send(TPL.offerView(uid, v, v.offer.target_user_id === uid ? 'target' : 'source')); }
      if (!list.length) return ctx.send('📭 Bạn không có lời mời hiến thân nào đang mở.');
      const v = L.viewOffer(uid, list[0].offer_id); return ctx.send({ ...TPL.offerView(uid, v, list[0].target_user_id === uid ? 'target' : 'source'), content: list.length > 1 ? `📬 Bạn có ${list.length} lời mời — đang hiện lời mới nhất. Xem mã khác: \`?hienthan xemloi <mã>\`.` : '' });
    }
    if (sub === 'chapnhan') { const id = offerArg() || (L.offersOf(uid).find((o) => o.target_user_id === uid && o.status === 'open') || {}).offer_id; if (!id) return ctx.send('❌ Không có lời mời nào để chấp nhận.'); const r = L.acceptOffer(uid, id); return ctx.send(r.ok ? SV.questScreen(uid, r.msg) : r.msg); }
    if (sub === 'tuchoi') { const id = offerArg() || (L.offersOf(uid).find((o) => o.target_user_id === uid) || {}).offer_id; if (!id) return ctx.send('❌ Không có lời mời nào.'); return ctx.send(L.declineOffer(uid, id).msg); }
    if (sub === 'huy') { const id = offerArg() || (L.offersOf(uid).find((o) => o.source_user_id === uid) || {}).offer_id; if (!id) return ctx.send('❌ Không có lời mời nào của bạn.'); return ctx.send(L.cancelOffer(uid, id).msg); }
    return ctx.send('❓ Hành động: `taoloi @người` · `xacnhan <mã>` · `xemloi` · `chapnhan` · `tuchoi` · `huy`');
  },
});

defineCommand({
  name: 'trungsinh', description: 'Trùng Sinh: ?trungsinh [xem|batdau|vanTam <mã>|disan|xacnhan <số>|lichsu]', needsCultivator: true, prefixOnly: true, options: OPT,
  async run(ctx) {
    const ws = words(ctx); const sub = norm(ws[0] || 'xem'); const uid = uidOf(ctx);
    if (sub === 'xem') { const st = L.rebirthStatus(uid); if (!st.ok) return ctx.send(st.msg); return ctx.send(TPL.rebirthView(uid, st, L.overview(uid))); }
    if (sub === 'disan') { const lg = L.legacyOf(uid); const CFG = Soul.CFG; const have = lg.filter((x) => x.legacy_type === 'perk').map((x) => `• **${(CFG.PERKS[x.data.perk] || { name: x.data.perk }).name}** (chu kỳ ${x.cycle})`);
      return ctx.send(`🎁 **Di Sản đã khắc:**\n${have.join('\n') || '_Chưa có_'}\n\n**Có thể chọn khi Vấn Tâm:**\n${Object.entries(CFG.PERKS).map(([k, p]) => `• \`${k}\` — **${p.name}**: ${p.desc}`).join('\n')}\n_Tối đa ${CFG.LEGACY_MAX_PERKS} Di Sản có hiệu lực cùng lúc._`); }
    if (sub === 'lichsu') { const ov = L.overview(uid); if (!ov.ok) return ctx.send(ov.msg); const recs = L.legacyOf(uid).filter((x) => x.legacy_type === 'record'); return ctx.send(`📚 **Các chu kỳ nhân sinh** (đã Trùng Sinh ${ov.profile.rebirth_count} lần)\n${recs.length ? recs.map((x) => `• ${TPL.recordView(x.data)}${x.data.chosen ? ` → **${x.data.chosen.tc}**` : ''}`).join('\n') : '_Chưa có chu kỳ nào._'}`.slice(0, 1950)); }
    if (guardMt(ctx)) return null;
    if (sub === 'batdau') { const r = L.startRebirth(uid); if (!r.ok) return ctx.send(r.msg); return ctx.send(SV.questScreen(uid, r.msg)); }
    if (sub === 'vantam') { const r = L.chooseVanTam(uid, ws[1]); return ctx.send(r.msg); }
    if (sub === 'xacnhan') { const r = L.confirmRebirth(uid, Number(ws[1])); return ctx.send(TPL.resultView(uid, r.msg, r.ok)); }
    if (sub === 'tieptuc') { const r = L.continueQuest(uid); if (!r.ok && !r.eval && !r.quest) return ctx.send(r.msg); return ctx.send(SV.questScreen(uid, r.msg)); }
    return ctx.send('❓ Hành động: `xem` · `batdau` · `tieptuc` · `vanTam <mã>` · `disan` · `xacnhan <số>` · `lichsu`');
  },
});

defineCommand({
  name: 'lucdaoluanhoi', description: 'Bảng Lục Đạo Luân Hồi: tiến trình, Nghiệp Quả, Di Sản, trạng thái Linh Hồn, lịch sử Trùng Sinh', needsCultivator: true, prefixOnly: true, options: OPT,
  async run(ctx) {
    const uid = uidOf(ctx); const ov = L.overview(uid); if (!ov.ok) return ctx.send(ov.msg);
    return ctx.send(TPL.lucDaoView(uid, ov, L.rebirthStatus(uid), L.legacyOf(uid)));
  },
});

defineCommand({
  name: 'soul', description: 'Admin Linh Hồn: ?soul bat|tat|xem [ID]|cauhinh <khoá> <giá trị>|giaiphong <mã thân thể>|dongbo|quet', needsCultivator: false, prefixOnly: true, admin: true, options: OPT,
  async run(ctx) {
    const ws = words(ctx); const sub = norm(ws[0] || 'xem'); const S = require('../game/settings'); const D = require('../db');
    if (!isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin.');
    if (sub === 'bat' || sub === 'tat') { S.set('soul', sub === 'bat' ? 'on' : 'off'); return ctx.send(`🔮 Hệ thống Linh Hồn: **${sub === 'bat' ? 'BẬT' : 'TẮT'}** (người chưa dùng không bị ảnh hưởng; dữ liệu không mất).`); }
    if (sub === 'dongbo') { const r = Body.syncCatalog(); return ctx.send(`🔄 Đồng bộ danh mục thân thể NPC: ${r.total} mẫu, thêm mới ${r.added}.`); }
    if (sub === 'hoantac') { const id = ws.find((w, i) => i > 0 && /^pl_/.test(w)); if (!id) return ctx.send('❌ Dùng `?soul hoantac <mã pl_…>` (xem `?soul doatlog`).'); const r = require('../game/soulPlunder').revert(id, ctx.user.id); return ctx.send(r.msg); }
    if (sub === 'doatlog') {
      const t = (ws[1] || '').replace(/[<@!>]/g, ''); const rows = t ? require('../game/soulPlunder').recentOf(t, 10) : D.all('SELECT * FROM soul_plunders ORDER BY created_at DESC LIMIT 10');
      return ctx.send(rows.length ? `🗡️ **Đoạt Xá người chơi gần đây:**\n${rows.map((r) => `\`${r.plunder_id}\` · <@${r.attacker_id}> → <@${r.victim_id}> · **${r.status}** · <t:${Math.floor(r.created_at)}:R>`).join('\n')}` : '📭 Chưa có lần nào.');
    }
    if (sub === 'quet') { const r = L.sweep(); return ctx.send(`🧹 Dọn dẹp: lời mời hết hạn ${r.offers} · nhiệm vụ hết hạn ${r.quests} · thân thể trả kho ${r.bodies} · sửa hồ sơ ${r.repaired} · lỗi ${r.errors}`); }
    if (sub === 'cauhinh') {
      const key = norm(ws[1]); const map = { unlock: 'soul_unlock_realm', rebirth: 'soul_rebirth_realm' }; const k = map[key]; const v = Number(ws[2]);
      if (!k) return ctx.send(`⚙️ Khoá: \`unlock\` (hiện ${Soul.unlockRealm()}) · \`rebirth\` (hiện ${Soul.rebirthRealm()}) — cảnh giới tối thiểu. Ví dụ \`?soul cauhinh unlock 3\`. Các hệ số khác sửa ở data/soulConfig2284.js.`);
      if (!Number.isInteger(v) || v < 0 || v > 40) return ctx.send('❌ Giá trị phải là số nguyên 0–40.'); S.set(k, String(v)); return ctx.send(`⚙️ ${k} = **${v}**`);
    }
    if (sub === 'giaiphong') { const id = ws[1]; if (!id) return ctx.send('❌ Dùng `?soul giaiphong <mã thân thể>`.'); const b = Body.rowOf(id); if (!b) return ctx.send('❌ Không thấy thân thể.'); const used = D.get("SELECT user_id FROM soul_quests WHERE quest_state = 'active' AND progress_json LIKE ?", `%${b.body_id}%`) || D.get('SELECT user_id FROM soul_profiles WHERE current_body_id = ?', b.body_id);
      if (used && b.body_type !== 'npc') return ctx.send(`⛔ Thân thể đang được <@${used.user_id}> dùng — không giải phóng.`); if (used && D.get("SELECT 1 FROM soul_quests WHERE quest_state = 'active' AND progress_json LIKE ?", `%${b.body_id}%`)) return ctx.send(`⛔ Đang có nhiệm vụ của <@${used.user_id}> giữ chỗ — hãy để họ huỷ.`); return ctx.send(Body.release(b.body_id) ? '✅ Đã trả thân thể về kho.' : 'ℹ️ Thân thể không cần giải phóng.'); }
    if (sub === 'xem') {
      const id = ws.find((w) => /^\d{15,}$/.test(w)) || ctx.user.id; const ov = L.overview(id); if (!ov.ok) return ctx.send(ov.msg);
      return ctx.send(`🔮 <@${id}> · ${ov.bodyBrief} (${ov.isNative ? 'thân gốc' : 'thân mượn'}) · ổn định ${Math.floor(ov.stability)} · tương thích ${ov.compat == null ? '—' : ov.compat} · trần ${ov.capRealm == null ? '—' : ov.capRealm} · Đoạt Xá ${ov.profile.possession_count} · Trùng Sinh ${ov.profile.rebirth_count}${ov.quest ? ` · nhiệm vụ ${ov.quest.quest_type}/${ov.quest.quest_stage}` : ''}`);
    }
    return ctx.send(`🔮 Linh Hồn: **${Soul.enabled() ? 'BẬT' : 'TẮT'}** · mở khoá Đoạt Xá ${Soul.unlockRealm()} · Trùng Sinh ${Soul.rebirthRealm()}\nLệnh: \`bat\` · \`tat\` · \`xem [ID]\` · \`cauhinh\` · \`giaiphong\` · \`dongbo\` · \`quet\` · \`doatlog [ID]\` · \`hoantac <mã pl_…>\``);
  },
});
