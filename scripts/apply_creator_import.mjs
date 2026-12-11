import { db } from '../server/db.js'
import { importPublicCreators } from '../server/creator-import.js'

const result = importPublicCreators(db)
console.log(`Imported ${result.works} public works from ${result.creators} creators`)
db.close()
