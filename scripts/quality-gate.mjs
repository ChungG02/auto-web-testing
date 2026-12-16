import {readFile} from 'node:fs/promises';
import {releaseGate} from '../packages/core/release-gate.mjs';
const file=process.argv[2];if(!file){console.error('Usage: pnpm run quality:gate <report.json>');process.exit(2);}
try{const run=JSON.parse(await readFile(file,'utf8'));const result=releaseGate(run);console.log(JSON.stringify(result,null,2));process.exitCode=result.state==='READY_IN_SCOPE'?0:result.state==='BLOCKED'?1:2;}catch(e){console.error('Không đọc được báo cáo:',e.message);process.exitCode=2;}
