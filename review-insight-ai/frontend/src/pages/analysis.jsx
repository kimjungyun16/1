import React, { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useApp, Card, Head, Empty, NoTraffic, Bars, Lines, Donut, HBars, Diverge, Legend, Tabs, ReviewItem, C, cx, LABEL } from '../ui'
import { kpi, trend, hourly, weekly, heat, byProduct, byBrand, aspects, keywords, related, keyTrend, sub, comparable, sample, F } from '../metrics'
import { headline, uncertain } from '../ai'
import { AccuracyCard } from './label'

const Delta = ({ now, was, pct, good = 1, dig = 1, off }) => { if (off) return <span className="text-[13px] text-sub">분류 방식이 달라 비교 안 함</span>; if (now == null || was == null || (!pct && !was)) return <span className="text-[13px] text-sub">이전 기간 없음</span>; const d = pct ? (now - was) * 100 : (now - was) / was * 100; if (Math.abs(d) < .05) return <span className="text-[13px] text-sub">이전 기간과 같음</span>; return <span className={cx('text-[13px] font-semibold', d * good > 0 ? 'text-green' : 'text-red')}>{d > 0 ? '▲' : '▼'} {Math.abs(d).toFixed(dig)}{pct ? '%p' : '%'}</span> }
export const NoReviews = () => { const { mode, go, data } = useApp(); return <Empty title={data.reviews.length ? '이 기간에는 리뷰가 없습니다' : '아직 올린 리뷰가 없습니다'} action={mode === 'live' && !data.reviews.length && <button className="btn primary mt-2" onClick={() => go('reviews')}>리뷰 파일 올리기</button>}>{data.reviews.length ? '위에서 기간이나 제품 범위를 바꿔 보세요.' : 'CSV 또는 Excel 파일을 올리면 이 화면이 바로 채워집니다.'}</Empty> }
export const SmallSample = ({ n }) => n > 0 && !sample(n).ok ? <p className="m-0 mb-5 rounded-lg bg-amberbg px-4 py-3 text-amber"><b>리뷰가 {n}건뿐입니다.</b> 30건 미만의 결과는 참고용으로만 보고 결론으로 쓰지 마세요.</p> : null

