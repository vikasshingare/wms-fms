import {Paginated} from '../components/Paginated';
import {SearchableSelect} from '../components/SearchableSelect';
import React, { useState } from "react";
import {
  View,
} from "react-native";
import { useStore } from "../lib/store";
import {
  Text,
  Badge,
  Button,
  C,
  Card,
  Empty,
  ErrorText,
  Field,
  Header,
  Icon,
  Screen,
  Section,
  s,
} from "../components/ui";
import { Scanner } from "../components/Scanner";
export default function ReturnStock() {
  const { data, user, submit, setNotice } = useStore();
  const [assetId, setAssetId] = useState<number | null>(null),
    [destination, setDestination] = useState<number | null>(null),
    [reason, setReason] = useState(""),
    [condition, setCondition] = useState("GOOD"),
    [scanner, setScanner] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const outstanding = (data?.returns || []).filter(
    (r) => !["RECEIVED", "COMPLETED"].includes(r.status),
  );
  const assets = (data?.assets || []).filter(
    (a) =>
      (a.holder_user_id === user?.id || a.location_id === user?.location_id) &&
      !outstanding.some((r) => r.asset_id === a.id),
  );
  const destinations = (data?.locations || []).filter((l) =>
    ["STAGING", "REPAIR", "QUARANTINE"].includes(l.type),
  );
  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await submit(
        "/returns",
        {
          asset_id: assetId,
          destination_location_id: destination,
          reason: reason.trim(),
          condition,
        },
        `Return · ${assets.find((a) => a.id === assetId)?.serial}`,
      );
      setNotice(
        r.queued
          ? "Return request saved to your outbox."
          : "Return requested. Keep the asset until the receiving team confirms handover.",
      );
      setAssetId(null);
      setReason("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      header={
        <Header
          title="Send & return stock"
          subtitle="A clear handover. A complete history."
          back
        />
      }
    >
      <Card style={{ backgroundColor: "#F1EBFF", borderColor: "#E0D6FA" }}>
        <View style={s.row}>
          <Icon name="shield" size={22} />
          <Text style={[s.body, { flex: 1, color: C.purpleDark }]}>
            Assets stay in your custody until the warehouse confirms physical
            receipt.
          </Text>
        </View>
      </Card>
      <Button
        title="Scan an asset to return"
        secondary
        icon="maximize"
        onPress={() => setScanner(true)}
      />
      <Section title="Choose an asset" />
      {<SearchableSelect label="Asset" value={assetId===null?'':String(assetId)} options={assets.map(a=>({value:String(a.id),label:a.serial,description:a.product_name}))} onChange={value=>setAssetId(Number(value))}/>}
      {!assets.length && (
        <Empty
          title="No assets available to return"
          description="Assets already in an open return cannot be submitted again."
          icon="box"
        />
      )}
      {assetId !== null && (
        <>
          <Section title="Receiving location" />
          <View style={{ gap: 8 }}>
            {<SearchableSelect label="Receiving warehouse" value={destination===null?'':String(destination)} options={destinations.map(l=>({value:String(l.id),label:l.name,description:l.code}))} onChange={value=>setDestination(Number(value))}/>}
          </View>
          <Section title="Asset condition" />
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {<SearchableSelect label="Asset condition" value={condition} options={['GOOD','DEFECTIVE','DAMAGED'].map(c=>({value:c,label:c.charAt(0)+c.slice(1).toLowerCase()}))} onChange={setCondition}/>}
          </View>
          <Field
            label="Return reason"
            placeholder="Why is this asset being returned?"
            value={reason}
            onChangeText={setReason}
            multiline
          />
          <ErrorText error={error} />
          <Button
            title="Create return handover"
            icon="upload"
            busy={busy}
            disabled={!destination || !reason.trim()}
            onPress={send}
          />
        </>
      )}
      <Section title="Pending handovers" />
      {<Paginated items={outstanding} label="Pending handovers" resetKey={''}>{pageRows => pageRows.map((r) => (
        <Card key={r.id}>
          <View style={s.split}>
            <Text style={s.sectionTitle}>{r.code}</Text>
            <Badge status={r.status} />
          </View>
          <Text style={[s.small, { color: C.purple }]}>{r.serial}</Text>
          <Text style={s.body}>{r.destination_name}</Text>
        </Card>
      ))}</Paginated>}
      {!outstanding.length && (
        <Text style={s.small}>No return handovers are pending.</Text>
      )}
      <Scanner
        visible={scanner}
        onClose={() => setScanner(false)}
        onScan={(serial) => {
          const a = assets.find((a) => a.serial === serial);
          if (a) {
            setAssetId(a.id);
            setError("");
          } else
            setNotice("This serial is not available in your stock to return.");
        }}
      />
    </Screen>
  );
}
