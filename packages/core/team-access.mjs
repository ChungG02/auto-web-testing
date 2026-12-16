import {scrypt} from 'node:crypto';
// No server dependencies: shared by the Worker and security regression tests.
const enc=new TextEncoder();
export const ROOT_ID='bootstrap-admin', SESSION_SECONDS=8*60*60;
export const ROLES=['admin','developer','viewer'];
export const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g).map(x=>parseInt(x,16)));
export const randomToken=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
export function constantEqual(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export function normalizeUsername(raw){if(typeof raw!=='string'||!/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(raw))throw Error('Tên đăng nhập phải có 3–64 ký tự chữ, số, dấu chấm, gạch ngang hoặc gạch dưới.');return raw.toLowerCase();}
export function validatePassword(raw){if(typeof raw!=='string'||raw.length<16||raw.length>128)throw Error('Mật khẩu phải có 16–128 ký tự.');return raw;}
// scrypt 16 MiB memory, p=5; native node:crypto under the existing nodejs_compat flag.
const SCRYPT={N:16384,r:8,p:5,maxmem:48*1024*1024};
const derive=(password,salt)=>new Promise((resolve,reject)=>scrypt(password,unhex(salt),32,SCRYPT,(err,key)=>err?reject(err):resolve(hex(key))));
export const DUMMY_PASSWORD_HASH='scrypt$16384$8$5$'+'0'.repeat(32)+'$'+'0'.repeat(64);
export async function hashPassword(password){validatePassword(password);const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return `scrypt$16384$8$5$${salt}$${await derive(password,salt)}`;}
export async function verifyPassword(password,stored){if(typeof password!=='string'||password.length>128||typeof stored!=='string')return false;const m=/^scrypt\$16384\$8\$5\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(stored);return !!m&&constantEqual(await derive(password,m[1]),m[2]);}
export function userInput(input,old=null){if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Dữ liệu tài khoản không hợp lệ.');const username=old?.username??normalizeUsername(input.username);if(old&&input.username!==undefined&&normalizeUsername(input.username)!==username)throw Error('Không đổi tên đăng nhập.');const display=input.displayName??old?.display_name??username,role=input.role??old?.role,active=input.active??(old?!!old.active:true);if(typeof display!=='string'||!display.trim()||display.length>100||/[\x00-\x1f\x7f]/.test(display)||!ROLES.includes(role)||typeof active!=='boolean')throw Error('Tên hiển thị, quyền hoặc trạng thái không hợp lệ.');if(!old||input.password!==undefined)validatePassword(input.password);return {username,display_name:display.trim(),role,active:active?1:0,password:input.password};}
export function sessionToken(cookie){const values=String(cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('awt_session='));if(values.length!==1)return null;const token=values[0].slice(12);return /^[a-f0-9]{64}$/.test(token)?token:null;}
export function sessionCookie(token,secure,maxAge=SESSION_SECONDS){return `awt_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure?'; Secure':''}`;}
export const canWrite=user=>user?.role==='admin'||user?.role==='developer';
// Explicit API manifest. Unknown paths are denied even for administrators until registered.
const ID='([a-f0-9-]{36})',PID='([a-f0-9]{32})';
const route=(method,pattern,kind)=>({method,re:new RegExp('^'+pattern+'$'),kind});
const rules=[
 route('GET','/api/(health|auth/session|projects|runs|knowledge|team/report.md)','list'),
 route('POST','/api/auth/logout','authenticated'),
 route('POST','/api/projects','admin'),route('PATCH','/api/projects/'+PID,'admin'),
 route('GET','/api/team/(users|audit)','admin'),route('POST','/api/team/users','admin'),route('PATCH','/api/team/users/'+ID,'admin'),
 route('GET','/api/projects/'+PID+'/members','admin'),route('PUT','/api/projects/'+PID+'/members','admin'),
 route('POST','/api/runs','createRun'),
 route('GET','/api/runs/'+ID+'(?:/(?:intelligence|lifecycle|lifecycle-stats|knowledge-suggestions|regressions|workflow|report\\.md|leader\\.md|developer\\.md|leader\\.html|knowledge-matches|assignments|evidence/[0-9]+-[a-z]+\\.png))?','runRead'),
 route('POST','/api/runs/'+ID+'/(?:ai-review|lighthouse|retest|targeted-retest|knowledge-suggestions|regressions|workflow|knowledge|assignments)','runWrite'),
 route('GET','/api/regressions/'+ID+'/script','regRead'),route('POST','/api/regressions/'+ID+'/run','regWrite'),
 route('GET','/api/knowledge/'+ID+'/report\\.md','kbRead')
];
export function apiRule(method,path){for(const r of rules){const m=r.re.exec(path);if(r.method===method&&m)return {kind:r.kind,id:m[1]};}return null;}
export function roleAllows(user,kind){if(!user||!ROLES.includes(user.role)||!kind)return false;if(kind==='admin')return user.role==='admin';if(kind==='createRun'||kind.endsWith('Write'))return canWrite(user);return true;}
export const membershipSql=alias=>`EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id=${alias}.id AND pm.user_id=?)`;
export async function resourceProject(db,kind,id){const join='JOIN projects p ON p.legacy_name=r.project AND p.target_url=r.target_url';let sql;if(kind.startsWith('run'))sql=`SELECT p.id FROM runs r ${join} WHERE r.id=?`;else if(kind.startsWith('reg'))sql=`SELECT p.id FROM regression_cases x JOIN runs r ON r.id=x.source_run_id ${join} WHERE x.id=? AND x.project=r.project AND x.target_url=r.target_url`;else if(kind.startsWith('kb'))sql=`SELECT p.id FROM knowledge_base x JOIN runs r ON r.id=x.run_id ${join} WHERE x.id=? AND x.project=r.project`;else return null;return (await db.prepare(sql).bind(id).first())?.id||null;}
export async function mayAccessProject(db,user,id){if(!id||!user)return false;if(user.role==='admin')return true;return !!await db.prepare('SELECT 1 FROM project_members WHERE project_id=? AND user_id=?').bind(id,user.id).first();}