export function Dashboard() {
  const { view, go, openReviews } = useApp(), k = kpi(view.reviews, view.traffic), p = kpi(view.prev, view.prevTraffic)
  const T = useMemo(() => trend(view), [view]), P = byProduct(view)
  const hl = useMemo(() => headline(view), [view])
  const cards = [['전체 리뷰', F.n(k.n), <Delta now={k.n} was={p.n} />], ['평균 별점', F.star(k.rating), <Delta now={k.rating} was={p.rating} />], ['긍정 리뷰 비율', F.pct(k.pos), <Delta now={k.pos} was={p.pos} pct off={!comparable(view.reviews, view.prev)} />], ['부정 리뷰 비율', F.pct(k.neg), <Delta now={k.neg} was={p.neg} pct good={-1} off={!comparable(view.reviews, view.prev)} />], ['조회수', k.views == null ? null : F.n(k.views), <Delta now={k.views} was={p.views} />], ['구매 전환율', k.cvr == null ? null : F.pct(k.cvr, 2), <Delta now={k.cvr} was={p.cvr} pct dig={2} />], ['분석 대상 제품', F.n(view.products.length), <span className="text-[13px] text-sub">브랜드 {new Set(view.products.map(p => p.brand)).size}개</span>]]
  if (!k.n && k.views == null) return <><Head title="통합 대시보드" /><NoReviews /></>
  return <>
    {hl && <section className="mb-5 rounded-xl bg-navy p-6 text-white sm:p-8"><h1 className="m-0 max-w-[820px] text-[26px] font-extrabold leading-tight sm:text-[32px]">{hl.t}</h1><p className="m-0 mt-2 text-[#cfd8f3]">{hl.d}</p><div className="mt-5 flex flex-wrap gap-2">{hl.k && <button className="btn bg-white text-navy" onClick={() => { const ids = view.reviews.filter(r => r.a.cl.some(c => c.k.includes(hl.k))).map(r => r.id); openReviews(hl.k, ids, hl.k) }}>근거 리뷰 보기</button>}<button className="btn border border-[#5c6fae] text-white hover:bg-navy2" onClick={() => go('proposals')}>개선 제안 보기 <ArrowRight size={17} /></button></div></section>}
    <SmallSample n={k.n} />
    <div className="card mb-5 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 xl:grid-cols-7">{cards.map(([t, v, d]) => <div key={t}><div className="text-sm text-sub">{t}</div>{v == null ? <><div className="my-1 text-[18px] font-bold leading-[1.6]">데이터 미수집</div><span className="text-[13px] text-sub">유입 파일 필요</span></> : <><div className="my-0.5 text-[26px] font-extrabold leading-tight">{v}</div>{d}</>}</div>)}</div>
    <p className="-mt-3 mb-5 text-[13px] text-sub">▲▼는 바로 앞의 같은 길이 기간과 비교한 변화입니다.</p>
    <div className="grid gap-5">
      <Card title="기간별 리뷰 추이" right={<Legend items={[['긍정', C.pos], ['중립', C.neu], ['부정', C.neg]]} />}><Bars data={T} stack series={[['pos', '긍정', C.pos], ['neu', '중립', C.neu], ['neg', '부정', C.neg]]} h={300} /></Card>
      <Card title="제품별 성과"><div className="scroll"><table className="tbl"><thead><tr><th>제품</th>{['리뷰', '평균 별점', '조회수', '구매 건수', '전환율'].map(h => <th key={h} className="num">{h}</th>)}</tr></thead><tbody>{P.map(x => <tr key={x.p.id}><td className="min-w-[120px] font-semibold">{x.p.name}</td>{[F.n(x.n), F.star(x.rating), x.views == null ? '미수집' : F.n(x.views), x.orders == null ? '미수집' : F.n(x.orders), x.cvr == null ? '미수집' : F.pct(x.cvr, 2)].map((v, i) => <td key={i} className={cx('num', v === '미수집' && 'text-sub')}>{v}</td>)}</tr>)}</tbody></table></div></Card>
    </div></>
}

