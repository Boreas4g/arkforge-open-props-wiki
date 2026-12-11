export type PropType = 'makerworld' | 'baidu'
export type PropCategory = 'weapon' | 'accessory'

export interface PropItem {
  id: number
  skinId: string
  creatorId: number
  creatorName: string
  creatorAvatar?: string
  title: string
  type: PropType
  category: PropCategory
  url: string
  extractionCode: string
  description: string
  isDemo: boolean
  updatedAt?: string
}

export interface Skin {
  id: string
  operatorId: string
  name: string
  image: string
  sourceUrl: string
  props: PropItem[]
  wishCount: number
}

export interface Operator {
  id: string
  name: string
  nameEn: string
  rarity: number
  profession: string
  subProfession: string
  faction: string
  position: string
  avatar: string
  prtsUrl: string
  skins: Skin[]
  projectCount: number
  openSkins: number
  totalSkins: number
  completion: number
  wishCount: number
}

export interface Creator {
  id: number
  name: string
  bio: string
  avatar: string
  xhsUrl: string
  douyinUrl: string
  bilibiliUrl: string
  makerworldUrl: string
  wechatQr: string
  wechatId: string
  qq: string
  username?: string
  email?: string
  phone?: string
  role?: string
}

export interface User {
  id: number
  username?: string
  email?: string
  phone?: string
  displayName: string
  role: 'user' | 'admin' | 'creator'
  isSuper: boolean
  creatorId?: number
  activeRole: 'user' | 'admin' | 'creator'
}

export interface BootstrapData {
  operators: Operator[]
  derivatives: Operator[]
  creators: Creator[]
  wishedSkinIds: string[]
  stats: { operators: number; skins: number; projects: number; creators: number; wishes: number }
}

export interface StudioProp {
  id: number
  title: string
  type: PropType
  category: PropCategory
  url: string
  extractionCode: string
  description: string
  skinId: string
  creatorId: number
  creatorName: string
  skinName: string
  operatorName: string
  operatorAvatar: string
  updatedAt: string
}

export interface AuditLog {
  id: number
  action: string
  entity: string
  detail: string
  displayName: string
  createdAt: string
}

export interface AdminAccount {
  id: number
  username?: string
  email?: string
  phone?: string
  displayName: string
  role: 'user' | 'admin' | 'creator'
  isSuper: boolean
  creatorId?: number
  createdAt: string
}
