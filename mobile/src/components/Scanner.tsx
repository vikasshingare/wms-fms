import {IS_WMS} from '../lib/application';
import {WarehouseHero} from './WarehouseArtwork';
import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, View, ScrollView } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Button, ErrorText, Field, Icon, s, Text } from "./ui";
export function Scanner({
  visible,
  onClose,
  onScan,
  label = "asset barcode",
}: {
  visible: boolean;
  label?: string;
  onClose: () => void;
  onScan: (serial: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState("");
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");
  const scan = (value: string) => {
    setCamera(false);
    onScan(value.trim());
    onClose();
  };
  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:24,paddingBottom:36,gap:18}}>
          <View style={s.split}>
            <View style={s.row}>
              <Icon name="maximize" />
              <Text style={s.sectionTitle}>Scan {label}</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close scanner" style={{minHeight:44,minWidth:44,alignItems:"center",justifyContent:"center"}}>
              <Icon name="x" />
            </Pressable>
          </View>
          <>{IS_WMS&&<WarehouseHero title="Scan & verify" description="Capture the label. Enter missed barcodes manually." process="storage" eyebrow="WAREHOUSE SCANNER"/>}</><Text style={s.body}>
            Scan the label or enter the barcode manually.
          </Text>
          {camera && permission?.granted ? (
            <View style={styles.camera}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{
                  barcodeTypes: [
                    "qr",
                    "code128",
                    "code39",
                    "ean13",
                    "ean8",
                    "datamatrix",
                  ],
                }}
                onBarcodeScanned={({ data }) => scan(data)}
              />
              <View pointerEvents="none" style={styles.target} />
            </View>
          ) : (
            <Button
              title="Open camera scanner"
              secondary
              icon="camera"
              onPress={async () => {
                try {
                  const p = permission?.granted
                    ? permission
                    : await requestPermission();
                  if (!p.granted)
                    throw new Error(
                      "Camera access was denied. Enter the serial manually below.",
                    );
                  setCamera(true);
                } catch (e: any) {
                  setError(e.message);
                }
              }}
            />
          )}
          <Field
            label="Barcode"
            placeholder="e.g. S360-POS-1001"
            value={manual}
            onChangeText={setManual}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ErrorText error={error} />
          <Button
            title="Use barcode"
            disabled={!manual.trim()}
            onPress={() => scan(manual)}
          />
        </ScrollView></View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "#14112688",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  sheet: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',

    gap: 18,
  },
  camera: {
    height: 240,
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: "#111",
  },
  target: {
    position: "absolute",
    left: "15%",
    top: "25%",
    width: "70%",
    height: "50%",
    borderWidth: 2,
    borderColor: "#BAA3FF",
    borderRadius: 12,
  },
});
