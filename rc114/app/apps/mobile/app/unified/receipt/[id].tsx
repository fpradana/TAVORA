import React from 'react';import {useLocalSearchParams} from 'expo-router';import {UnifiedGate,ReceiptDetail} from '../../../src/unified-ui';
export default function Screen(){const {id}=useLocalSearchParams<{id:string}>();return <UnifiedGate roles={['CASH']}><ReceiptDetail key={id} id={typeof id==='string'?id:''}/></UnifiedGate>}
