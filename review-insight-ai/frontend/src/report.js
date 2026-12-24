// 보고서 내용 생성 → 화면, PDF, Excel이 같은 내용을 쓴다.
// 읽는 순서: 결론 → 핵심 수치 → 고객 반응 → 제품·피부 타입 → 할 일. 긴 설명은 Excel과 제안 화면에 둔다.
import { kpi, byProduct, aspects, keywords, issues, strengths, wishes, sample, sub, F } from './metrics'
import { index } from './ai'
import { skins, seasonal } from './beauty'
import { toXlsx } from './io'

export const cut = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s }
const first = s => String(s || '').split(/(?<=[.!?])\s/)[0]
// 리뷰 전체가 아니라 그 주제를 말한 문장만 인용한다
const quote = (x, used) => { for (const r of x.top) { const t = r.a.cl.find(c => c.k.includes(x.k))?.t?.replace(/^다만 /, ''); if (t && t.length > 5 && !used.has(t)) { used.add(t); return cut(t, 44) } } return '' }

export function buildReport(view, prop, meta) {
  const K = kpi(view.reviews, view.traffic), s = sample(K.n), I = issues(view), S = strengths(view), ix = index(view), used = new Set(), src = x => view.reviews.filter(r => (r.a.src || 'rule') === x).length
  const Q = seasonal(view), order = ['긴급', '단기', '중장기'], tasks = order.map(t => ({ tier: t, items: prop.improvements.filter(x => x.tier === t).map(x => ({ title: x.title.replace(/ 해결$/, ''), text: cut(x.short || first(x.detail), 60), n: ix[x.k]?.n })) }))
  const lead = !s.ok ? { t: '아직 결론을 내리기 이릅니다', d: `리뷰가 ${K.n}건뿐입니다. 30건 이상 모은 뒤 판단해 주세요.` }
    : prop.headline ? { t: prop.headline, d: cut(first(prop.summary), 90) }
      : I[0] ? { t: `"${I[0].k}"부터 해결해야 합니다`, d: `리뷰 ${Math.max(2, Math.round(1 / I[0].share))}건 중 1건꼴로 나왔${I[0].rise > 1.4 ? `고, 직전 기간의 ${I[0].rise.toFixed(1)}배로 늘었습니다.` : '습니다.'}` }
        : { t: '반복되는 불만이 없습니다', d: '지금의 강점을 유지하면서 리뷰를 계속 모아 주세요.' }
  return {
    title: '제품 리뷰 인사이트', sub: `${meta.scope} · ${view.rng.from} ~ ${view.rng.to}`, sample: meta.sample, made: new Date().toLocaleDateString('ko-KR'), lead,
    kpis: [['분석 리뷰', F.n(K.n), '건'], ['고객 만족도', F.one(K.csat), '점'], ['평균 별점', F.star(K.rating), '/ 5'], K.cvr == null ? ['구매 전환율', '미수집', ''] : ['구매 전환율', (K.cvr * 100).toFixed(2), '%']],
    mood: [['긍정', K.pos, 'pos'], ['중립', K.neu, 'neu'], ['부정', K.neg, 'neg']].map(([label, v, c]) => ({ label, v: v || 0, c })),
    good: S.slice(0, 5).map(x => ({ k: x.k, n: x.n, share: x.share, q: quote(x, used) })),
    bad: I.slice().sort((a, b) => b.n - a.n).slice(0, 5).map(x => ({ k: x.k, n: x.n, share: x.share, rise: x.rise > 1.4 ? x.rise : null, q: quote(x, used) })),
    aspects: aspects(view.reviews).filter(a => a.n >= 5).sort((a, b) => b.rate - a.rate).map(a => ({ label: a.label, rate: a.rate, n: a.n })),
    products: byProduct(view).filter(x => x.n).sort((a, b) => b.csat - a.csat).map(x => { const v = sub(view, p => p.id === x.p.id); return { name: x.p.name, csat: x.csat, n: x.n, good: strengths(v).slice(0, 3).map(s => s.k), bad: issues(v).slice(0, 3).map(s => s.k) } }),
    skin: skins(view).filter(x => x.n >= 10).sort((a, b) => b.csat - a.csat).map(x => ({ k: x.k, n: x.n, csat: x.csat, bad: x.bad[0]?.k || '' })),
    season: Q.rows.filter(r => r.clear).slice(0, 3).map(r => ({ season: r.top.k, k: r.k, share: r.top.share })),
    tasks, news: prop.news.slice(0, 3).map(x => ({ title: x.title, n: ix[x.k]?.n, target: cut(prop.source === 'ai' ? first(x.target) : (x.who || []).join(' · '), 40) })),
    note: `분류 방법: AI ${F.n(src('ai'))}건, 직접 확인 ${F.n(src('h'))}건, 규칙 사전 ${F.n(src('rule'))}건. 만족도는 내용 60%와 별점 40%를 합친 점수입니다. 개선 과제와 신제품 방향은 ${prop.source === 'ai' ? 'AI가 작성한' : '집계로 만든'} 초안이므로 담당자 검토가 필요합니다.${src('rule') > K.n / 2 ? ' 규칙 사전만 거친 리뷰가 많아, AI 분류 후 수치가 달라질 수 있습니다.' : ''}`,
    plan: prop, ix,
  }
}

