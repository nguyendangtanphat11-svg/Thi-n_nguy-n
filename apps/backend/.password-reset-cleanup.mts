import {getPrismaClient,disconnectPrisma} from './src/config/prisma.js';
const p=getPrismaClient();
const users=await p.users.findMany({where:{email:{startsWith:'auth-v12-'},user_profiles:{full_name:'Password Reset Integration Test'}},select:{id:true,email:true}});
let count=0;
for(const u of users){
 if(!/^auth-v12-[0-9a-f-]+@example\.com$/.test(u.email??'')) throw Error('Fixture mismatch');
 await p.$transaction(async tx=>{
 await tx.$queryRaw`SELECT id FROM users WHERE id=${u.id} FOR UPDATE`;
 await tx.users.update({where:{id:u.id},data:{status:'LOCKED'}});
 const now=new Date();
 await tx.auth_tokens.updateMany({where:{user_id:u.id,revoked_at:null},data:{revoked_at:now}});
 await tx.user_sessions.updateMany({where:{user_id:u.id,revoked_at:null},data:{revoked_at:now}});
 await tx.session_refresh_tokens.updateMany({where:{user_sessions:{user_id:u.id},revoked_at:null},data:{revoked_at:now}});
 });count++;
}
console.log('Isolated fixtures locked and tokens revoked:',count);
await disconnectPrisma();
