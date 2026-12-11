import { Link, Route, Routes } from 'react-router'
import Layout from '@/components/Layout'
import Home from '@/pages/Home'
import Creators from '@/pages/Creators'
import CreatorProfile from '@/pages/CreatorProfile'
import Derivatives from '@/pages/Derivatives'
import Wishes from '@/pages/Wishes'
import Inbox from '@/pages/Inbox'
import Photos from '@/pages/Photos'
import Studio from '@/pages/Studio'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/derivatives" element={<Derivatives />} />
        <Route path="/creators" element={<Creators />} />
        <Route path="/creators/:id" element={<CreatorProfile />} />
        <Route path="/wishes" element={<Wishes />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/photos" element={<Photos />} />
        <Route path="/studio" element={<Studio />} />
        <Route path="*" element={<div className="studio-gate"><div className="section-code">ERROR / 404</div><h1>这条档案路径不存在</h1><p>返回干员图鉴，继续寻找开源道具。</p><Link className="button primary" to="/">返回干员图鉴</Link></div>} />
      </Route>
    </Routes>
  )
}