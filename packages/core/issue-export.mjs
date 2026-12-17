// Serialize existing grouped findings without modifying test results.
export function buildIssueExport({runId,groups,scope='all',selectedKeys=[],workflowByKey={},workflowAvailable=false,exportedAt=new Date().toISOString()}){
 if(!runId)throw new Error('Thiếu ID lần kiểm thử.');
 if(!['all','selected'].includes(scope))throw new Error('Phạm vi xuất không hợp lệ.');
 const selected=new Set(selectedKeys);
 const issues=groups.filter(g=>scope==='all'||selected.has(g.key)).map(g=>({
  ...g,
  workflow:workflowAvailable?{
   state:workflowByKey[g.key]?.state||'open',
   note:workflowByKey[g.key]?.note||'',
   updated_at:workflowByKey[g.key]?.updated_at||null
  }:null
 }));
 return {
  schemaVersion:1,runId,exportedAt,scope,workflowAvailable,
  summary:{groups:issues.length,FAIL:issues.filter(g=>g.status==='FAIL').length,REVIEW:issues.filter(g=>g.status==='REVIEW').length,environment:issues.filter(g=>g.environment).length},
  issues
 };
}
