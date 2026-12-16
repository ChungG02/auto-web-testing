const CATEGORIES=['performance','accessibility','best-practices','seo'];
const METRICS=['largest-contentful-paint','cumulative-layout-shift','total-blocking-time','first-contentful-paint','speed-index'];
const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
function cleanUrl(raw){if(typeof raw!=='string'||raw.length>2048)throw Error('URL Lighthouse không hợp lệ.');const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)throw Error('URL Lighthouse phải là HTTPS công khai, không query/hash.');return u.href;}
export function lighthouseSummary(lhr){
 if(!lhr||lhr.runtimeError||typeof lhr.lighthouseVersion!=='string')throw Error('Báo cáo Lighthouse thiếu dữ liệu hoặc gặp runtime error.');
 const data={version:lhr.lighthouseVersion,requestedUrl:lhr.requestedUrl,finalUrl:lhr.finalDisplayedUrl||lhr.finalUrl,fetchTime:lhr.fetchTime,device:lhr.configSettings?.formFactor,scores:Object.fromEntries(CATEGORIES.map(k=>[k,lhr.categories?.[k]?.score])),metrics:Object.fromEntries(METRICS.map(k=>[k,lhr.audits?.[k]?.numericValue??null]))};return validateLighthouse(data);
}
export function validateLighthouse(d,run){
 if(!d||typeof d.version!=='string'||!/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(d.version)||d.version.length>64||!['mobile','desktop'].includes(d.device)||typeof d.fetchTime!=='string'||!Number.isFinite(Date.parse(d.fetchTime)))throw Error('Metadata Lighthouse không hợp lệ.');
 const requestedUrl=cleanUrl(d.requestedUrl),finalUrl=cleanUrl(d.finalUrl);if(new URL(requestedUrl).origin!==new URL(finalUrl).origin)throw Error('Lighthouse chuyển sang origin khác.');
 if(run&&(run.status!=='completed'||run.result?.retest||!run.result?.results?.some(p=>p.url===requestedUrl&&p.device===d.device&&p.finalUrl===finalUrl)))throw Error('URL/thiết bị Lighthouse không khớp lượt quét.');
 const scores={},metrics={};for(const k of CATEGORIES){if(!validScore(d.scores?.[k]))throw Error('Điểm Lighthouse không hợp lệ.');scores[k]=d.scores[k];}for(const k of METRICS){const n=d.metrics?.[k];if(n!==null&&(!Number.isFinite(n)||n<0||n>1e9))throw Error('Metric Lighthouse không hợp lệ.');metrics[k]=n;}
 return {version:d.version,requestedUrl,finalUrl,fetchTime:new Date(d.fetchTime).toISOString(),device:d.device,scores,metrics};
}
