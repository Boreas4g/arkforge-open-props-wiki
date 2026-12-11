import { ArrowUpRight, BookOpen, Play, AtSign } from 'lucide-react'
import { useApp } from '@/context/AppContext'

export default function Creators() {
  const { data, openCreator } = useApp()
  return (
    <div className="page-pad creators-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">MAKER DIRECTORY / 创作者名录</div><h1>让开源的人，被看见<span>。</span></h1><p>每一件可下载的道具背后，都有一位愿意分享经验的创作者。</p></div>
        <div className="heading-note">创作者可自行维护社交账号与联系方式。<br />点击档案，查看他们的全部公开项目。</div>
      </section>
      <div className="creator-grid">
        {data?.creators.map((creator, index) => {
          const count = data.operators.reduce((sum, op) => sum + op.skins.reduce((inner, skin) => inner + skin.props.filter(prop => prop.creatorId === creator.id).length, 0), 0)
          return (
            <button className="creator-card" key={creator.id} onClick={() => openCreator(creator.id)}>
              <div className="creator-card-top"><span>MAKER / {String(index + 1).padStart(3, '0')}</span><ArrowUpRight size={19} /></div>
              <img src={creator.avatar} alt={`${creator.name}头像`} />
              <h2>{creator.name}</h2>
              <p>{creator.bio}</p>
              <div className="creator-card-meta"><span><strong>{count}</strong> 个公开项目</span><div>{creator.xhsUrl && <BookOpen size={15} />}{creator.douyinUrl && <Play size={15} />}{creator.bilibiliUrl && <AtSign size={15} />}</div></div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
