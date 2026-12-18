import { connect } from "../server/database.mjs"
import { seed } from "../server/seed.mjs"

const db = await connect()
try {
  const count = await seed(db.pool)
  console.log("Импортировано за всё время:", count)
  if (count < 100) process.exitCode = 1
} finally {
  await db.close()
}
