import React, { useMemo, useState } from 'react'
import { Sparkles, Check } from 'lucide-react'
import { useApp, Card, Modal, Tabs, Badge, Empty, cx, LABEL } from '../ui'
import { F } from '../metrics'
import { TOPIC, topicsOf, wishesOf } from '../engine'
import { pending, NEG, POS, WISHES, BATCH, accuracy, drawSample } from '../classify'

// 분류 상태와 AI 전체 분류 실행
export function EngineBar({ full }) {
  const { view, data, store, job, startJob, stopJob } = useApp(), rows = view.reviews, todo = useMemo(() => pending(rows), [rows]), all = useMemo(() => pending(data.reviews), [data])
  if (!rows.length) return null
  const n = s => rows.filter(r => (r.a.src || 'rule') === s).length, ai = n('ai'), h = n('h'), rule = n('rule')
  if (!full) return !job && !rule ? null : <p aria-label="리뷰 분류 상태" className="m-0 mb-5 flex flex-wrap items-center gap-x-3 text-sm text-sub">{job ? <>AI 분류 중 {F.n(job.done)} / {F.n(job.total)}건 <button className="ghost min-h-9 font-semibold" onClick={stopJob}>중지</button></> : <>AI 분류 전 리뷰 {F.n(rule)}건 포함 <button className="ghost min-h-9 font-semibold !text-violet" disabled={!store.canWrite} onClick={() => startJob(store, todo)}>AI로 분류</button></>}</p>
  return <section aria-label="리뷰 분류 상태" className={cx('mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl px-4 py-3', rule ? 'bg-violetbg' : 'bg-tint')}>
    <div className="flex-1 basis-[300px]"><div className="flex h-2 gap-0.5 overflow-hidden rounded" role="img" aria-label={`AI ${ai}건, 직접 확인 ${h}건, 규칙 사전 ${rule}건`}>{[[ai, '#6d3fd1'], [h, '#0c7a4d'], [rule, '#b9c3d9']].map(([v, c]) => v > 0 && <i key={c} style={{ width: v / rows.length * 100 + '%', background: c }} />)}</div>
      <p className="m-0 mt-2 text-sm">{job ? <b>AI가 분류하는 중입니다. {F.n(job.done)} / {F.n(job.total)}건</b> : rule ? <><b>{F.n(rule)}건은 규칙 사전으로만 분류했습니다.</b> 주제를 놓치거나 잘못 읽을 수 있어 AI 분류를 권합니다.</> : <b>이 범위의 리뷰를 모두 AI 또는 사람이 분류했습니다.</b>} <span className="text-sub">AI {F.n(ai)} · 직접 확인 {F.n(h)} · 규칙 {F.n(rule)}</span></p></div>
    {job ? <button className="btn line" onClick={stopJob}>중지</button> : all.length > 0 && <div className="sm:text-right">{todo.length > 0 && <button className="btn ai" disabled={!store.canWrite} onClick={() => startJob(store, todo)}><Sparkles size={17} />AI로 {F.n(todo.length)}건 분류</button>}<div className="mt-1 text-[13px] text-sub">{todo.length > 0 && `AI 요청 약 ${F.n(Math.ceil(todo.length / BATCH))}회`}{all.length > todo.length && <button className="ghost ml-2 min-h-9 font-semibold" disabled={!store.canWrite} onClick={() => startJob(store, all)}>다른 기간까지 전체 {F.n(all.length)}건(약 {F.n(Math.ceil(all.length / BATCH))}회)</button>}</div></div>}
  </section>
}