const b64 = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
let fonts
const loadFonts = () => fonts ||= Promise.all(['Regular', 'Bold'].map(async w => { const r = await fetch(new URL(`fonts/Report-${w}.ttf`, document.baseURI)); if (!r.ok) throw Error('보고서 글꼴을 불러오지 못했습니다.'); return b64(await r.arrayBuffer()) })).catch(e => { fonts = null; throw e })
export async function toPdf(rep) {
  const [{ jsPDF }, [reg, bold]] = await Promise.all([import('jspdf'), loadFonts()])
  const d = new jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 16, CW = W - 2 * M
  d.addFileToVFS('r.ttf', reg); d.addFont('r.ttf', 'K', 'normal'); d.addFileToVFS('b.ttf', bold); d.addFont('b.ttf', 'K', 'bold')
  const NAVY = [20, 34, 74], INK = [30, 38, 58], SUB = [98, 108, 130], TINT = [244, 246, 251], LINE = [222, 227, 238], COL = { pos: [36, 86, 230], neu: [195, 203, 220], neg: [229, 72, 77] }
  const clean = s => String(s ?? '').replace(/[\u{10000}-\u{10ffff}\ufe0f\u200d]/gu, '')
  // 글을 쓰고 차지한 높이(mm)를 돌려준다. max 줄을 넘으면 말줄임
  const text = (s, x, y, size, { w = 'normal', c = INK, max = CW, lines = 9, align } = {}) => {
    d.setFont('K', w).setFontSize(size).setTextColor(...c)
    let L = d.splitTextToSize(clean(s), max); if (L.length > lines) { L = L.slice(0, lines); L[lines - 1] = L[lines - 1].slice(0, -1) + '…' }
    d.text(L, x, y, { lineHeightFactor: 1.45, align }); return L.length * size * .3528 * 1.45
  }
  const box = (x, y, w, h, c, r = 2) => d.setFillColor(...c).roundedRect(x, y, w, h, r, r, 'F'), bar = (x, y, w, h, c) => w > .2 && d.setFillColor(...c).rect(x, y, w, h, 'F')
  let y = 0
  const room = h => { if (y + h > 280) { d.addPage(); y = 20 } }, head = (t, need) => { room(need); text(t, M, y, 13, { w: 'bold', c: NAVY }); y += 7 }
  // 표지 + 결론
  d.setFillColor(...NAVY).rect(0, 0, W, 62, 'F')
  text(rep.title, M, 17, 11, { w: 'bold', c: [185, 200, 255] }); text(rep.sub, W - M, 17, 9, { c: [200, 210, 240], align: 'right' })
  const lh = text(rep.lead.t, M, 32, 23, { w: 'bold', c: [255, 255, 255], lines: 2 }); text(rep.lead.d, M, 32 + lh - 1, 11.5, { c: [215, 223, 246], lines: 2 })
  y = 70
  if (rep.sample) { box(M, 66, CW, 9, [255, 243, 214]); text('샘플 데이터로 만든 예시입니다. 실제 고객·판매 실적이 아닙니다.', M + 4, 71.8, 9, { w: 'bold', c: [122, 78, 0] }); y = 83 }
  const kw = CW / 4; rep.kpis.forEach(([t, v, u], i) => { const x = M + i * kw; text(t, x, y, 9, { c: SUB }); text(v, x, y + 9, v === '미수집' ? 14 : 20, { w: 'bold', c: NAVY }); const vw = d.getTextWidth(v); if (u) text(u, x + vw + 1.2, y + 9, 9, { c: SUB }) }); y += 20
  // 고객 반응
  head('고객 반응', 24); let mx = M; rep.mood.forEach(m => { const w = m.v * CW; bar(mx, y, Math.max(0, w - .5), 9, COL[m.c]); if (w > 14) text(`${m.label} ${F.pct(m.v, 0)}`, mx + 3, y + 6, 9, { w: 'bold', c: m.c === 'neu' ? INK : [255, 255, 255] }); mx += w }); y += 19
  // 좋아한 점 / 불편한 점
  const half = (CW - 8) / 2, top = Math.max(...[...rep.good, ...rep.bad].map(x => x.share), .01), rows = Math.max(rep.good.length, rep.bad.length)
  if (rows) {
    room(12 + rows * 14); const y0 = y;
    [[rep.good, '고객이 좋아한 점', COL.pos], [rep.bad, '고객이 불편해한 점', COL.neg]].forEach(([L, t, c], i) => {
      const x = M + i * (half + 8); let yy = y0; text(t, x, yy, 13, { w: 'bold', c: NAVY }); yy += 8
      L.forEach(e => { text(e.k, x, yy, 10, { w: 'bold' }); text(F.pct(e.share) + (e.rise ? ` ▲${e.rise.toFixed(1)}배` : ''), x + half, yy, 10, { w: 'bold', c: e.rise ? COL.neg : INK, align: 'right' }); bar(x, yy + 1.8, half, 2, [236, 239, 246]); bar(x, yy + 1.8, e.share / top * half, 2, c); if (e.q) text(`“${e.q}”`, x, yy + 7.4, 8, { c: SUB, max: half, lines: 1 }); yy += 14 })
      if (!L.length) text('해당 의견이 없습니다.', x, yy, 9, { c: SUB })
    }); y = y0 + 12 + rows * 14
  }
  // 항목별 만족도
  if (rep.aspects.length) { const r2 = Math.ceil(rep.aspects.length / 2); head('항목별 긍정 비율', 10 + r2 * 7); const y0 = y; rep.aspects.forEach((a, i) => { const x = M + (i % 2) * (half + 8), yy = y0 + Math.floor(i / 2) * 7, c = a.rate >= .7 ? COL.pos : a.rate < .5 ? COL.neg : [140, 152, 180]; text(a.label, x, yy + 2, 9); bar(x + 26, yy - .8, half - 38, 3.4, [236, 239, 246]); bar(x + 26, yy - .8, (half - 38) * a.rate, 3.4, c); text(F.pct(a.rate, 0), x + half, yy + 2, 9, { w: 'bold', align: 'right' }) }); y = y0 + r2 * 7 + 7 }
  // 제품별
  if (rep.products.length) { head('제품별 한눈에 보기', 34); const n = Math.min(3, rep.products.length), g = 4, w = (CW - g * (n - 1)) / n; for (let i = 0; i < rep.products.length; i += n) { room(38); rep.products.slice(i, i + n).forEach((p, j) => { const x = M + j * (w + g); box(x, y - 2, w, 34, TINT); text(p.name, x + 4, y + 4, 10, { w: 'bold', max: w - 8, lines: 1 }); text(F.one(p.csat), x + 4, y + 13, 17, { w: 'bold', c: NAVY }); const vw = d.getTextWidth(F.one(p.csat)); text('점', x + 5 + vw, y + 13, 9, { c: SUB }); text('+ ' + (p.good.join(', ') || '없음'), x + 4, y + 20, 8.5, { c: COL.pos, max: w - 8, lines: 1 }); text('– ' + (p.bad.join(', ') || '없음'), x + 4, y + 26.5, 8.5, { c: [190, 45, 50], max: w - 8, lines: 1 }) }); y += 38 } y += 3 }
  // 피부 타입·계절
  if (rep.skin.length || rep.season.length) {
    head('피부 타입과 계절', 12 + Math.max(rep.skin.length * 8, rep.season.length * 13)); const y0 = y; let a = y0, b = y0
    rep.skin.forEach(s => { text(s.k, M, a + 2, 9.5, { w: 'bold' }); bar(M + 17, a - .8, half - 34, 3.6, [236, 239, 246]); bar(M + 17, a - .8, (half - 34) * s.csat / 100, 3.6, COL.pos); text(F.one(s.csat) + '점', M + half, a + 2, 9.5, { w: 'bold', align: 'right' }); if (s.bad) { text('주요 불만 ' + s.bad, M + 17, a + 6, 7.5, { c: SUB }) } a += 9.5 })
    const x = rep.skin.length ? M + half + 8 : M; rep.season.forEach(s => { box(x, b - 3, half, 11, TINT); text(s.season, x + 4, b + 4, 12, { w: 'bold', c: NAVY }); text(`${s.k} 불만이 가장 많음`, x + 18, b + 3.8, 9.5); b += 13.5 }); y = Math.max(a, b) + 6
  }
  // 할 일
  const T3 = (CW - 8) / 3, cnt = rep.tasks.map(t => Math.min(4, t.items.length)), tc = { 긴급: [[253, 238, 238], [190, 45, 50]], 단기: [[255, 243, 214], [122, 78, 0]], 중장기: [[234, 240, 255], [36, 86, 230]] }
  if (Math.max(...cnt)) {
    // 설명 줄 수에 맞춰 칸 높이를 정한다
    const tall = e => { d.setFont('K', 'normal').setFontSize(8.3); return 8.5 + Math.min(3, d.splitTextToSize(clean(e.text), T3 - 8).length) * 4.25 }
    const H = 15 + Math.max(...rep.tasks.map(t => t.items.slice(0, 4).reduce((a, e) => a + tall(e), 0) + (t.items.length > 4 ? 5 : 0))); head('할 일', H + 8); const y0 = y
    rep.tasks.forEach((t, i) => { const x = M + i * (T3 + 4), [bg, fg] = tc[t.tier]; box(x, y0 - 2, T3, H, TINT); box(x, y0 - 2, T3, 9, bg); text(t.tier, x + 4, y0 + 4, 10.5, { w: 'bold', c: fg }); text(`${t.items.length}개`, x + T3 - 4, y0 + 4, 9, { c: fg, align: 'right' }); let yy = y0 + 13; t.items.slice(0, 4).forEach(e => { text(e.title, x + 4, yy, 10, { w: 'bold', max: T3 - 8, lines: 1 }); text(e.text, x + 4, yy + 4.8, 8.3, { c: SUB, max: T3 - 8, lines: 3 }); yy += tall(e) }); if (t.items.length > 4) text(`외 ${t.items.length - 4}개`, x + 4, yy, 8.3, { c: SUB }); if (!t.items.length) text('해당 없음', x + 4, yy, 9, { c: SUB }) }); y = y0 + H + 7
  }
  if (rep.news.length) { head('신제품 방향', 36); const n = rep.news.length, w = (CW - 4 * (n - 1)) / n; rep.news.forEach((e, i) => { const x = M + i * (w + 4); d.setDrawColor(176, 140, 242).setLineWidth(.4).roundedRect(x, y - 2, w, 23, 2, 2, 'S'); text(e.title, x + 4, y + 4.5, 10, { w: 'bold', c: [90, 49, 179], max: w - 8, lines: 2 }); text([e.n ? `요청 ${e.n}건` : '', e.target].filter(Boolean).join(' · '), x + 4, y + 15.5, 8.5, { c: SUB, max: w - 8, lines: 2 }) }); y += 28 }
  room(14); d.setDrawColor(...LINE).setLineWidth(.2).line(M, y, W - M, y); text(rep.note, M, y + 5, 7.8, { c: SUB })
  const n = d.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i); text(`${rep.sample ? '샘플 데이터 · ' : ''}REVIEW INSIGHT AI`, M, 290, 7.5, { c: SUB }); text(`${i} / ${n}`, W - M, 290, 7.5, { c: SUB, align: 'right' }) }
  return d.output('blob')
}
export function reportXlsx(rep, view) {
  const flag = rep.sample ? [['※ 샘플 데이터로 만든 예시입니다. 실제 고객·판매 실적이 아닙니다.']] : []
  const label = { pos: '긍정', neg: '부정', neu: '중립' }, safe = v => typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v
  const reviews = [['작성일', '제품명', '브랜드', '별점', '감성', '만족도', '주제', '요청', '리뷰 내용', '구매 옵션', '판매 채널', '작성자(비식별)', '좋아요', '출처'], ...view.reviews.map(r => { const p = view.byId[r.productId] || {}; return [r.date, p.name, p.brand, r.rating, label[r.a.l], Math.round(r.a.s * 50 + 50), [...new Set(r.a.cl.flatMap(c => c.k))].join(', '), [...new Set(r.a.cl.map(c => c.w).filter(Boolean))].join(', '), r.content, r.option, r.channel, r.author, r.likes, r.source].map(safe) })]
  const P = [['제품', '브랜드', '리뷰 수', '평균 별점', '만족도', '긍정 비율', '부정 비율', '조회수', '구매 건수', '전환율'], ...byProduct(view).map(x => [x.p.name, x.p.brand, x.n, x.rating, x.csat, x.pos, x.neg, x.views ?? '데이터 미수집', x.orders ?? '데이터 미수집', x.cvr ?? '데이터 미수집'])]
  const iw = view
  const pc = v => F.pct(v), full = rep.plan.improvements, one = [
    [rep.title], [rep.sub], ['작성 ' + rep.made], ...flag, [], ['결론', rep.lead.t], ['', rep.lead.d], [], ['핵심 수치'], ...rep.kpis.map(([t, v, u]) => [t, `${v}${u}`]), ...rep.mood.map(m => [m.label + ' 비율', pc(m.v)]),
    [], ['고객이 좋아한 점', '비중', '고객이 불편해한 점', '비중'], ...Array.from({ length: Math.max(rep.good.length, rep.bad.length) }, (_, i) => [rep.good[i]?.k || '', rep.good[i] ? pc(rep.good[i].share) : '', rep.bad[i]?.k || '', rep.bad[i] ? pc(rep.bad[i].share) : '']),
    [], ['할 일'], ...rep.tasks.flatMap(t => t.items.map(e => [t.tier, e.title, e.text])), [], [rep.note]]
  return toXlsx([
    { name: '보고서 요약', freeze: false, rows: one.map(r => r.map(safe)) },
    { name: '개선 과제', rows: [['우선순위', '분야', '과제', '추정 원인', '실행 내용', '근거 리뷰'], ...rep.tasks.flatMap(t => full.filter(e => e.tier === t.tier)).map(e => [e.tier, e.area, e.title, e.problem || '', e.detail, rep.ix[e.k]?.n ?? ''])].map(r => r.map(safe)) },
    { name: '신제품 제안', rows: [['콘셉트', '미충족 수요', '예상 고객층', '차별화', '근거 리뷰'], ...rep.plan.news.map(e => [e.title, e.need, e.target, e.diff || rep.plan.common || '', rep.ix[e.k]?.n ?? ''])].map(r => r.map(safe)) },
    { name: '제품별 성과', rows: P, fmt: { 3: '0.00', 4: '0.0', 5: '0.0%', 6: '0.0%', 7: '#,##0', 8: '#,##0', 9: '0.00%' } },
    { name: '불만과 요청', rows: [['유형', '주제', '건수', '비중', '영향도', '우선순위', '신뢰 수준', '대표 리뷰'], ...issues(iw).map(i => ['불만', i.k, i.n, i.share, i.impact, i.tier, i.conf, i.q?.content || '–']), ...wishes(iw).map(w => ['요청', w.k, w.n, w.share, '', '', w.conf, w.top[0].content])].map(r => r.map(safe)), fmt: { 3: '0.0%' } },
    { name: '키워드', rows: [['키워드', '구분', '언급', '긍정', '부정'], ...keywords(view.reviews).slice(0, 200).map(k => [k.k, k.topic ? '주제' : '단어', k.n, k.pos, k.neg])] },
    { name: '분석 리뷰', rows: reviews },
  ])
}
