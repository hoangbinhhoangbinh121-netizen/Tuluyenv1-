'use strict';
/**
 * BỘ TRÒ CHUYỆN ĐẠO HỮU NPC — luật, không gọi AI ngoài. Theo gói "genz-conversation-master":
 * hiểu ý định → chọn phong cách theo tính cách + đạo tình → nói tự nhiên (1–2 cụm lóng/câu), nghiêm túc khi người kia buồn, không bịa nghĩa từ lóng.
 * Thuần hàm (không ghi DB) ⇒ dễ kiểm thử. `rng` thay được bằng setRng.
 */
const { LINES } = require('../data/npcConfig');
const TD = require('../data/npcTalkData');
const Dict = require('../data/genzDict');

let rng = Math.random; const setRng = (f) => { rng = typeof f === 'function' ? f : Math.random; };
const pick = (a) => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];
const fold = Dict.fold;
const last = new Map();   // chống lặp: "user:npc:kind" → chỉ số dòng vừa dùng
function pickNoRepeat(arr, key) {
  if (arr.length <= 1 || !key) return pick(arr);
  const prev = last.get(key); let i = Math.min(arr.length - 1, Math.floor(rng() * arr.length));
  if (i === prev) i = (i + 1) % arr.length;
  last.set(key, i); if (last.size > 5000) last.clear();
  return arr[i];
}
/** Cường độ lóng 0–3: theo tính cách, tăng 1 khi đạo tình ≥ 3 (quen thân), về 0 khi cần nghiêm túc. */
function intensityOf(tone, level = 0, serious = false) {
  if (serious) return 0; const s = TD.STYLE[tone] || TD.STYLE.calm;
  return Math.max(0, Math.min(s.max, s.base + (level >= 3 ? 1 : 0)));
}
/** Lời thoại cho một sự kiện (greet/tucung/luandao/win/lose/friend/trade). Trộn lời cổ phong và lời hiện đại. */
function pickLine(npc, kind, level = 0, userKey = '') {
  const tone = (npc && npc.tone) || 'calm'; const old = (LINES[tone] || LINES.calm)[kind] || (LINES[tone] || LINES.calm).greet;
  const mod = (TD.MODERN[tone] || TD.MODERN.calm)[kind];
  const it = intensityOf(tone, level);
  const key = userKey ? `${userKey}:${npc && npc.user_id}:${kind}` : '';
  if (!mod || it === 0) return pickNoRepeat(it === 0 && mod ? [...old, ...mod.slice(0, 1)] : old, key);
  return pickNoRepeat(rng() < 0.55 + 0.12 * it ? mod : old, key);
}
const hourVN = (d = new Date()) => (d.getUTCHours() + 7) % 24;
const slot = (h) => (h >= 5 && h < 11 ? 'sang' : h < 14 ? 'trua' : h < 18 ? 'chieu' : h < 22 ? 'toi' : 'khuya');
/** Lời chào theo giờ + tình huống người chơi (ctx: { hour, level, canBreak, userKey }). */
function greeting(npc, ctx = {}) {
  const lv = ctx.level || 0; let s = pickLine(npc, 'greet', lv, ctx.userKey);
  const it = intensityOf(npc.tone, lv);
  if (it >= 1 && rng() < 0.45) s = `${pick(TD.TIME[slot(ctx.hour === undefined ? hourVN() : ctx.hour)])} ${s}`;
  if (ctx.canBreak && it >= 1) s += ' Mà tu vi bạn đầy rồi kìa — đột phá đi!';
  return s;
}
/** Thêm sắc thái tính cách vào câu trả lời tự do. */
function flavor(tone, text, it) {
  if (tone === 'cold' || tone === 'gruff') { const first = text.split(/(?<=[.!?…])\s/)[0]; return it === 0 ? text : first; }
  if (it >= 2 && tone === 'jolly' && rng() < 0.5) return `${text} ${pick(['😆', '🤣', '✨'])}`;
  if (tone === 'kind' && rng() < 0.4) return `${text} 🌸`;
  return text;
}
// ---------------------------------------------------------------- ý định
const RX = {
  crisis: /(muon chet|muon tu tu|tu tu|tu sat|tu hai|het muon song|khong muon song nua|ket thuc cuoc doi|tuyet vong lam)/,
  sad: /(buon qua|buon lam|dang buon|met moi|kiet suc|chan doi|chan nan|stress|ap luc|khoc|co don|that vong|that tinh|bi bat nat|tram cam|lo lang|so hai|day dut|ton thuong)/,
  serious: /(nghiem tuc|dung dua|khong dua|noi that|that long)/,
  thanks: /(cam on|camon|thanks|thank you|tks|thks|biet on|cam tinh)/,
  bye: /(tam biet|bye|pp\b|di ngu|ngu day|ve day|hen gap lai|di day|off day|tam dung)/,
  hello: /^(hi|hello|helo|alo|chao|xin chao|yo|hey|hola|e|ê)\b|^(dao huu|ban oi|oi)\b/,
  laugh: /(haha|hihi|hehe|kkk|lol|cuoi|=\)\)|:\)\)|xiu up|cuoi xiu)/,
  praise: /(gioi qua|gioi that|dinh qua|dinh that|hay qua|ngau qua|slay|vuyp|manh qua|pro qua|dang nguong mo|gia cat luong|xin qua|dep trai|gioi lam|xin xo)/,
  rude: /(do ngu|oc cho|cut di|im mom|im di|khon nan|mat day|vo hoc|do rac|\bdm\b|\bdmm\b|\bvcl\b|\bdcm\b|\bdkm\b)/,
  tease: /(yeu the|noob|bot qua|yeu qua|biet gi|dam khong|so a)/,
  joke: /(ke chuyen cuoi|chuyen cuoi|noi dua|cau dua|joke|dua chut|hai di|cho toi cuoi|ke chuyen vui)/,
  who: /(ban la ai|la bot|la ai vay|ban la nguoi that|nguoi that khong|ai dieu khien|co phai bot|co phai ai|ten gi|ban la npc|bot a|bot ha|\bai a\b|la ai a)/,
  help: /(lam sao|huong dan|lam gi|co the lam gi|giup toi|chi toi|giup minh|lam the nao|cach choi|cach dung)/,
  feel: /(khoe khong|the nao|sao roi|dang lam gi|dao nay|co khoe|on khong|sao ron)/,
  progress: /(tu vi|canh gioi|dot pha|tien do|con bao lau|bao gio dot pha|luc chien)/,
};
// Từ có dấu dễ nhầm khi bỏ dấu (bạn/bán, ngủ/ngu, điên/diên, gà/ga, nón/non): kiểm trên văn bản GỐC chữ thường.
const RAW_RX = {
  rude: /(\bngu\b|\bđiên\b|\bchó chết\b|\bđồ ngu\b|\bđần\b)/,
  tease: /(\bnon\b|\bgà\b|\byếu\b)/,
  trade: /(\bmua\b|\bbán\b|giá cả|bao nhiêu tiền|cửa hàng|\bshop\b)/,
};
const DEF_RX = [
  /^(?:(.{1,60}?)\s+)(?:la gi|nghia la gi|co nghia gi|nghia gi|la sao|la the nao|y nghia gi|la cai gi)\b/,
  /\b(?:nghia cua|giai nghia|y nghia cua|tra tu|tu dien|slang|giai thich)\s+(.{1,60})$/,
  /^(?:(.{1,60}?)\s+co\s+nghia\s+la\s+gi)/,
];
function extractDefine(rawFolded) {
  for (const rx of DEF_RX) { const m = rawFolded.match(rx); if (m) { const q = (m[1] || m[2] || '').replace(/^(tu|cum tu|chu|cau|ten|tu khoa|slang)\s+/, '').replace(/\b(la|gi|nhi|vay|the|a|ha|nha)$/g, '').trim(); if (q) return q; } }
  return null;
}
/** Phân loại ý định. Trả { intent, query? , serious? }. */
function classify(text) {
  const t = fold(text); const raw = String(text || '').toLowerCase(); const serious = RX.serious.test(t);
  if (RX.crisis.test(t)) return { intent: 'crisis', serious: true };
  const q = extractDefine(t); if (q) return { intent: 'define', query: q, serious };
  if (RX.sad.test(t)) return { intent: 'sad', serious: true };
  if (RX.rude.test(t) || RAW_RX.rude.test(raw)) return { intent: 'rude', serious: true };
  if (RX.joke.test(t)) return { intent: 'joke', serious };
  if (RX.who.test(t)) return { intent: 'who', serious };
  if (RX.thanks.test(t)) return { intent: 'thanks', serious };
  if (RX.bye.test(t)) return { intent: 'bye', serious };
  if (RX.progress.test(t)) return { intent: 'progress', serious };
  if (RX.tease.test(t) || RAW_RX.tease.test(raw)) return { intent: 'tease', serious };
  if (RX.praise.test(t)) return { intent: 'praise', serious };
  if (RX.help.test(t)) return { intent: 'help', serious };
  if (RAW_RX.trade.test(raw)) return { intent: 'trade', serious };
  if (RX.feel.test(t)) return { intent: 'feel', serious };
  if (RX.laugh.test(t)) return { intent: 'laugh', serious };
  if (RX.hello.test(t)) return { intent: 'hello', serious };
  return { intent: 'unknown', serious };
}
const entryText = (e) => `**${e.t}** — ${e.meaning}\n• Sắc thái: ${e.note}\n• Ví dụ: ${e.ex}\n_Nguồn: ${e.src}. Tiếng lóng đổi nhanh và mỗi nhóm hiểu một kiểu, nên đây chỉ là nghĩa thường gặp._`;
/** Câu trả lời tự do. ctx: { level, userKey, progressText, canBreak }. Trả { text, intent, entries? }. */
function reply(npc, text, ctx = {}) {
  const c = classify(text); const tone = npc.tone || 'calm'; const lv = ctx.level || 0; const it = intensityOf(tone, lv, c.serious);
  const key = ctx.userKey ? `${ctx.userKey}:${npc.user_id}:r:${c.intent}` : '';
  const S = (k) => pickNoRepeat(TD.SHARED[k], key); let out; let entries;
  switch (c.intent) {
    case 'crisis': return { text: pick(TD.SHARED.crisis), intent: 'crisis' };
    case 'sad': out = S('sad'); break;
    case 'rude': out = S('rude'); break;
    case 'define': {
      entries = Dict.find(c.query, 2);
      if (!entries.length) out = S('noword');
      else out = `${pick(['Cái này mình biết nè:', 'À, từ này hả:', 'Để mình giải nghĩa:'])}\n${entries.map(entryText).join('\n\n')}`;
      return { text: out, intent: 'define', entries };
    }
    case 'joke': out = `${S('joke_intro')} ${pick(TD.JOKES)}`; break;
    case 'who': out = S('who'); break;
    case 'progress': out = ctx.progressText || 'Tu vi thì tu từ từ thôi, đừng nóng.'; break;
    case 'tease': out = it >= 1 ? S('tease') : S('rude'); break;
    case 'hello': out = ctx.greeting || S('hello'); break;
    default: out = S(c.intent in TD.SHARED ? c.intent : 'unknown');
  }
  return { text: c.serious ? out : flavor(tone, out, it), intent: c.intent };
}
module.exports = { setRng, intensityOf, pickLine, greeting, classify, reply, hourVN, slot, entryText };
