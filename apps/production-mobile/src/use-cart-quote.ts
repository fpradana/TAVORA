import { useEffect, useState } from 'react';
import type { CartSelectionInput } from './sim-catalog';
import type { CartQuote } from './sim-engine';

export function useCartQuote(cart: CartSelectionInput[], version: number, quote: (cart:CartSelectionInput[])=>Promise<CartQuote>) {
  const key=JSON.stringify([version,cart]);
  const [result,setResult]=useState<{key:string;quote:CartQuote|null;error:string}>({key:'',quote:null,error:''});
  useEffect(()=>{
    let active=true;
    if(!cart.length){setResult({key,quote:null,error:''});return;}
    const timer=setTimeout(()=>void quote(cart).then(value=>{if(active)setResult({key,quote:value,error:''});},error=>{if(active)setResult({key,quote:null,error:error instanceof Error?error.message:'QUOTE_UNAVAILABLE'});}),150);
    return ()=>{active=false;clearTimeout(timer);};
  },[key,quote]);
  return result.key===key?result:{key,quote:null,error:cart.length?'Menghitung harga…':''};
}
