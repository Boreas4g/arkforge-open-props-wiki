import { useCallback, useState } from 'react'
import { ArrowUpRight, Shapes, PackageOpen, ArrowDown } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useInfiniteLoad } from '@/hooks/use-infinite-load'

export default function Derivatives() {
  const { data, openOperator } = useApp()
  const derivatives = data?.derivatives || []
  const projectCount = derivatives.reduce((sum, item) => sum + item.projectCount, 0)
  const creatorCount = new Set(derivatives.flatMap(item => item.skins.flatMap(skin => skin.props.map(prop => prop.creatorId)))).size
  const [visible, setVisible] = useState(6)
  const loadMore = useCallback(() => setVisible(count => Math.min(count + 6, derivatives.length)), [derivatives.length])
  const sentinel = useInfiniteLoad(visible < derivatives.length, loadMore)
  return (
    <div className="page-pad derivatives-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">DERIVATIVE ARCHIVE / 衍生档案</div><h1>万千的珍奇，云泥的工巧<br />创意永无止境</h1><p>有形的重量，无边的想象</p></div>
        <div className="heading-note">当前 {derivatives.length} 个衍生类别：{derivatives.map(item => item.name).join('、')}。<br />新的衍生内容会继续归入这里。</div>
      </section>
      <div className="derivative-stats">
        <div><Shapes size={18} /><strong>{derivatives.length}</strong><span>衍生类别</span></div>
        <div><PackageOpen size={18} /><strong>{projectCount}</strong><span>开源项目</span></div>
        <div><strong>{creatorCount}</strong><span>相关创作者</span></div>
      </div>
      {derivatives.length ? <div className="derivative-grid">
        {derivatives.slice(0, visible).map((item, index) => (
          <button className="derivative-card" key={item.id} onClick={() => openOperator(item.id)}>
            <div className="derivative-cover">
              <img src={item.avatar} alt={`${item.name}衍生品封面`} />
              <span>DERIVATIVE / {String(index + 1).padStart(2, '0')}</span>
              <i>独立大类</i>
            </div>
            <div className="derivative-card-copy">
              <div><span>{item.profession}</span><ArrowUpRight size={19} /></div>
              <h2>{item.name}</h2>
              <p>{item.nameEn}</p>
              <div className="derivative-card-meta"><span><strong>{item.projectCount}</strong> 个开源项目</span><span>{item.completion}% 已开源</span></div>
            </div>
          </button>
        ))}
        <div className="load-sentinel" ref={sentinel} aria-hidden="true" />
        {visible < derivatives.length && <div className="load-more"><span>已显示 {visible} / {derivatives.length}</span><button className="button secondary" onClick={loadMore}>加载更多衍生品<ArrowDown size={15} /></button></div>}
      </div> : <div className="page-empty"><Shapes size={32} /><h2>衍生品正在整理</h2><p>新的衍生内容会在分类确认后出现在这里。</p></div>}
    </div>
  )
}