export function Sentiment() {
  const { view, openReviews } = useApp(), [by, setBy] = useState('product')
  const k = kpi(view.reviews, []), p = kpi(view.prev, []), A = useMemo(() => aspects(view.reviews), [view]), T = useMemo(() => trend(view), [view]), low = useMemo(() => uncertain(view.reviews), [view])
  if (!k.n) return <><Head title="만족도·감성 분석" /><NoReviews /></>
  const groups = by === 'product' ? byProduct(view).map(x => ({ name: x.p.name, ...x })) : byBrand(view).map(x => ({ name: x.brand, ...x }))
  return <><Head title="고객 만족도와 감성" desc="리뷰를 문장으로 나눠 긍정·부정을 판정하고 10개 항목으로 분류합니다." /><SmallSample n={k.n} />
    <div className="grid gap-5 xl:grid-cols-3">
      <Card title="고객 만족도 점수" note="리뷰 내용 60%, 별점 40% 반영"><div className="flex items-baseline gap-2"><b className="text-[60px] font-extrabold leading-none text-navy">{F.one(k.csat)}</b><span className="text-sub">/ 100</span></div><div className="mt-3"><Delta now={k.csat} was={p.csat} off={!comparable(view.reviews, view.prev)} /> <span className="text-[13px] text-sub">이전 기간 대비</span></div><div className="mt-5 h-3 rounded bg-tint"><i className="block h-full rounded bg-blue" style={{ width: k.csat + '%' }} /></div><p className="mb-0 mt-3 text-sm text-sub">50점은 긍정과 부정이 비슷한 상태입니다.</p></Card>
      <Card title="리뷰 감성"><Donut center={F.n(k.n)} sub="리뷰" items={[['pos', k.posN], ['neu', k.neuN], ['neg', k.negN]].map(([l, value]) => ({ l, label: LABEL[l], value, color: C[l] }))} onPick={i => openReviews(i.label, view.reviews.filter(r => r.a.l === i.l).map(r => r.id))} /></Card>
      <Card title="기간별 만족도 변화"><Lines data={T} series={[['csat', '만족도', C.main]]} domain={[0, 100]} h={220} fmt={v => v + '점'} /></Card>
      <Card className="xl:col-span-2" title="만족·불만족 원인" note="막대를 누르면 해당 리뷰가 열립니다. 오른쪽 수치는 긍정 비율입니다." right={<Legend items={[['부정', C.neg], ['긍정', C.pos]]} />}><Diverge rows={A} onPick={(r, l) => openReviews(`${r.label} ${LABEL[l]}`, r[l + 'Ids'])} /></Card>
      <Card title={by === 'product' ? '제품별 감성' : '브랜드별 감성'} right={<Tabs label="묶음 기준" value={by} onChange={setBy} items={[['product', '제품'], ['brand', '브랜드']]} />}><div className="flex flex-col gap-4">{groups.filter(g => g.n).sort((a, b) => b.csat - a.csat).map(g => <div key={g.name}><div className="flex justify-between gap-2 text-sm"><b>{g.name}</b><span className="flex items-center gap-3"><b>{F.one(g.csat)}점</b></span></div><div className="mt-1.5 flex h-4 gap-0.5" role="img" aria-label={`긍정 ${F.pct(g.pos)}, 중립 ${F.pct(g.neu)}, 부정 ${F.pct(g.neg)}`}>{['pos', 'neu', 'neg'].map(l => g[l] > 0 && <i key={l} style={{ width: g[l] * 100 + '%', background: C[l] }} />)}</div><div className="mt-1 text-[13px] text-sub">긍정 {F.pct(g.pos, 0)} · 중립 {F.pct(g.neu, 0)} · 부정 {F.pct(g.neg, 0)}</div></div>)}</div></Card>
      <AccuracyCard />
      <Card className="xl:col-span-3" title="먼저 확인할 리뷰" note="별점과 내용이 다르거나 분류 근거가 부족한 리뷰입니다. 틀렸으면 분류를 고쳐 주세요.">{low.slice(0, 6).map(r => <ReviewItem key={r.id} r={r} />)}{!low.length && <Empty title="먼저 확인할 리뷰가 없습니다" />}</Card>
    </div></>
}

