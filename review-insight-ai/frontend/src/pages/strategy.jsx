import React, { useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useApp, Card, Head, Empty, HBars, Legend, Badge, Level, Conf, Tier, Quote, Tabs, C, cx } from '../ui'
import { feedback, clusters, withQuotes, sub, sample, F } from '../metrics'
import { draft, buildPrompt, clean, index } from '../ai'
import { NoReviews, SmallSample } from './analysis'

export function Feedback() {
  const { view, openReviews } = useApp(), [cat, setCat] = useState('all'), G = useMemo(() => clusters(view.reviews), [view])
  const FB = useMemo(() => feedback(view), [view]), all = useMemo(() => withQuotes(FB.flatMap(c => c.items.map(i => ({ ...i, label: c.label }))).sort((a, b) => (b.score ?? b.share * 100) - (a.score ?? a.share * 100))), [FB])
  if (!view.reviews.length) return <><Head title="고객 피드백 분석" /><NoReviews /></>
  const L = cat === 'all' ? all : all.filter(i => i.label === FB.find(c => c.id === cat).label)
  return <><Head title="고객 불만 요인 및 개선 요구 분석" desc="언급 비중, 별점 하락 폭, 최근 증가세를 합쳐 영향이 큰 순서로 정렬했습니다." /><SmallSample n={view.reviews.length} />
    <div className="grid gap-5">
      <Card title="불만과 요청"><Tabs label="유형" value={cat} onChange={setCat} items={[['all', `전체 ${all.length}`], ...FB.map(c => [c.id, `${SHORT[c.id]} ${c.items.length}`])]} />
        {!L.length ? <div className="mt-4"><Empty title="이 기간에는 해당 의견이 없습니다" /></div> : <div className="mt-2">{L.map(i => <article key={i.label + i.k} className="grid gap-x-8 gap-y-3 border-b border-line py-5 last:border-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"><div><div className="flex flex-wrap items-center gap-2"><h3 className="m-0 text-base font-bold">{i.k}</h3><Level v={i.impact} /><Conf v={i.conf} /></div>{cat === 'all' && <div className="mt-1 text-sm text-sub">{i.label}</div>}<p className="m-0 mt-1.5 text-sm">전체 리뷰의 {F.pct(i.share)}{i.wish ? '가 요청했습니다.' : i.drop > 0 ? `. 언급한 고객의 별점이 ${i.drop.toFixed(1)}점 낮습니다.` : '. 별점에 미친 영향은 뚜렷하지 않습니다.'}{i.rise > 1.4 && <b className="text-red"> 직전 기간의 {i.rise.toFixed(1)}배로 늘었습니다.</b>}</p></div><div>{i.q && <Quote r={i.q} />}<button className="ghost min-h-10 text-sm font-semibold" onClick={() => openReviews(i.k, i.ids, i.k)}>관련 리뷰 보기</button></div></article>)}</div>}</Card>
      <Card title="표현이 비슷한 불만" note="비슷한 문장을 자동으로 묶었습니다. 위 분류에 없는 새로운 불만을 찾을 때 유용합니다.">{G.length ? <HBars color={C.neg} rows={G.map(g => ({ label: g.text, v: g.n, g }))} fmt={v => v + '건'} onPick={r => openReviews('비슷한 불만', r.g.ids)} /> : <Empty title="묶을 만큼 비슷한 불만이 없습니다" />}</Card>
    </div></>
}
const SHORT = { urgent: '즉시 개선', quality: '품질', feature: '기능 요청', design: '디자인', price: '가격·구성', new: '신제품 아이디어' }

