'use strict';
/**
 * COMPATIBILITY ENGINE — độ tương thích Linh Hồn ↔ Thân Thể (0–100). Thuần hàm, KHÔNG chạm DB, KHÔNG số cứng trong logic:
 * mọi trọng số lấy từ data/soulConfig2284.js (CFG.COMPAT). Giao diện chỉ hiển thị kết quả, không tự tính.
 * Thành phần: cảnh giới · chủng tộc · huyết mạch · thể chất · ổn định linh hồn · thuộc tính. Tổng tối đa = tổng trọng số (=100).
 * Trần cảnh giới hiệu lực = cảnh giới thân thể + floor(điểm / capPerScore). Không bao giờ tự nâng/hạ cảnh giới thật của người chơi.
 */
const CFG = require('../data/soulConfig2284');
const K = require('./constants');
const RACE = require('../data/race21');

const W = CFG.COMPAT;
const TC_NAMES = K.THE_CHAT.map((t) => t.name);
const tcIdx = (n) => Math.max(0, TC_NAMES.indexOf(n));
const r1 = (x) => Math.round(x * 10) / 10;
const realmName = (i) => { try { return K.REALMS[i].name; } catch (_) { return `bậc ${i}`; } };

/**
 * @param soul  { realm_index, race:{race_id,bloodline_id}|null, tc:{name}, stability(0..100), elements:string }
 * @param body  { realm_index, race:{race_id,bloodline_id}|null, tc:{name}, tags:[] }  (bản chụp thân thể)
 */
function score(soul, body) {
  const parts = []; const add = (key, name, got, max, note) => parts.push({ key, name, got: r1(Math.max(0, Math.min(max, got))), max, note });
  // 1) Cảnh giới: thân thể thấp hơn Linh Hồn ⇒ trừ theo chênh lệch (thân thể cao hơn = đủ chỗ chứa)
  const gap = Math.max(0, (soul.realm_index || 0) - (body.realm_index || 0));
  add('realm', 'Cảnh giới', W.realm - gap * W.realmGapStep, W.realm, gap ? `Linh Hồn cao hơn thân thể ${gap} bậc` : 'Thân thể chứa nổi');
  // 2) Chủng tộc
  const sr = soul.race && soul.race.race_id, br = body.race && body.race.race_id;
  const raceGot = (!sr || !br) ? W.race * 0.5 : sr === br ? W.race : W.race * 0.3;
  add('race', 'Chủng tộc', raceGot, W.race, !sr || !br ? 'Chưa có chủng tộc' : sr === br ? 'Cùng tộc' : 'Khác tộc');
  // 3) Huyết mạch
  const sb = soul.race && soul.race.bloodline_id, bb = body.race && body.race.bloodline_id;
  let bl = W.bloodline * 0.3, bn = 'Khác huyết mạch';
  if (!sb && !bb) { bl = W.bloodline * 0.5; bn = 'Không huyết mạch'; }
  else if (sb && bb && sb === bb) { bl = W.bloodline; bn = 'Cùng huyết mạch'; }
  else if (sr && sr === br) { bl = W.bloodline * 0.6; bn = 'Cùng tộc, khác dòng'; }
  add('bloodline', 'Huyết mạch', bl, W.bloodline, bn);
  // 4) Thể chất: mỗi bậc lệch trừ 20% trọng số
  const dt = Math.abs(tcIdx(soul.tc && soul.tc.name) - tcIdx(body.tc && body.tc.name));
  add('theChat', 'Thể chất', W.theChat * (1 - dt * 0.2), W.theChat, dt ? `Lệch ${dt} phẩm` : 'Cùng phẩm');
  // 5) Ổn định Linh Hồn
  const st = Math.max(0, Math.min(CFG.STABILITY_MAX, soul.stability == null ? CFG.STABILITY_MAX : soul.stability));
  add('stability', 'Ổn định hồn', W.stability * st / CFG.STABILITY_MAX, W.stability, `${Math.round(st)}/${CFG.STABILITY_MAX}`);
  // 6) Thuộc tính (ngũ hành/đặc thù): có tag trùng linh căn → đủ; thân thể không ghi tag → nửa
  const tags = body.tags || []; const el = String(soul.elements || '');
  const hit = tags.filter((t) => t && el.includes(t));
  add('tag', 'Thuộc tính', !tags.length ? W.tag * 0.5 : hit.length ? W.tag : 0, W.tag, hit.length ? `Hợp: ${hit.join(', ')}` : tags.length ? 'Không hợp' : 'Không đòi hỏi');
  const total = Math.round(parts.reduce((s, p) => s + p.got, 0));
  const capRealm = (body.realm_index || 0) + Math.floor(total / W.capPerScore);
  const overload = Math.max(0, (soul.realm_index || 0) - capRealm);
  const ok = total >= W.minScore && overload <= W.maxOverload;
  return { score: total, parts, ok, overload, tooSmall: overload > W.maxOverload, warn: ok && total < W.warnBelow, minScore: W.minScore, capRealm, capName: realmName(capRealm), bodyRealm: body.realm_index || 0 };
}

/** Linh Hồn của 1 hàng cultivators → đầu vào score(). */
function soulOf(row, raceRow, stability) {
  return {
    realm_index: row.realm_index || 0,
    race: raceRow ? { race_id: raceRow.race_id, bloodline_id: raceRow.bloodline_id || '' } : null,
    tc: { name: row.the_chat || 'Phàm Thể' }, stability,
    elements: [row.linh_can_hanh, row.linh_can].filter(Boolean).join(' '),
  };
}
const bodyOf = (snap) => ({ realm_index: snap.realm_index || 0, race: snap.race ? { race_id: snap.race.race_id, bloodline_id: snap.race.bloodline_id || '' } : null, tc: { name: snap.tc.name }, tags: snap.tags || [] });

/** Điều kiện xuất hiện/đủ điều kiện của mẫu NPC với người chơi: trả mảng lý do thiếu (rỗng = đủ). */
function eligibility(row, tpl, unlockRealm = CFG.UNLOCK_REALM) {
  const why = []; const rq = tpl.requirements || {};
  if ((row.realm_index || 0) < unlockRealm) why.push(`cần cảnh giới ${realmName(unlockRealm)}`);
  if (!tpl.possession_allowed) why.push('thân thể bị phong ấn, chưa mở');
  if ((row.realm_index || 0) < (rq.realm || 0)) why.push(`cần cảnh giới ${realmName(rq.realm)}`);
  if ((row.world_tier || 0) < (rq.world || 0)) why.push(`cần giới vực ${rq.world}`);
  return why;
}
/** Xác suất phản phệ khi Dung Hợp: thân thể cao cảnh giới hơn Linh Hồn càng nhiều bậc càng nguy hiểm. 0 nếu thân thể không cao hơn. Thuần hàm. */
function backlashChance(soulRealm, bodyRealm) {
  const gap = (bodyRealm || 0) - (soulRealm || 0); if (gap <= 0) return { chance: 0, gap: 0 };
  const B = CFG.BACKLASH; return { chance: Math.min(B.chanceMax, gap * B.chancePerGap), gap };
}
module.exports = { backlashChance, score, soulOf, bodyOf, eligibility, realmName };
