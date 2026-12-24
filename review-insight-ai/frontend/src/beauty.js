// 화장품 전용 분석: 피부 타입, 계절, 성분, 제형. 리뷰에 적힌 말과 업로드한 피부 타입 열만 사용한다.
import { issues, strengths, kpi, comparable } from './metrics'

export const SKIN = [['건성', /건성|건조한 (?:피부|편)|악건성/], ['지성', /(?:^|[^가-힣])지성|개기름|지성 ?피부/], ['복합성', /복합성/], ['수부지', /수부지|수분 ?부족형/], ['민감성', /민감성|민감한|예민한/], ['트러블성', /트러블성|여드름성|여드름 피부|지루성/]]
export const skinOf = r => { const t = `${r.skin || ''} ${r.content}`; return SKIN.filter(([, re]) => re.test(t)).map(x => x[0]) }
export const skins = view => SKIN.map(([k]) => {
  const rows = view.reviews.filter(r => skinOf(r).includes(k)), v = { ...view, reviews: rows, prev: [] }
  return { k, rows, ...kpi(rows, []), bad: rows.length ? issues(v).slice().sort((a, b) => b.n - a.n) : [], good: rows.length ? strengths(v) : [] }
}).filter(x => x.n)
export const SEASONS = [['봄', [3, 4, 5]], ['여름', [6, 7, 8]], ['가을', [9, 10, 11]], ['겨울', [12, 1, 2]]]
export const seasons = view => SEASONS.map(([k, m]) => { const rows = view.all.filter(r => m.includes(+r.date.slice(5, 7))); return { k, rows, ...kpi(rows, []) } })
export function seasonal(view) {
  const S = seasons(view), ok = S.filter(s => s.n >= 20)
  if (ok.length < 2) return { S, ok, rows: [] }
  if (!comparable(...ok.map(s => s.rows))) return { S, ok, rows: [], mixed: true }
  const all = issues({ ...view, reviews: view.all, prev: [] }).filter(i => i.n >= 8), sets = ok.map(s => new Set(s.rows.map(r => r.id)))
  const rows = all.map(i => {
    const cells = ok.map((s, j) => { const ids = i.ids.filter(x => sets[j].has(x)); return { k: s.k, n: ids.length, share: ids.length / s.n, ids } })
    // 계절에 따라 비중이 달라지는지 카이제곱 검정
    const N = ok.reduce((a, s) => a + s.n, 0), p = cells.reduce((a, c) => a + c.n, 0) / N, chi = cells.reduce((a, c, j) => { const e = ok[j].n * p; return a + (c.n - e) ** 2 / (e * (1 - p) || 1) }, 0), crit = [0, 3.84, 5.99, 7.81][ok.length - 1]
    const top = [...cells].sort((a, b) => b.share - a.share)[0]
    return { k: i.k, n: i.n, cells, top, clear: chi > crit && p * Math.min(...ok.map(s => s.n)) >= 3, chi }
  }).sort((a, b) => b.clear - a.clear || b.chi - a.chi)
  return { S, ok, rows }
}
const D = (k, re) => [k, re]
export const INGREDIENTS = [D('히알루론산', /히알루/), D('세라마이드', /세라마이드/), D('나이아신아마이드', /나이아신/), D('비타민C', /비타민 ?[cC씨]|비타씨/), D('레티놀', /레티(?:놀|날|노이드)/), D('판테놀', /판테놀/), D('시카·병풀', /시카|병풀|마데카/), D('티트리', /티트리/), D('펩타이드', /펩타이드/), D('콜라겐', /콜라겐/), D('산 성분(AHA·BHA·PHA)', /아하|바하|[ABP]HA|살리실|글리콜산/), D('프로폴리스', /프로폴리스/), D('스쿠알란', /스쿠알[란렌]/), D('무기자차', /무기자차|징크/), D('유기자차', /유기자차/), D('향료', /향료|인공향/), D('알코올', /알[코콜]올|에탄올/), D('오일', /오일/)]
export const TEXTURES = [D('꾸덕·되직함', /꾸덕|되직|뻑뻑한 제형|진득/), D('묽음·물 같음', /묽|물 ?같|워터리|흘러내리는 제형/), D('쫀쫀함', /쫀쫀|쫀득/), D('무거움·답답함', /답답|무거운 (?:제형|느낌)|무겁게/), D('보송함', /보송|파우더리|매트/)]
export const mentions = (reviews, dict) => dict.map(([k, re]) => {
  const x = { k, n: 0, pos: 0, neg: 0, neu: 0, ids: [], top: [] }
  for (const r of reviews) {
    const c = r.a.cl.filter(c => re.test(c.t)); if (!c.length && !re.test(r.content)) continue
    const p = c.reduce((s, c) => s + c.p, 0), l = p > 0 ? 'pos' : p < 0 ? 'neg' : r.a.l // 문장에 뚜렷한 방향이 없으면 리뷰 전체 감성
    x.n++; x[l]++; x.ids.push(r.id); x.top.push(r)
  }
  x.top.sort((a, b) => b.likes - a.likes)
  return x
}).filter(x => x.n).sort((a, b) => b.n - a.n)
export const pattern = (dict, k) => dict.find(d => d[0] === k)?.[1]
