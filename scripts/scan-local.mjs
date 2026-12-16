import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { normalizeUrl,validateTarget,scanConfig,splitHosts,parseDeviceArgs } from '../packages/core/policy.mjs';
import { runScan } from '../packages/core/engine.mjs';
import {leaderMarkdown,developerMarkdown,leaderHtml} from '../packages/core/release-report.mjs';
import { markdownReport } from '../packages/core/report.mjs';
const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i>=0?process.argv[i+1]:fallback};
const raw=arg('url');if(!raw){console.error('pnpm test:web --url https://your-site.example --max-pages 3 --devices "desktop,mobile" --max-discovery-urls 5000');process.exit(1)}
const target=validateTarget(raw,[new URL(normalizeUrl(raw)).hostname]);const oldRaw=arg('old-url');const oldUrl=oldRaw?validateTarget(oldRaw,[new URL(normalizeUrl(oldRaw)).hostname]):undefined;const validation=process.argv.includes('--validation')?{profile:arg('content-profile','generic'),locales:String(arg('locales','')).split(/[,\s]+/).filter(Boolean),expectedTypes:String(arg('content-types','')).split(/[,\s]+/).filter(Boolean),oldUrl}:undefined;const config=scanConfig({maxPages:Number(arg('max-pages',3)),devices:parseDeviceArgs(process.argv.slice(2)),maxDiscoveryUrls:arg('max-discovery-urls',500),advanced:process.argv.includes('--advanced'),visual:process.argv.includes('--visual'),validation});
const dir=resolve('reports',new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
try{const r=await runScan({browser,target,config,allowOld:u=>u===oldUrl,assetHosts:splitHosts(arg('asset-hosts','')),saveScreenshot:async(buf,m)=>{const name=`${m.index}-${m.device}.png`;await writeFile(resolve(dir,name),buf);return name;},onProgress:p=>console.log('Progress:',p)});const run={id:'local',execution:'local',project:new URL(target).hostname,target_url:target,status:r.partial?'partial':'completed',result:r};await writeFile(resolve(dir,'report.json'),JSON.stringify(run,null,2));await writeFile(resolve(dir,'report.md'),markdownReport(run));await writeFile(resolve(dir,'report-leader.md'),leaderMarkdown(run));await writeFile(resolve(dir,'report-developer.md'),developerMarkdown(run));await writeFile(resolve(dir,'report-leader.html'),leaderHtml(run));console.log(JSON.stringify(r.summary,null,2));console.log('Report:',dir);if(r.partial||r.summary.counts.FAIL)process.exitCode=1;}finally{await browser.close()}
