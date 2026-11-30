import { runSmokeChecks } from './tools'

const results = await runSmokeChecks()
process.stdout.write(`${JSON.stringify(results, null, 2)}\n`)