export function Keywords() {
  const { view, openReviews } = useApp(), [pick, setPick] = useState(null)
  const all = useMemo(() => keywords(view.reviews), [view]), KW = all.filter(k => k.topic), words = all.filter(k => !k.topic).slice(0, 42)
  if (!view.reviews.length) return <><Head title="주요 키워드 분석" /><NoReviews /></>
  const sel = KW.find(k => k.k === pick) || KW.find(k => k.pol < 0) || KW[0], rel = sel ? related(view.reviews, sel) : [], mx = Math.max(...words.map(k => k.n), 1)
  const top = s => KW.filter(k => k.pol === s).slice(0, 10).map(k => ({ label: k.k, v: s > 0 ? k.pos : k.neg, kw: k }))
  const col = p => p > 0 ? 'text-blue' : p < 0 ? 'text-red' : 'text-sub', open = k => { if (k.topic) setPick(k.k); openReviews(`"${k.k}"`, k.ids, k.k) }
  const cloud = words.map((k, i) => ({ k, o: (i * 17) % 42 })).sort((a, b) => a.o - b.o)
  const names = KW.slice(0, 8), prods = view.products.filter(p => view.reviews.some(r => r.productId === p.id))
  return <><Head title="주요 키워드" desc="키워드를 누르면 그 말이 나온 실제 리뷰를 볼 수 있습니다." /><SmallSample n={view.reviews.length} />
    {!KW.length ? <Empty title="찾은 키워드가 없습니다" /> : <div className="grid gap-5 xl:grid-cols-2">
      <Card className="xl:col-span-2" title="고객이 쓴 단어" note="리뷰에서 자동으로 뽑은 단어입니다. 글자가 클수록 많이 나왔습니다." right={<Legend items={[['긍정', '#2456e6'], ['부정', '#cf3137']]} />}><div className="flex min-h-[220px] flex-wrap items-center justify-center gap-x-4 gap-y-0 py-2">{!cloud.length && <span className="text-sub">3회 이상 나온 단어가 없습니다.</span>}{cloud.map(({ k }) => <button key={k.k} onClick={() => open(k)} title={`${k.n}건`} className={cx('rounded px-1 font-bold leading-[1.35] hover:bg-tint', col(k.pol))} style={{ fontSize: 14 + Math.sqrt(k.n / mx) * 34 }}>{k.k}</button>)}</div></Card>
      <Card title="만족 주제"><HBars rows={top(1)} color={C.pos} fmt={v => v + '건'} onPick={r => open(r.kw)} /></Card>
      <Card title="불만 주제">{top(-1).length ? <HBars rows={top(-1)} color={C.neg} fmt={v => v + '건'} onPick={r => open(r.kw)} /> : <Empty title="불만 주제가 없습니다" />}</Card>
      <Card title={`"${sel.k}" 언급 변화`} right={<select id="kw" aria-label="키워드 선택" className="field !w-auto max-w-[200px]" value={sel.k} onChange={e => setPick(e.target.value)}>{KW.slice(0, 40).map(k => <option key={k.k}>{k.k}</option>)}</select>}><Lines data={keyTrend(view, sel.k)} series={[['n', '언급', sel.pol < 0 ? C.neg : C.main]]} fmt={v => v + '건'} /></Card>
      <Card title={`"${sel.k}"와(과) 함께 나온 주제`} note="연관도 1보다 크면 우연보다 자주 같이 나온다는 뜻입니다.">{rel.length ? <table className="tbl"><thead><tr><th>주제</th><th className="num">함께 언급</th><th className="num">연관도</th></tr></thead><tbody>{rel.map(r => <tr key={r.k}><td><button className={cx('font-semibold hover:underline', col(r.pol))} onClick={() => setPick(r.k)}>{r.k}</button></td><td className="num">{r.co}건</td><td className="num">{r.lift.toFixed(1)}배</td></tr>)}</tbody></table> : <Empty title="함께 나온 주제가 부족합니다" />}</Card>
      <Card className="xl:col-span-2" title="제품별 주제 비교" note="제품 리뷰 중 해당 주제가 나온 비율입니다. 진할수록 비율이 높습니다."><div className="scroll"><table className="tbl"><thead><tr><th>제품</th>{names.map(k => <th key={k.k} className="num">{k.k}</th>)}</tr></thead><tbody>{prods.map(p => { const R = view.reviews.filter(r => r.productId === p.id), s = new Set(R.map(r => r.id)); return <tr key={p.id}><td className="whitespace-nowrap font-semibold">{p.name}</td>{names.map(k => { const ids = k.ids.filter(i => s.has(i)), v = ids.length / R.length; return <td key={k.k} className="num !p-1"><button disabled={!ids.length} onClick={() => openReviews(`${p.name} "${k.k}"`, ids, k.k)} className="min-h-10 w-full rounded px-2 text-right disabled:opacity-100" style={{ background: `rgba(${k.pol < 0 ? '229,72,77' : '36,86,230'},${Math.min(.42, v * 1.3)})` }}>{F.pct(v, 0)}</button></td> })}</tr> })}</tbody></table></div></Card>
    </div>}</>
}