const Chips = ({ title, items, sel, toggle, tone }) => <fieldset className="m-0 border-0 p-0"><legend className="mb-1.5 text-sm font-semibold">{title}</legend><div className="flex flex-wrap gap-1.5">{items.map(k => { const on = sel.includes(k); return <button type="button" key={k} aria-pressed={on} onClick={() => toggle(k)} className={cx('inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-sm', on ? tone + ' font-semibold' : 'border-line text-sub hover:bg-tint')}>{on && <Check size={14} />}{k}</button> })}</div></fieldset>
function LabelForm({ r, blind, onSave, onReset, saveText }) {
  const t0 = topicsOf(r.a).filter(([k]) => TOPIC[k] && !TOPIC[k].general), w0 = wishesOf(r.a), [l, setL] = useState(blind ? null : r.a.l), [t, setT] = useState([...new Set(t0.map(x => x[0]))]), [w, setW] = useState([...new Set(w0.map(x => x[0]))]), [busy, setBusy] = useState(false)
  const flip = (s, set) => k => set(s.includes(k) ? s.filter(x => x !== k) : [...s, k]), at = (list, k) => [k, list.find(x => x[0] === k)?.[1] ?? 0]
  const save = async () => { setBusy(true); await onSave({ l, t: t.map(k => at(t0, k)), w: w.map(k => at(w0, k)), s: blind || !!r.h?.s }); setBusy(false) }
  return <div className="flex flex-col gap-5"><p className="m-0 rounded-lg bg-tint p-4 text-[17px] leading-relaxed">{!blind && r.rating && <b className="mr-2">★{r.rating}</b>}{r.content}</p>
    <div><b className="mb-1.5 block text-sm">전체 감성</b><Tabs label="감성" value={l} onChange={setL} items={Object.entries(LABEL)} /></div>
    {(!blind || l) && <><Chips title="불만" items={NEG} sel={t} toggle={flip(t, setT)} tone="border-red bg-redbg text-red" /><Chips title="만족" items={POS} sel={t} toggle={flip(t, setT)} tone="border-blue bg-bluebg text-blue" /><Chips title="고객이 바라는 점" items={WISHES} sel={w} toggle={flip(w, setW)} tone="border-violet bg-violetbg text-violet" /></>}
    <div className="sticky bottom-0 -mx-6 -mb-5 flex flex-wrap justify-end gap-2 border-t border-line bg-white px-6 py-4">{r.h && !blind && <button className="btn line mr-auto" disabled={busy} onClick={onReset}>직접 수정 취소</button>}<button className="btn primary" disabled={!l || busy} onClick={save}>{saveText}</button></div></div>
}
export function FixModal({ r, onClose }) {
  const { store, run } = useApp()
  return <Modal wide title="분류 수정" onClose={onClose}><LabelForm r={r} saveText="저장" onSave={async h => { if (await run(() => store.annotate({ [r.id]: { h } }), '분류를 고쳤습니다. 집계에 바로 반영됩니다.')) onClose() }} onReset={async () => { if (await run(() => store.annotate({ [r.id]: { h: null } }), '직접 수정을 취소했습니다.')) onClose() }} /></Modal>
}
function CheckModal({ onClose }) {
  const { store, data, run } = useApp(), [list] = useState(() => drawSample(data.reviews)), [i, setI] = useState(0), r = list[i]
  return <Modal wide title={r ? `정확도 확인 ${i + 1} / ${list.length}` : '정확도 확인 완료'} onClose={onClose}>{r ? <><p className="mt-0 text-sm text-sub">별점을 보지 말고 글만 읽고 감성을 고르세요. 그다음 표시된 주제가 맞는지 확인합니다. 언제든 닫아도 저장한 만큼 반영됩니다.</p><LabelForm key={r.id} r={r} blind saveText="저장하고 다음" onSave={async h => { if (await run(() => store.annotate({ [r.id]: { h } }))) setI(i + 1) }} /></> : <Empty title={`${list.length}건을 확인했습니다`} action={<button className="btn primary" onClick={onClose}>결과 보기</button>} />}</Modal>
}
export function AccuracyCard() {
  const { data, store } = useApp(), [open, setOpen] = useState(false), A = useMemo(() => accuracy(data.reviews), [data]), cols = [['규칙 사전', A.rule], ['AI 분류', A.ai]]
  return <Card className="xl:col-span-3" title="분류 정확도" note="무작위로 뽑은 리뷰를 사람이 확인한 결과와 비교합니다." right={<button className="btn line" disabled={!store.canWrite || !data.reviews.length} onClick={() => setOpen(true)}>무작위 30건 확인하기</button>}>
    {A.n > 0 && A.rule.n < 10 ? <Empty title={`${A.n}건 확인했습니다`}>10건부터 정확도를 표시합니다.{A.rule.n < A.n && ` 이 중 AI 분류와 비교할 수 있는 리뷰는 ${A.rule.n}건입니다.`}</Empty> : !A.n ? <Empty title="아직 측정하지 않았습니다">30건만 확인하면 이 리뷰에서 분류가 얼마나 맞는지 알 수 있습니다. AI 분류를 먼저 실행하면 규칙 사전과 나란히 비교합니다.</Empty> : <><div className="scroll"><table className="tbl"><thead><tr><th>항목</th>{cols.map(([c, x]) => <th key={c} className="num">{c} ({x.n}건)</th>)}</tr></thead><tbody>
      <tr><td>긍정·부정·중립을 맞힌 비율</td>{cols.map(([c, x]) => <td key={c} className="num"><b className="text-lg">{F.pct(x.sent, 0)}</b>{x.ci && <div className="text-[13px] text-sub">실제로는 {F.pct(x.ci[0], 0)}~{F.pct(x.ci[1], 0)} 범위</div>}</td>)}</tr>
      <tr><td>찾아낸 주제 중 맞는 비율</td>{cols.map(([c, x]) => <td key={c} className="num"><b>{F.pct(x.precision, 0)}</b></td>)}</tr><tr><td>실제 주제 중 찾아낸 비율</td>{cols.map(([c, x]) => <td key={c} className="num"><b>{F.pct(x.recall, 0)}</b></td>)}</tr></tbody></table></div>
      <p className="mb-0 mt-3 text-sm text-sub">{A.n < 30 ? `${A.n}건만 확인해 아직 참고 수준입니다. ` : ''}목록에서 골라 고친 리뷰는 결과를 왜곡할 수 있어 이 계산에서 뺍니다.{!A.ai.n && ' AI 분류를 거친 확인 리뷰가 없어 AI 정확도는 비어 있습니다.'}</p></>}
    {open && <CheckModal onClose={() => setOpen(false)} />}</Card>
}
export { Badge }
