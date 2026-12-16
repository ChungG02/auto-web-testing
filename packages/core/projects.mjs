import {scanConfig,validateTarget} from './policy.mjs';
export const PROJECT_LIMIT=200;
export const validProjectId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export const DEFAULT_PROJECT_CONFIG={maxPages:3,devices:['desktop','mobile'],maxDiscoveryUrls:5000};
export function projectConfig(input,hosts,maxPages){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Cấu hình dự án không hợp lệ.');
 const config=scanConfig(input,maxPages);
 if(config.validation?.oldUrl)config.validation.oldUrl=validateTarget(config.validation.oldUrl,hosts);
 return config;
}
export function projectInput(input,hosts,maxPages,existing=null){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Dữ liệu dự án không hợp lệ.');
 const name=input.name===undefined?existing?.name:input.name;
 if(typeof name!=='string'||!name.trim()||name.trim().length>120||/[\x00-\x1f\x7f]/.test(name))throw Error('Tên dự án phải có 1–120 ký tự, không chứa ký tự điều khiển.');
 const target=existing?.target_url??validateTarget(input.url,hosts);
 if(existing&&input.url!==undefined&&input.url!==target)throw Error('URL gốc cố định để bảo toàn lịch sử. Tạo dự án khác nếu đổi URL.');
 const archived=input.archived===undefined?(existing?.archived===1):input.archived;
 if(typeof archived!=='boolean')throw Error('Trạng thái lưu trữ không hợp lệ.');
 // Archiving and display-name edits must also work for legacy targets no longer allowlisted.
 if(input.config!==undefined||!existing)validateTarget(target,hosts);
 const config=input.config!==undefined||!existing?projectConfig(input.config??DEFAULT_PROJECT_CONFIG,hosts,maxPages):JSON.parse(existing.config_json);
 return {name:name.trim(),target_url:target,archived:archived?1:0,config};
}
export function projectRunInput(input,project){
 if(!project||project.archived)throw Error('Dự án đã lưu trữ hoặc không tồn tại.');
 if(input.url!==undefined&&input.url!==project.target_url)throw Error('URL kiểm thử không khớp dự án.');
 // Never trust a client-supplied name/legacy scope when projectId is provided.
 return {...JSON.parse(project.config_json),...input,url:project.target_url,project:project.legacy_name};
}
export function projectForm(project){
 const c=project?.config||DEFAULT_PROJECT_CONFIG,v=c.validation;
 return {projectId:project?.id||'',project:project?.name||'',url:project?.target_url||'',maxPages:c.maxPages??3,maxDiscoveryUrls:c.maxDiscoveryUrls??5000,devices:c.devices||['desktop','mobile'],advanced:c.advanced===true,visual:c.visual,validationEnabled:!!v,locales:(v?.locales||[]).join(','),contentProfile:v?.profile||'generic',contentTypes:(v?.expectedTypes||[]).join(','),oldUrl:v?.oldUrl||''};
}
export function formConfig(form){
 return {maxPages:Number(form.maxPages),maxDiscoveryUrls:Number(form.maxDiscoveryUrls),devices:form.devices,advanced:!!form.advanced,...(typeof form.visual==='boolean'?{visual:form.visual}:{}),validation:form.validationEnabled?{profile:form.contentProfile,locales:form.locales.split(/[,\s]+/).filter(Boolean),expectedTypes:form.contentTypes.split(/[,\s]+/).filter(Boolean),oldUrl:form.oldUrl||undefined}:false};
}