export function Timing() {
  const { view } = useApp(), [m, setM] = useState('cvr'), H = useMemo(() => hourly(view), [view]), W = useMemo(() => weekly(view), [view]), G = useMemo(() => heat(view), [view]), T = useMemo(() => trend(view), [view])
  const M = [['cvr', '구매 전환율', 'cvr'], ['v', '조회수', 'views'], ['o', '구매 건수', 'orders']], mt = M.find(x => x[0] === m), fm = v => m === 'cvr' ? v + '%' : F.n(v)
  const k = kpi([], view.traffic), has = view.traffic.length > 0, missing = view.products.filter(p => !view.traffic.some(t => t.productId === p.id))
  const avgV = (k.views || 0) / 24, ok = H.rows.filter(r => r.views > avgV * .3), top = [...ok].sort((a, b) => b.cvr - a.cvr)[0], lost = H.rows.filter(r => r.views > avgV && r.cvr < k.cvr * 100).sort((a, b) => b.views - a.views)[0], peak = [...H.rows].sort((a, b) => b.views - a.views)[0]
  const cells = G.flatMap(r => r.cells), mx = Math.max(...cells.map(c => m === 'v' ? c.v : m === 'o' ? c.o : c.cvr || 0), 1e-9)
  return <><Head title="시간대별 조회·구매 전환 분석" desc="조회수와 구매 건수를 이어 관심이 구매로 바뀌는 시간대를 찾습니다." />
    {has && missing.length > 0 && <p className="m-0 mb-5 rounded-lg bg-tint px-4 py-3 text-sm"><b>데이터 미수집:</b> {missing.map(p => p.name).join(', ')}. 아래 조회·구매 수치에 포함하지 않았습니다.</p>}
    {!has ? <div className="mb-5"><NoTraffic /></div> : <>
      {H.hasTraffic && top && <div className="card mb-5 grid gap-6 sm:grid-cols-3"><div><div className="text-sm text-sub">조회가 가장 많은 시간</div><b className="text-[26px] font-extrabold">{peak.label}</b><div className="text-sm text-sub">{F.n(peak.views)}회</div></div><div><div className="text-sm text-sub">전환율이 가장 높은 시간</div><b className="text-[26px] font-extrabold">{top.label}</b><div className="text-sm text-sub">{top.cvr}% (전체 {F.pct(k.cvr, 2)})</div></div><div><div className="text-sm text-sub">조회는 많지만 덜 사는 시간</div><b className="text-[26px] font-extrabold">{lost ? lost.label : '없음'}</b><div className="text-sm text-sub">{lost ? `전환율 ${lost.cvr}%. 할인·후기 노출을 시험해 볼 만합니다.` : '평균 이상 조회 시간대의 전환율이 모두 양호합니다.'}</div></div></div>}
      <div className="mb-3 flex flex-wrap items-center gap-3"><b>볼 지표</b><Tabs label="지표" value={m} onChange={setM} items={M.map(x => [x[0], x[1]])} /></div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title={`시간대별 ${mt[1]}`}>{H.hasTraffic ? <Bars data={H.rows} series={[[mt[2], mt[1], C.main]]} fmt={fm} unit={m === 'cvr' ? '%' : ''} /> : <NoTraffic what="시간 열이 있는 유입 데이터" />}</Card>
        <Card title={`요일별 ${mt[1]}`}><Bars data={W} series={[[mt[2], mt[1], C.main]]} fmt={fm} unit={m === 'cvr' ? '%' : ''} /></Card>
        {H.hasTraffic && <Card className="xl:col-span-2" title="요일과 시간대를 함께 보기" note="진할수록 값이 큽니다."><div className="scroll"><div className="grid min-w-[680px] grid-cols-[28px_repeat(24,1fr)] gap-0.5 text-center text-xs"><span />{Array.from({ length: 24 }, (_, i) => <span key={i} className="text-sub">{i}</span>)}{G.map(r => <React.Fragment key={r.label}><b className="self-center">{r.label}</b>{r.cells.map((c, h) => { const v = m === 'v' ? c.v : m === 'o' ? c.o : c.cvr || 0; return <i key={h} title={`${r.label} ${h}시 · 조회 ${F.n(c.v)} · 구매 ${F.n(c.o)} · 전환율 ${F.pct(c.cvr, 2)}`} className="h-8 rounded-sm" style={{ background: `rgba(36,86,230,${.06 + v / mx * .9})` }} /> })}</React.Fragment>)}</div></div></Card>}
        <Card className="xl:col-span-2" title="기간별 구매 추이"><Lines data={T} series={[['orders', '구매 건수', C.main]]} fmt={v => F.n(v) + '건'} /></Card>
      </div></>}
    <div className="mt-5"><Card title="리뷰 작성 시간대" note="작성 시각이 있는 리뷰만 셉니다. 구매 시간이 아니라 리뷰를 쓴 시간입니다.">{H.hasReviewHour ? <Bars data={H.rows} series={[['reviews', '리뷰', C.main]]} /> : <Empty title="데이터 미수집">올린 리뷰에 작성 시각이 없습니다.</Empty>}</Card></div></>
}
