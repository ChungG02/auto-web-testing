export const VISUAL_PROTOCOL='awt-viewport-v1';
export function visualPairs(current,baseline){
 if(!current?.project_id||current.project_id!==baseline?.project_id||current.target_url!==baseline.target_url||current.id===baseline.id||current.status!=='completed'||baseline.status!=='completed'||current.result?.retest||baseline.result?.retest)return [];
 const old=baseline.result?.results||[];
 return (current.result?.results||[]).flatMap(p=>{if(!p.visualScreenshot||p.visualProtocol!==VISUAL_PROTOCOL||!p.viewport||!p.finalUrl)return [];const b=old.find(q=>q.url===p.url&&q.finalUrl===p.finalUrl&&q.device===p.device&&q.visualScreenshot&&q.visualProtocol===p.visualProtocol&&q.viewport?.width===p.viewport.width&&q.viewport?.height===p.viewport.height);return b?[{url:p.url,device:p.device,width:p.viewport.width,height:p.viewport.height,before:b.visualScreenshot,after:p.visualScreenshot}]:[];});
}
export function pixelDiff(before,after,width,height,threshold=16){
 const n=width*height;if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||n>2000000||before.length!==n*4||after.length!==n*4||!Number.isFinite(threshold)||threshold<0||threshold>255)throw Error('Kích thước ảnh hoặc ngưỡng không hợp lệ.');
 let changed=0;const overlay=new Uint8ClampedArray(n*4);for(let i=0;i<n*4;i+=4){const d=Math.max(Math.abs(before[i]-after[i]),Math.abs(before[i+1]-after[i+1]),Math.abs(before[i+2]-after[i+2]),Math.abs(before[i+3]-after[i+3]));if(d>threshold){changed++;overlay[i]=239;overlay[i+1]=68;overlay[i+2]=68;overlay[i+3]=255;}else{const gray=Math.round((after[i]+after[i+1]+after[i+2])/3*.35+165);overlay[i]=overlay[i+1]=overlay[i+2]=gray;overlay[i+3]=255;}}
 return {changed,total:n,percent:100*changed/n,overlay};
}
