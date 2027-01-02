import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { mapHtml, MapMarker, MapLine } from '../lib/mapHtml';

/** Phone: the Leaflet page inside a WebView (react-native-webview is added by the APK build). */
export default function MapView({ markers, lines, fitKey, height = 220, pickable, onPick, onTap, focus }: { focus?: { lat: number; lng: number } | null; markers: MapMarker[]; lines?: MapLine[]; fitKey?: string | number; height?: number; pickable?: boolean; onPick?: (p: { lat: number; lng: number }) => void; onTap?: (id: string) => void }) {
  const WebView = require('react-native-webview').WebView;
  const ref = useRef<any>(null);
  const lastFit = useRef(fitKey);
  const first = useRef(mapHtml(markers, { pickable, lines, focus }));
  useEffect(() => {
    const refit = lastFit.current !== fitKey; lastFit.current = fitKey;
    try { ref.current?.postMessage(JSON.stringify({ markers, lines, refit, focus })); } catch { /* the map is optional */ }
  }, [JSON.stringify(markers), JSON.stringify(lines || []), fitKey, focus ? `${focus.lat},${focus.lng}` : '']);
  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden', backgroundColor: '#E9EEE8' }}>
      <WebView
        ref={ref} originWhitelist={['*']} source={{ html: first.current, baseUrl: 'https://otlobabis.com' }} javaScriptEnabled domStorageEnabled
        nestedScrollEnabled setSupportMultipleWindows={false}
        onMessage={(e: any) => { try { const d = JSON.parse(e.nativeEvent.data); if (d.picked && onPick) onPick(d.picked); if (d.tapped && onTap) onTap(d.tapped); } catch { /* not ours */ } }}
        style={{ backgroundColor: '#E9EEE8' }}
      />
    </View>
  );
}
