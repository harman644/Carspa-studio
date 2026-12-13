import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';

export interface MapMarkerPoint {
  id: string;
  title: string;
  subtitle: string;
  address?: string;
  lat: number;
  lng: number;
  isPrimary?: boolean;
}

interface StudioMapProps {
  center: { lat: number; lng: number };
  markers: MapMarkerPoint[];
  heightClass?: string;
  zoom?: number;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

function MarkerWithInfo({
  point,
}: {
  point: MapMarkerPoint;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(Boolean(point.isPrimary));

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: point.lat, lng: point.lng }}
        title={point.title}
        onClick={() => setOpen(true)}
      >
        <Pin
          background={point.isPrimary ? '#119447' : '#F5BD12'}
          borderColor={point.isPrimary ? '#080808' : '#151515'}
          glyphColor={point.isPrimary ? '#FFFFFF' : '#080808'}
          scale={point.isPrimary ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => setOpen(false)}
        >
          <div className="p-1 text-[#080808] space-y-1.5">
            <p className="font-semibold text-sm leading-snug">{point.title}</p>
            <p className="text-xs text-neutral-600">{point.subtitle}</p>
            {point.address && (
              <p className="text-xs text-neutral-500">{point.address}</p>
            )}
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#119447] hover:underline pt-1"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open Directions
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export const StudioMap: React.FC<StudioMapProps> = ({
  center,
  markers,
  heightClass = 'h-[400px]',
  zoom = 13,
}) => {
  if (!MAPS_API_KEY) {
    const primary = markers[0] || {
      lat: center.lat,
      lng: center.lng,
      title: 'CarsPaa Studio',
      address: '',
    };
    const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${primary.lat},${primary.lng}`;
    return (
      <div
        className={`w-full ${heightClass} rounded-xl bg-[#151515] border border-white/10 flex flex-col items-center justify-center p-6 text-center gap-4`}
      >
        <div className="w-12 h-12 rounded-full bg-[#119447]/15 border border-[#119447]/40 flex items-center justify-center text-[#119447]">
          <MapPin className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-md">
          <p className="font-display font-semibold text-white">{primary.title}</p>
          <p className="text-sm text-[#A5A5A5]">
            {primary.address || 'Interactive map requires a configured Google Maps API key.'}
          </p>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-sm font-semibold hover:bg-[#e5ae0b] transition-colors"
        >
          <Navigation className="w-4 h-4" />
          Get Directions on Google Maps
        </a>
      </div>
    );
  }

  return (
    <div
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-white/10 bg-[#151515]`}
    >
      <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']} language="en">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={center}
          defaultZoom={zoom}
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {markers.map((m) => (
            <MarkerWithInfo key={m.id} point={m} />
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
};
