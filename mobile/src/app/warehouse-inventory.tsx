import {Paginated} from '../components/Paginated';
import React,{useState} from 'react';
import {Redirect} from 'expo-router';
import {Text,Screen,Header,Card,Field,s} from '../components/ui';
import {useStore} from '../lib/store';
import {IS_WMS} from '../lib/application';
export default function WarehouseInventory(){
 const {token,data}=useStore(),[search,setSearch]=useState('');
 if(!token)return <Redirect href="/login"/>;
 if(!IS_WMS)return <Redirect href="/(tabs)"/>;
 const rows=(data?.assets||[]).filter(a=>[a.serial,a.product_name,a.location_name,a.status].join(' ').toLowerCase().includes(search.toLowerCase()));
 return <Screen header={<Header title="Warehouse inventory" subtitle="Stock in authorized locations" back/>}>
  <Field label="Search serial, product or location" value={search} onChangeText={setSearch}/><Text style={s.body}>{rows.length} units</Text>
  {<Paginated items={rows} label="Warehouse inventory" resetKey={search}>{pageRows => pageRows.map(a=><Card key={a.id}><Text style={s.sectionTitle}>{a.serial}</Text><Text style={s.body}>{a.product_name} · {a.status}</Text><Text style={s.small}>{a.location_name}</Text></Card>)}</Paginated>}
 </Screen>;
}