// 대상 제품·기간의 제안을 준비한다. 저장된 AI 결과가 있으면 그것을, 없으면 규칙 기반 초안을 쓴다.
export function usePlan(target) {
  const { data, view, rng, scope, period } = useApp()
  return useMemo(() => {
    const t = view.products.find(p => p.id === target), base = t ? sub(view, p => p.id === t.id) : view, only = view.products.length === 1 ? view.products[0] : null
    const key = (t?.id || scope) + '-' + (period === 'custom' ? rng.from + '-' + rng.to : period + 'd'), saved = data.insights[key], x = t || only
    return { key, base, name: x ? `${x.brand} ${x.name}` : '전체 제품', plan: saved?.plan || draft(base), saved, ix: index(base) }
  }, [data, view, target, rng])
}
// 빈도·영향도·신뢰 수준 한 줄. 원문은 눌러서 본다
const Evidence = ({ x, ix, good }) => {
  const { openReviews, data } = useApp(), e = ix[x.k], ev = (x.ev || []).filter(id => data.reviews.some(r => r.id === id)); if (!e && !ev.length) return null
  return <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2"><button className="ghost min-h-10 text-sm font-semibold" onClick={() => openReviews(x.k || x.title, e ? e.ids : ev, x.k)}>근거 리뷰 {e ? e.n : ev.length}건</button>{e && <>{!good && <Level v={e.impact} />}<Conf v={e.conf} /></>}</div>
}
export function Proposals() {
  const { view, data, ai, store, run, go } = useApp(), [target, setTarget] = useState('all'), [busy, setBusy] = useState(false), P = usePlan(target), n = P.base.reviews.length
  const gen = async () => { setBusy(true); await run(async () => { const { prompt, refs } = buildPrompt(P.base, P.name), plan = clean(await ai.ai(prompt), refs); await store.saveInsight(P.key, { plan, at: new Date().toISOString(), n, from: view.rng.from, to: view.rng.to }) }, 'AI 제안을 만들었습니다.'); setBusy(false) }
  const opts = view.products, order = ['긴급', '단기', '중장기'], pl = P.plan
  return <><Head title="AI 제품 개선과 신제품 제안" desc="리뷰, 불만 요인, 고객 요청을 합쳐 다음에 할 일을 제안합니다."><select id="target" aria-label="대상 제품" className="field !w-auto max-w-full" value={target} onChange={e => setTarget(e.target.value)}><option value="all">{opts.length === 1 ? opts[0].name : '전체 제품'}</option>{opts.length > 1 && opts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="btn ai" disabled={busy || n < 5 || !store.canWrite} onClick={gen}><Sparkles size={17} />{busy ? 'AI가 분석하는 중' : P.saved ? 'AI로 다시 분석' : 'AI로 심층 분석'}</button></Head>
    {!n ? <NoReviews /> : <><SmallSample n={n} />
      <section className="mb-6 rounded-xl bg-violetbg p-5 sm:p-6"><div className="flex flex-wrap items-center gap-2"><Badge tone={pl.source === 'ai' ? 'violet' : 'gray'}>{pl.source === 'ai' ? 'AI(LLM) 분석' : '규칙 기반 초안'}</Badge><span className="text-sm text-sub">{P.name} · 리뷰 {F.n(n)}건 · 표본 {sample(n).label}{P.saved && ` · ${P.saved.from} ~ ${P.saved.to} 데이터로 ${new Date(P.saved.at).toLocaleString('ko-KR')}에 분석`}</span></div><p className="m-0 mt-2 max-w-[860px] text-[17px] leading-relaxed">{pl.summary || '집계 결과로 만든 초안입니다. "AI로 심층 분석"을 누르면 리뷰 원문을 읽고 추정 원인과 실행 방법까지 구체화합니다.'}</p>{P.saved && P.saved.n !== n && <p className="mb-0 mt-2 text-sm font-semibold text-amber">분석 이후 리뷰가 {P.saved.n}건에서 {n}건으로 바뀌었습니다. 다시 분석해 주세요.</p>}<p className="mb-0 mt-3 text-sm text-sub">발생 빈도, 영향도, 신뢰 수준은 AI가 아니라 실제 리뷰 집계로 계산합니다. 원인과 실행안은 가설이므로 담당자 검토가 필요합니다.</p></section>
      <h2 className="mb-3 text-xl font-extrabold text-navy">문제와 해결 방안</h2>
      <div className="mb-8 grid items-start gap-5 lg:grid-cols-3">{order.map(t => { const L = pl.improvements.filter(x => x.tier === t); return <section key={t} className="rounded-xl bg-tint p-4"><header className="mb-3 flex items-center justify-between"><h3 className="m-0 flex items-center gap-2 text-base"><Tier v={t} />개선</h3><b>{L.length}</b></header><div className="flex flex-col gap-3">{L.map((x, i) => <article key={i} className="rounded-lg bg-white p-4"><Badge>{x.area}</Badge><h4 className="m-0 mt-2 text-base font-bold leading-snug">{x.title}</h4>{x.problem && <p className="m-0 mt-1 text-sub">추정 원인: {x.problem}</p>}<p className="m-0 mt-1">{x.detail}</p><Evidence x={x} ix={P.ix} /></article>)}{!L.length && <p className="m-0 text-sub">해당 항목이 없습니다.</p>}</div></section> })}</div>
      <h2 className="mb-3 text-xl font-extrabold text-navy">유지할 강점</h2>
      {pl.strengths.length ? <div className="mb-8 grid gap-5 lg:grid-cols-3">{pl.strengths.map((x, i) => <article key={i} className="card"><Badge tone="blue">{x.tag}</Badge><h3 className="m-0 mt-2 text-base font-bold">{x.title}</h3><p className="m-0 mt-1">{x.detail}</p><Evidence x={x} ix={P.ix} good /></article>)}</div> : <div className="mb-8"><Empty title="근거가 될 리뷰가 부족합니다" /></div>}
      <h2 className="mb-3 text-xl font-extrabold text-navy">신제품 개발 제안</h2>
      {pl.common && pl.news.length > 0 && <p className="mb-4 mt-0 max-w-[860px]">{pl.common}</p>}
      {pl.news.length ? <div className="grid gap-5 lg:grid-cols-3">{pl.news.map((x, i) => <article key={i} className="card !border-violet/40"><h3 className="m-0 text-[17px] font-bold leading-snug text-violet">{x.title}</h3><dl className="m-0 mt-3 flex flex-col gap-2.5">{[['미충족 수요', x.need], ['예상 고객층', x.target], ['차별화 전략', x.diff]].filter(r => r[1]).map(([a, b]) => <div key={a}><dt className="text-[13px] font-semibold text-sub">{a}</dt><dd className="m-0">{b}</dd></div>)}</dl><Evidence x={x} ix={P.ix} /></article>)}</div> : <Empty title="신제품으로 이어질 요청이 아직 없습니다">"~있으면 좋겠어요" 같은 요청이 담긴 리뷰가 쌓이면 제안합니다.</Empty>}
      <div className="mt-8"><button className="btn primary" onClick={() => go('report')}>이 내용으로 보고서 만들기</button></div></>}</>
}
