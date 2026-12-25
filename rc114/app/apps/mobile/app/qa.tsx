import React,{useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import {Redirect,useRouter} from 'expo-router';
import {rupiah} from '@tavora/domain';
import type {OfflineStatus} from '@tavora/poc-core/offline-workspace';
import {Button,Field,Page,styles} from '../src/ui';
import {standaloneProfile} from '../src/standalone-profile';
import type {QaDevice,Role} from '../src/standalone-qa';
import {unlockOfflinePIN} from '../src/offline';
// Inlined at build time: the on-device authority and fixture are left out of every other bundle.
const authority:typeof import('../src/standalone-qa')|null=process.env.EXPO_PUBLIC_STANDALONE_QA==='1'?require('../src/standalone-qa'):null;
const labels:Record<Role,string>={cashier:'Kasir QA',manager:'Manajer QA',owner:'Pemilik QA'};
export default function Qa(){
  const router=useRouter();
  const [device,setDevice]=useState<QaDevice|null>(null),[role,setRole]=useState<Role|null>(null),[reset,setReset]=useState(false);
  const [pin,setPin]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[summary,setSummary]=useState<OfflineStatus|null>(null);
  const qa=standaloneProfile()&&!!authority;
  useEffect(()=>{if(qa)authority!.readDevice().then(setDevice).catch(e=>setError(String(e)));},[qa]);
  if(!qa||!authority)return <Redirect href="/"/>;
  const {activateDevice,readDevice,setCashierPIN,setSupervisorPIN,supervisorSummary}=authority;
  const enrolled=!!role&&!!device&&(role==='cashier'?device.cashierReady:!!device.pins[role]);
  const creating=reset||!enrolled;
  const clear=()=>{setPin('');setConfirm('');setError('');setSummary(null);setReset(false);};
  async function run(work:()=>Promise<void>){if(busy)return;setBusy(true);setError('');try{await work();setDevice(await readDevice());}catch(e){setError(e instanceof Error?e.message:'Operasi gagal.');}finally{setBusy(false);}}
  const submit=()=>void run(async()=>{
    if(creating&&pin!==confirm)throw Error('PIN tidak sama.');
    if(role==='cashier'){if(creating)await setCashierPIN(pin);else await unlockOfflinePIN(pin);clear();router.replace('/offline' as never);return;}
    if(creating)await setSupervisorPIN(role!,pin);
    const result=await supervisorSummary(role!,pin);clear();setSummary(result);
  });
  return <Page><Text style={styles.heading}>TAVORA QA Mandiri</Text>
    <Text style={styles.muted}>Tanpa server. Data restoran sintetis, hanya di perangkat ini. Bukan untuk transaksi asli.</Text>
    {!!error&&<Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
    {!device?<Button label={busy?'Menyiapkan…':'Aktifkan perangkat QA'} disabled={busy} onPress={()=>void run(async()=>{await activateDevice();})}/>
    :!role?<>{(Object.keys(labels) as Role[]).map(r=><Button key={r} label={labels[r]} onPress={()=>{clear();setRole(r);}}/>)}</>
    :<View style={styles.panel}><Text style={styles.sub}>{labels[role]}</Text>
      {role!=='cashier'&&<Text style={styles.muted}>Ringkasan baca-saja dari transaksi lokal kasir.</Text>}
      {summary?<><Text>Penjualan tunai {rupiah(summary.cash)}</Text><Text>{summary.orders.filter(o=>o.status==='PAID').length} dibayar · {summary.orders.filter(o=>o.status==='OPEN').length} terbuka (maks. 100 pesanan terakhir)</Text><Text>{summary.opening===null?'Shift belum dibuka':'Modal awal '+rupiah(summary.opening)+(summary.closed?' · Shift ditutup':' · Shift terbuka')}</Text></>
      :<><Field label={creating?'PIN baru (8 digit)':'PIN (8 digit)'} secureTextEntry keyboardType="number-pad" maxLength={8} value={pin} onChangeText={setPin}/>
        {creating&&<Field label="Ulangi PIN" secureTextEntry keyboardType="number-pad" maxLength={8} value={confirm} onChangeText={setConfirm}/>}
        <Button label={busy?'Memproses…':creating?'Simpan PIN dan masuk':'Masuk'} disabled={busy||pin.length!==8||(creating&&confirm.length!==8)} onPress={submit}/>
        {!creating&&<Button secondary label="Atur ulang PIN QA" disabled={busy} onPress={()=>{setReset(true);setError('');setPin('');}}/>}</>}
      <Button secondary label="Ganti akun" disabled={busy} onPress={()=>{clear();setRole(null);}}/></View>}
  </Page>;
}
