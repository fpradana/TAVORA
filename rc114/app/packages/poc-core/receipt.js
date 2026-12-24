// ASCII-only ESC/POS fixture, not a compatibility claim or production printer driver.
import {integer,requireRule} from './core.js';
export function receiptBytes(payment){integer(payment.total);integer(payment.received);integer(payment.change);requireRule(payment.received===payment.total+payment.change,'INVALID_PAYMENT');const text=`TAVORA - DEMO ONLY\nTOTAL IDR ${payment.total}\nCASH  IDR ${payment.received}\nCHANGE IDR ${payment.change}\n\n\n`;return Uint8Array.from([0x1b,0x40,...Array.from(text,c=>c.charCodeAt(0)),0x1d,0x56,0x00]);}
