import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIssueExport} from '../packages/core/issue-export.mjs';

const groups=[
 {key:'a',id:'UI-002',status:'FAIL',environment:false,occurrences:[{url:'https://example.test/',device:'mobile',screenshot:'a.png',elements:[{selector:'#text'}]}],recommendation:{action:'Fix layout'}},
 {key:'b',id:'ERR-003',status:'REVIEW',environment:true,occurrences:[]}
];
const base={runId:'run-1',groups,exportedAt:'2026-12-17T00:00:00.000Z'};

test('all groups keep statuses, evidence and workflow without changing source data',()=>{
 const before=JSON.stringify(groups);
 const data=buildIssueExport({...base,workflowAvailable:true,workflowByKey:{a:{state:'resolved',note:'fixed',updated_at:base.exportedAt}}});
 assert.deepEqual(data.summary,{groups:2,FAIL:1,REVIEW:1,environment:1});
 assert.equal(data.schemaVersion,1);
 assert.equal(data.scope,'all');
 assert.equal(data.runId,base.runId);
 assert.equal(data.exportedAt,base.exportedAt);
 assert.deepEqual(data.issues[0].occurrences,groups[0].occurrences);
 assert.deepEqual(data.issues[0].recommendation,groups[0].recommendation);
 assert.equal(data.issues[0].status,'FAIL');
 assert.equal(data.issues[0].workflow.state,'resolved');
 assert.equal(data.issues[0].workflow.note,'fixed');
 assert.equal(data.issues[1].workflow.state,'open');
 assert.equal(JSON.stringify(groups),before);
 assert.deepEqual(JSON.parse(JSON.stringify(data)),data);
});

test('selected export excludes unchecked and unknown keys, without duplicates',()=>{
 const data=buildIssueExport({...base,scope:'selected',selectedKeys:['b','unknown','b']});
 assert.equal(data.scope,'selected');
 assert.deepEqual(data.issues.map(g=>g.key),['b']);
 assert.deepEqual(data.summary,{groups:1,FAIL:0,REVIEW:1,environment:1});
 assert.equal(data.workflowAvailable,false);
 assert.equal(data.issues[0].workflow,null);
});

test('empty export is valid and missing run or invalid scope is rejected',()=>{
 assert.deepEqual(buildIssueExport({...base,groups:[]}).issues,[]);
 assert.deepEqual(buildIssueExport({...base,scope:'selected'}).issues,[]);
 assert.throws(()=>buildIssueExport({...base,runId:''}),/ID/);
 assert.throws(()=>buildIssueExport({...base,scope:'other'}),/Phạm vi/);
});
