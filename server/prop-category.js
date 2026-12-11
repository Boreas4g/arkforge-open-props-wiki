const ACCESSORY_PATTERNS = [
  '头饰', '头冠', '角饰', '鹿角', '兽角', '耳羽', '耳朵', '耳饰', '光环', '眼镜', '项链', '脖环', '戒指',
  '腰间', '配饰', '徽章', '胸牌', '面罩', '腰带', '发卡', '发饰', '假发', '钥匙扣', '挂件', '冰箱贴', '吊坠',
  '肩甲', '腕甲', '臂甲', '披风', '盒子', '收纳盒', '肩包', '背包', '水晶萝卜', '龙泡泡', '源石虫', '浮雕',
  '小方块', '体表源石', '武器盒', '乐器盒', '螺丝', '发卡', '名牌', '标签', '贴纸', '印章', '印信',
]
const WEAPON_PATTERNS = [
  '大剑', '长剑', '短剑', '双剑', '剑鞘', '剑', '长刀', '短刀', '双刀', '刀', '长枪', '枪杖', '火枪', '铳', '炮',
  '法杖', '魔杖', '杖', '武器', '弩箭', '弩', '弓箭', '弓', '箭羽', '箭', '镰刀', '镰状', '锤子', '锤', '斧', '矛',
  '盾牌', '盾', '电琵琶', '琵琶', '小提琴', '竖琴', '琴', '长笛', '笛子', '笛', '法典', '卡牌', '手中卡',
  '射钉枪', '测温枪', '狙击镜', '武器道具', '武器模型', '大叉子', '法器', '枪', '匕首', '毛笔', '烛台', '提灯', '灯笼',
]

export function classifyProp(title = '') {
  const text = String(title).toLowerCase()
  if (ACCESSORY_PATTERNS.some(pattern => text.includes(pattern))) return 'accessory'
  if (WEAPON_PATTERNS.some(pattern => text.includes(pattern))) return 'weapon'
  return 'accessory'
}

export function backfillPropCategories(db) {
  const rows = db.prepare('SELECT id,title,category FROM props').all()
  const update = db.prepare('UPDATE props SET category=? WHERE id=?')
  let weapons = 0
  let accessories = 0
  let changed = 0
  const result = db.transaction(() => {
    for (const row of rows) {
      const category = classifyProp(row.title)
      if (category === 'weapon') weapons += 1
      else accessories += 1
      if (row.category !== category) {
        update.run(category, row.id)
        changed += 1
      }
    }
    return { total: rows.length, weapons, accessories, changed }
  })()
  return result
}
