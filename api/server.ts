import app from './app.js'
import { initDatabase } from './db/init.js'
import { startScheduler } from './services/schedule.service.js'

const PORT = process.env.PORT || 3001

async function main() {
  await initDatabase()
  await startScheduler()

  const server = app.listen(PORT, () => {
    console.log(`Server ready on port ${PORT}`)
  })

  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received')
    server.close(() => {
      console.log('Server closed')
      process.exit(0)
    })
  })

  process.on('SIGINT', () => {
    console.log('SIGINT signal received')
    server.close(() => {
      console.log('Server closed')
      process.exit(0)
    })
  })
}

main()

export default app
