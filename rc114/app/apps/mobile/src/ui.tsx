import {standaloneProfile} from './standalone-profile';
import {splitWorkspace} from './native-operations';
import {adaptiveGrid} from './native-presentation';
import React from 'react';import {Pressable,Text,TextInput,View,StyleSheet,ScrollView,useWindowDimensions,type TextInputProps} from 'react-native';import {tokens} from '@tavora/ui';
const c=tokens.color;export const styles=StyleSheet.create({page:{padding:20,gap:14,flexGrow:1,backgroundColor:c.canvas},heading:{fontSize:28,lineHeight:34,fontWeight:'700',color:c.text},sub:{fontSize:17,fontWeight:'600',color:c.text},label:{color:c.text,fontWeight:'600'},muted:{color:c.textMuted,fontSize:13},error:{color:c.danger},input:{borderWidth:1,borderColor:c.fieldBorder,backgroundColor:c.surface,borderRadius:8,padding:12,minHeight:48,color:c.text},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},panel:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:14,padding:16,gap:12},button:{minHeight:48,padding:12,justifyContent:'center',alignItems:'center',borderRadius:10,backgroundColor:c.brand},secondary:{backgroundColor:c.selected},buttonText:{color:c.surface,fontWeight:'600'},secondaryText:{color:c.brand},banner:{padding:10,borderRadius:8,backgroundColor:c.warningSurface}});
export function Button({label,onPress,disabled=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){return <Pressable accessibilityRole="button" accessibilityState={{disabled}} onPress={onPress} disabled={disabled} style={({pressed})=>[styles.button,secondary&&styles.secondary,pressed&&!disabled&&{opacity:.82},disabled&&{opacity:.5}]}><Text style={[styles.buttonText,secondary&&styles.secondaryText]}>{label}</Text></Pressable>}
export function Field({label,required,error,...props}:TextInputProps&{label:string;required?:boolean;error?:string}){return <View style={{gap:4}}><Text style={styles.label}>{label}{required?' *':''}</Text><TextInput {...props} accessibilityLabel={label+(required?' wajib':'')} style={[styles.input,!!error&&{borderColor:c.danger}]}/>{!!error&&<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}</View>}
export function Page({children}:{children:React.ReactNode}){return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}><View style={styles.banner}><Text style={styles.muted}>{standaloneProfile()?'QA MANDIRI · BUKAN PRODUKSI · Data sintetis':'TAVORA DEV · Lingkungan lab · Data sintetis'}</Text></View>{children}</ScrollView>}

// Stable child keys keep selected controls mounted across width changes.
export function AdaptiveGrid({children,maxColumns=3}:{children:React.ReactNode;maxColumns?:number}){
 const {fontScale}=useWindowDimensions();const [width,setWidth]=React.useState(0);
 const layout=adaptiveGrid(width,fontScale,maxColumns);
 return <View onLayout={e=>setWidth(Math.floor(e.nativeEvent.layout.width))} style={{alignSelf:'stretch',flexDirection:'row',flexWrap:'wrap',gap:layout.gap,alignItems:'stretch'}}>{React.Children.map(children,child=>child==null?null:<View style={{width:width>0?layout.itemWidth:'100%'}}>{child}</View>)}</View>;
}
export function MenuChoice({name,sku,price,selected,disabled,onPress}:{name:string;sku:string;price:string;selected:boolean;disabled:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${sku}, ${price}`} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.panel,{minHeight:112,justifyContent:'space-between',borderColor:selected?c.brand:c.border,backgroundColor:selected?c.selected:c.surface},pressed&&!disabled&&{opacity:.82},disabled&&{opacity:.5}]}><Text style={styles.muted}>{sku}</Text><Text style={styles.sub}>{name}</Text><View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8}}><Text style={styles.label}>{price}</Text><Text style={[styles.muted,{color:c.brand}]}>{selected?'Dipilih':'Pilih →'}</Text></View></Pressable>;
}

// Keep both form subtrees mounted across rotations. Only their widths change.
export function AdaptiveSplit({first,second}:{first:React.ReactNode;second:React.ReactNode}){
 const {fontScale}=useWindowDimensions();const [width,setWidth]=React.useState(0);const layout=splitWorkspace(width,fontScale);
 return <View onLayout={e=>setWidth(Math.floor(e.nativeEvent.layout.width))} style={{flexDirection:layout.split?'row':'column',alignItems:'flex-start',gap:layout.gap}}><View style={{width:width>0?layout.first:'100%',gap:12}}>{first}</View><View style={{width:width>0?layout.second:'100%',gap:12}}>{second}</View></View>;
}
export function Pager({page,pages,from,to,total,onPage}:{page:number;pages:number;from:number;to:number;total:number;onPage:(page:number)=>void}){
 return <View style={{gap:8}}><Text accessibilityLiveRegion="polite" style={styles.muted}>{from}–{to} dari {total} · Halaman {page}/{pages}</Text>{pages>1&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button secondary label="Sebelumnya" disabled={page<=1} onPress={()=>onPage(page-1)}/><Button secondary label="Berikutnya" disabled={page>=pages} onPress={()=>onPage(page+1)}/></View>}</View>;
}
