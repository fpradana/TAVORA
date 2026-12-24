import React,{useRef,useState} from 'react';
import {Text} from 'react-native';
import {Redirect,useRouter} from 'expo-router';
import {useAuth} from '../../src/auth';
import {useOfflineAccess} from '../../src/offline-access';
import {offlineMode,unlockOfflinePIN} from '../../src/offline';
import {Button,Field,Page,styles} from '../../src/ui';
export default function Unlock(){const a=useAuth(),local=useOfflineAccess(),router=useRouter(),[pin,setPin]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),lock=useRef(false);if(!offlineMode()||a)return <Redirect href="/"/>;if(local&&local.expiresAt>Date.now())return <Redirect href="/offline"/>;async function submit(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await unlockOfflinePIN(pin);setPin('');router.replace('/offline' as never);}catch(e){setPin('');setError(e instanceof Error?e.message:'Gagal membuka akses offline.');}finally{lock.current=false;setBusy(false);}}return <Page><Text style={styles.heading}>Buka kasir offline</Text><Text style={styles.muted}>Hanya terminal yang sudah diaktifkan saat online. Lima percobaan gagal mengharuskan login online. Akses ini tidak mengizinkan sinkronisasi.</Text><Field label="PIN offline" required secureTextEntry keyboardType="number-pad" maxLength={8} value={pin} onChangeText={setPin} editable={!busy} error={error||undefined}/><Button label="Buka akses lokal" disabled={busy||!/^\d{8}$/.test(pin)} onPress={()=>void submit()}/><Button secondary label="Login online" onPress={()=>router.replace('/login')}/></Page>}
