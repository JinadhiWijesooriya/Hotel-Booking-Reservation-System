"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { useApp } from "@/context/AppContext";
import { formatMoney } from "@/lib/currency";
import { Hotel, NearbyAttraction } from "@/lib/types";

export interface RouteStop {
  label: string;
  detail: string;
  lat: number;
  lng: number;
  day: number;
}

interface InteractiveMapProps {
  hotels?: Hotel[];
  attractions?: NearbyAttraction[];
  routeStops?: RouteStop[];
  highlightedId?: number | null;
  onSelectHotel?: (hotelId: number) => void;
  onBoundsChange?: (bounds: string) => void;
  heightClass?: string;
  singleHotel?: boolean;
}

export default function InteractiveMap({
  hotels = [],
  attractions = [],
  routeStops = [],
  highlightedId,
  onSelectHotel,
  onBoundsChange,
  heightClass = "h-[600px]",
  singleHotel = false,
}: InteractiveMapProps) {
  const { currency } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [30, 15],
      zoom: 2,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: [number, number][] = [];

    // Hotel price-pill markers
    hotels.forEach((hotel) => {
      const latlng: [number, number] = [hotel.latitude, hotel.longitude];
      bounds.push(latlng);

      const priceLabel = formatMoney(hotel.price_per_night, currency);
      const isActive = highlightedId === hotel.id;

      const icon = L.divIcon({
        className: "lumina-price-marker",
        html: `<div class="lumina-price-pill ${isActive ? "active" : ""}">${priceLabel}</div>`,
        iconSize: [72, 30],
        iconAnchor: [36, 15],
      });

      const img =
        hotel.images?.[0] ||
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80";

      const popupHtml = `
        <div style="font-family: Inter, sans-serif;">
          <img src="${img}" alt="${hotel.name}" style="width:100%;height:120px;object-fit:cover;display:block;" />
          <div style="padding:12px;">
            <div style="font-size:11px;font-weight:600;color:#0D5C58;text-transform:uppercase;">${hotel.city}, ${hotel.country}</div>
            <div style="font-size:14px;font-weight:700;color:#0f172a;margin-top:2px;">${hotel.name}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
              <span style="font-size:14px;font-weight:700;color:#0f172a;">${priceLabel}<span style="font-size:11px;font-weight:400;color:#64748b;"> / night</span></span>
              <span style="font-size:12px;font-weight:600;color:#92400e;">★ ${hotel.review_score.toFixed(2)}</span>
            </div>
            <a href="/hotels/${hotel.id}" style="display:block;text-align:center;margin-top:10px;background:#0D5C58;color:#fff;padding:7px 12px;border-radius:10px;font-size:12px;font-weight:600;text-decoration:none;">View &amp; Book</a>
          </div>
        </div>
      `;

      const marker = L.marker(latlng, { icon }).bindPopup(popupHtml);
      marker.on("click", () => onSelectHotel?.(hotel.id));
      marker.addTo(group);
    });

    // Nearby attraction pins on Hotel Detail map
    attractions.forEach((a) => {
      const latlng: [number, number] = [a.lat, a.lng];
      bounds.push(latlng);
      const pin = L.circleMarker(latlng, {
        radius: 7,
        fillColor: "#C89B3C",
        color: "#ffffff",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      }).bindPopup(
        `<div style="padding:10px;font-family:Inter,sans-serif;">
          <div style="font-size:10px;font-weight:700;color:#C89B3C;text-transform:uppercase;">${a.type} · ${a.distance}</div>
          <div style="font-size:13px;font-weight:700;color:#0f172a;margin-top:2px;">${a.name}</div>
        </div>`
      );
      pin.addTo(group);
    });

    // AI Itinerary Route Stops & Polyline
    if (routeStops.length > 0) {
      const coords: [number, number][] = routeStops.map((s) => [s.lat, s.lng]);
      coords.forEach((c) => bounds.push(c));
      L.polyline(coords, {
        color: "#0D5C58",
        weight: 3,
        dashArray: "6, 8",
        opacity: 0.85,
      }).addTo(group);

      routeStops.forEach((s, i) => {
        const icon = L.divIcon({
          className: "lumina-price-marker",
          html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:#0D5C58;color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.25);">${i + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker([s.lat, s.lng], { icon })
          .bindPopup(
            `<div style="padding:10px;font-family:Inter,sans-serif;">
              <div style="font-size:10px;font-weight:700;color:#0D5C58;text-transform:uppercase;">Day ${s.day} · Stop ${i + 1}</div>
              <div style="font-size:13px;font-weight:700;color:#0f172a;margin-top:2px;">${s.label}</div>
              <div style="font-size:11px;color:#475569;margin-top:4px;">${s.detail}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    if (singleHotel && bounds.length >= 1) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 14, { animate: false });
      } else {
        map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 14 });
      }
    } else if (bounds.length > 0 && !highlightedId) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 13 });
    }
  }, [hotels, attractions, routeStops, currency, highlightedId, singleHotel, onSelectHotel]);

  const handleSearchArea = () => {
    const map = mapRef.current;
    if (!map || !onBoundsChange) return;
    const b = map.getBounds();
    const boundsStr = `${b.getSouth().toFixed(4)},${b.getWest().toFixed(4)},${b.getNorth().toFixed(4)},${b.getEast().toFixed(4)}`;
    onBoundsChange(boundsStr);
  };

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full z-0" />
      {onBoundsChange && (
        <button
          type="button"
          onClick={handleSearchArea}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-[450] rounded-full bg-white/95 backdrop-blur border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-900 shadow-lg hover:bg-[#0D5C58] hover:text-white hover:border-[#0D5C58] transition cursor-pointer"
        >
          Search this area
        </button>
      )}
    </div>
  );
}
