// Node compatibility wrapper; mobile uses the same SQL and lifecycle via portable exports.
import {createHash,sign} from 'node:crypto';
import * as lane from '../poc-core/offline-lane.js';
export {installOfflineLane,openOfflineShift,cancelOfflineOrder,sealMessage,offlineShiftMessage} from '../poc-core/offline-lane.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const crypto=key=>({hash,sign:s=>sign(null,Buffer.from(s),key).toString('base64')});
export const manifestDigest=rows=>hash(lane.manifestBody(rows));
export const sealOfflineLane=(e,k)=>lane.sealOfflineLane(e,crypto(k));
export const closeOfflineShift=(e,k,b)=>lane.closeOfflineShift(e,crypto(k),b);
export const reportOfflineException=(e,k,send,b)=>lane.reportOfflineException(e,crypto(k),send,b);
