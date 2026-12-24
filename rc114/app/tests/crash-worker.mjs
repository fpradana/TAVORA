import {make} from '../packages/poc-core/node.js';
const [path,when]=process.argv.slice(2);const e=await make(path,'terminal-demo');await e.create({orderId:'crash-order'});await e.pay({orderId:'crash-order',commandId:'crash-pay',received:150000},when==='before'?()=>process.exit(77):undefined);process.exit(78);
