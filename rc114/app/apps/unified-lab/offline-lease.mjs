// Synthetic lab only. A domain-separated deterministic signing key survives runtime restart
// and existing backup/restore. Do not use an operator-derived key in production.
import {createHmac,createPrivateKey,createPublicKey,createHash,sign,randomUUID} from 'node:crypto';
export function leaseIssuer(operatorToken){
 if(typeof operatorToken!=='string'||!/^[a-f0-9]{64}$/.test(operatorToken))throw Error('LEASE_ISSUER_CONFIG');
 const seed=createHmac('sha256',Buffer.from(operatorToken,'hex')).update('TAVORA:LAB:OFFLINE_PIN_LEASE:1').digest();
 const key=createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),seed]),format:'der',type:'pkcs8'});
 const publicKey=createPublicKey(key).export({format:'der',type:'spki'}).subarray(12).toString('hex');
 return (session,stream,catalogVersion,deviceKey,now)=>{
  const {tenantId,outletId,userId,deviceId}=session;
  const payload=JSON.stringify({version:1,id:randomUUID(),scope:{tenantId,outletId,userId,deviceId,role:'CASH'},stream,catalogVersion,keyFingerprint:createHash('sha256').update(deviceKey).digest('hex'),issuedAt:now,expiresAt:Math.min(session.expiresAt,now+8*3600000)});
  return {publicKey,payload,signature:sign(null,Buffer.from(payload),key).toString('hex')};
 };
}
