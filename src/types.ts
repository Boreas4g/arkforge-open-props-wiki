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
  avatar?: string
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
  releaseDate?: string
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

export type PhotoStatus = 'pending' | 'approved' | 'rejected'
export type TicketStatus = 'open' | 'replied' | 'closed'

export interface AppNotification {
  id: number
  type: string
  title: string
  body: string
  operatorId: string
  ticketId: number | null
  createdAt: string
  readAt: number | null
}

export interface CommunityPhoto {
  id: number
  propId: number
  title: string
  operatorId: string
  operatorName: string
  skinId: string
  skinName: string
  creatorId: number
  creatorName: string
  image: string
  mime: string
  caption: string
  status: PhotoStatus
  uploaderId: string
  uploaderName: string
  liked: boolean
  likeCount: number
  commentCount: number
  createdAt: string
  reviewedAt: string | null
  reviewNote: string
}

export interface PhotoComment {
  id: number
  photoId: number
  authorId: string
  authorName: string
  body: string
  mine: boolean
  createdAt: string
}

export interface TicketReply {
  id: number
  message: string
  authorRole: string
  authorName: string
  createdAt: string
}

export interface ProjectTicket {
  id: number
  propId: number
  title: string
  operatorId: string
  operatorName: string
  skinId: string
  skinName: string
  creatorId: number
  creatorName: string
  subject: string
  message: string
  status: TicketStatus
  createdAt: string
  updatedAt: string
  replies: TicketReply[]
}

export const photoStatusText: Record<PhotoStatus, string> = { pending: '待审核', approved: '已公开', rejected: '未通过' }
export const ticketStatusText: Record<TicketStatus, string> = { open: '待回复', replied: '已回复', closed: '已关闭' }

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