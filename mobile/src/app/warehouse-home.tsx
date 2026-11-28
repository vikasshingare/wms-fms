import {WarehouseScreen} from '../components/WarehouseScreen';
import {Paginated} from '../components/Paginated';
import React from 'react';
import {Redirect,router} from 'expo-router';
import {Text,Card,Button,s} from '../components/ui';
import {useStore} from '../lib/store';
import {IS_WMS} from '../lib/application';
export default function WarehouseHome(){
 const {token,data,user,logout,refresh}=useStore();
 if(!token)return <Redirect href="/login"/>;
 if(!IS_WMS)return <Redirect href="/(tabs)"/>;
 return <WarehouseScreen title="WMS" subtitle={user?.name||'Warehouse operations'} back={false}>
  <Card><Text style={s.sectionTitle}>Warehouse workspace</Text><Text style={s.body}>Your authorized receiving, carton mapping and inventory operations.</Text><Text style={s.body}>{data?.assets.length||0} inventory units · {data?.asns.length||0} inbound shipments</Text></Card>
  <Button title="Inbound manifests" icon="download" secondary onPress={()=>router.push('/warehouse-inbound')}/>
  <Button title="Outbound pick & ship" icon="truck" secondary onPress={()=>router.push('/warehouse-outbound')}/>
  <Button title="Scan cartons & put away" icon="package" onPress={()=>router.push('/warehouse-putaway')}/>
  <Button title="Warehouse inventory" icon="box" secondary onPress={()=>router.push('/warehouse-inventory')}/>
  <Button title="Refresh warehouse data" secondary icon="refresh-cw" onPress={()=>void refresh()}/>
  <Card><Text style={s.sectionTitle}>Recent inbound</Text>{<Paginated items={data?.asns||[]} label="Inbound shipments" resetKey={''}>{pageRows => pageRows.map(a=><Text style={s.body} key={a.id}>{a.code} · {a.status} · {a.received_qty||0}/{a.expected_qty} PCS</Text>)}</Paginated>}{!data?.asns.length&&<Text style={s.body}>No inbound shipments in your scope.</Text>}</Card>
  <Button title="Sign out" secondary onPress={()=>void logout()}/>
 </WarehouseScreen>;
}
