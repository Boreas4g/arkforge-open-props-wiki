import { db, hashPassword } from '../server/db.js'
import { replaceDemoWithBoreas } from '../server/boreas-seed.js'

const result = replaceDemoWithBoreas(db, hashPassword)
console.log(`Imported ${result.works} works for Boreas天翼 (creator ${result.creatorId})`)
db.close()
