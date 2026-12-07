// 중도상환수수료 계산기 — 확인일 2026-12-07
// 수수료 = (중도상환금액 − 면제 한도) × 수수료율 × 잔존일수 ÷ 대출기간 (KB국민은행 안내 산식)
//   대출기간 = 대출일 ~ 만기일 일수, 단 만기가 3년을 넘으면 대출일+3년을 만기로 본다(금소법 20조①4호나목: 3년 이내 상환만 부과)
//   잔존일수 = 상환일 ~ (위) 만기 일수. 원 미만 버림(가정: 금융사별 끝수 처리 다를 수 있음)
function addYears(d, y) { var r = new Date(d.getFullYear() + y, d.getMonth(), d.getDate()); if (r.getDate() !== d.getDate()) r.setDate(0); return r; }
function days(a, b) { return Math.round((b - a) / 864e5); }
function prepayFee(amount, ratePct, start, maturity, repayDay, exempt) {
  var end = maturity, cap = addYears(start, 3);
  if (end > cap) end = cap;
  var period = days(start, end), remain = Math.max(0, days(repayDay, end));
  var base = Math.max(0, amount - (exempt || 0));
  var fee = period > 0 ? Math.floor(base * ratePct / 100 * remain / period + 1e-6) : 0;
  return { fee: fee, period: period, remain: remain, base: base, end: end, free: remain === 0 };
}
// 일수만으로 계산(본문 표·검증용)
function feeByDays(amount, ratePct, remain, period) { return Math.floor(amount * ratePct / 100 * remain / period + 1e-6); }

if (typeof module !== 'undefined') module.exports = { prepayFee: prepayFee, feeByDays: feeByDays, addYears: addYears };

// 검증: node prepay.js
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert');
  // KB국민은행 공식 예시: 1억 × 0.55% × 730 ÷ 1,095 ≈ 367,000원
  a.strictEqual(feeByDays(1e8, 0.55, 730, 1095), 366666);
  // 보도 예시(신한 30년 주담대 1.5억, 1년 뒤 상환, 0.61%): 약 60만원 / 개편 전 1.4% 약 140만원
  a.strictEqual(feeByDays(1.5e8, 0.61, 730, 1095), 610000);
  a.strictEqual(feeByDays(1.5e8, 1.4, 730, 1095), 1400000);
  // 30년 만기도 3년으로 잘라 계산: 2026-01-15 대출, 2027-01-15 상환 → 대출기간 1,096일(2028 윤년), 잔존 730일
  var D = function (y, m, d) { return new Date(y, m - 1, d); };
  var r = prepayFee(1e8, 0.55, D(2026, 1, 15), D(2056, 1, 15), D(2027, 1, 15));
  a.deepStrictEqual([r.period, r.remain, r.fee], [1096, 731, 366833]);
  // 3년 지나면 0원
  r = prepayFee(1e8, 0.56, D(2025, 3, 1), D(2055, 3, 1), D(2028, 3, 1)); a.strictEqual(r.fee, 0); a.ok(r.free);
  // 만기 2년짜리 신용대출: 대출기간 = 실제 만기(730일), 1년 뒤 상환 → 절반
  r = prepayFee(1e7, 0.12, D(2026, 6, 1), D(2028, 6, 1), D(2027, 6, 1));
  a.deepStrictEqual([r.period, r.remain, r.fee], [731, 366, 6008]);
  // 면제 한도(최초 대출금 2억의 10% = 2,000만원) 차감
  r = prepayFee(5e7, 0.56, D(2026, 1, 1), D(2056, 1, 1), D(2026, 1, 1), 2e7); a.strictEqual(r.base, 3e7); a.strictEqual(r.fee, 168000);
  // 면제 한도가 상환액보다 크면 0원
  a.strictEqual(prepayFee(1e7, 0.56, D(2026, 1, 1), D(2056, 1, 1), D(2026, 6, 1), 2e7).fee, 0);
  // 2월 29일 + 3년 → 2월 28일
  a.strictEqual(addYears(D(2028, 2, 29), 3).getDate(), 28);
  console.log('ok 중도상환수수료 검증 통과');
}
