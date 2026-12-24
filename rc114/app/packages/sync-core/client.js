import {SyncClient as PortableSyncClient,retryDelay} from '../poc-core/offline-sync.js';
import {createHash,sign} from 'node:crypto';
export {retryDelay};
export class SyncClient extends PortableSyncClient {constructor(engine,key,transport,opts){super(engine,{hash:s=>createHash('sha256').update(s).digest('hex'),sign:s=>sign(null,Buffer.from(s),key).toString('base64')},transport,opts);}}
