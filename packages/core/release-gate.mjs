import {qualityMetrics} from './issue-management.mjs';
export const RELEASE_POLICY=Object.freeze({minExecution:80,minPassExecuted:95});
// This is a sampled readiness decision, never a certification of the whole website.
export function releaseGate(run,policy=RELEASE_POLICY){
 const r=run?.result; const blocked=[],review=[];
 if(!r||r.retest) return {state:'REVIEW',blocked,review:['Cần lượt quét thông thường đã hoàn thành.'],execution:null,passExecuted:null,coverage:null};
 const q=qualityMetrics(r),executed=q.total-q.counts.SKIP,execution=q.total?100*executed/q.total:null,passExecuted=executed?100*q.counts.PASS/executed:null;
 if(run.status!=='completed'||r.partial)review.push('Lượt quét chưa hoàn thành đầy đủ.');
 if(q.fails||q.counts.FAIL)blocked.push(`${q.counts.FAIL} lượt FAIL (${q.fails} nhóm lỗi website).`);
 if(q.reviews)review.push(`${q.reviews} nhóm website REVIEW.`);
 if(q.environment)review.push(`${q.environment} nhóm giới hạn môi trường.`);
 if(!q.total||execution===null||execution<policy.minExecution)review.push(`Tỷ lệ thực thi dưới ${policy.minExecution}% hoặc không có dữ liệu.`);
 if(passExecuted===null||passExecuted<policy.minPassExecuted)review.push(`Tỷ lệ PASS trên lượt đã thực thi dưới ${policy.minPassExecuted}% hoặc không có dữ liệu.`);
 const devices=r.config?.devices,expectedPages=Math.min(r.config?.maxPages??0,q.discovered);
 const pageUrls=new Set((r.results||[]).map(p=>p.url));
 const visits=new Set((r.results||[]).map(p=>JSON.stringify([p.url,p.device])));
 if(!expectedPages||!devices?.length||q.scanned<expectedPages||pageUrls.size<expectedPages||[...pageUrls].some(url=>devices.some(d=>!visits.has(JSON.stringify([url,d])))))review.push('Chưa đủ trang/thiết bị theo cấu hình lấy mẫu.');
 if(!q.discovered||r.discovery?.capped||r.discovery?.sitemap?.remainingSitemaps||r.discovery?.sitemap?.reasons?.length)review.push('Discovery chưa hoàn tất.');
 if(!r.linkAudit||r.linkAudit.unanswered||r.linkAudit.skippedOccurrences)review.push('Phạm vi link audit chưa đầy đủ hoặc có request chưa nhận HTTP status.');
 return {state:blocked.length?'BLOCKED':review.length?'REVIEW':'READY_IN_SCOPE',blocked,review,execution:execution===null?null:Number(execution.toFixed(2)),passExecuted:passExecuted===null?null:Number(passExecuted.toFixed(2)),coverage:q.coverage,scanned:q.scanned,discovered:q.discovered};
}
