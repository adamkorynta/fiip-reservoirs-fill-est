import { useState } from 'react'
import { CircleMarker, LayersControl, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import { ALERT_COLOR, fillColor, fmt, type ReservoirRow } from '../lib/calc.ts'
import { ReservoirDetail } from './ReservoirDetail.tsx'

interface Props {
  rows: ReservoirRow[]
  setOverride: (key: string, value: number | undefined) => void
}

/** GIS view: click a reservoir node to open its detail panel. */
export function MapView({ rows, setOverride }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = rows.find((r) => r.reservoir.id === selectedId)

  return (
    <div className="map-layout">
      <div className="map-pane">
        <MapContainer center={[47.5, -114.1]} zoom={9} className="map" scrollWheelZoom>
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name="Satellite">
              <TileLayer
                attribution="Tiles &copy; Esri"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Streets">
              <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
            </LayersControl.BaseLayer>
          </LayersControl>
          {rows.map((row) => {
            const r = row.reservoir
            const active = r.id === selectedId
            return (
              <CircleMarker
                key={r.id}
                center={[r.lat, r.lon]}
                radius={active ? 14 : 10}
                pathOptions={{ color: active ? '#fff' : '#212529', weight: active ? 3 : 1.5, fillColor: fillColor(row.pctFull), fillOpacity: 0.95 }}
                eventHandlers={{ click: () => setSelectedId(r.id) }}
              >
                <Tooltip direction="top" offset={[0, -8]}>
                  <strong>{r.name}</strong>
                  <br />
                  {row.pctFull === undefined ? 'No volume data' : `${fmt(row.pctFull, 1)}% full`}
                  {row.missing.length > 0 && (
                    <>
                      <br />
                      Incomplete: inputs needed
                    </>
                  )}
                </Tooltip>
              </CircleMarker>
            )
          })}
        </MapContainer>
        <div className="map-legend">
          <div className="fw-semibold small mb-1">% Full</div>
          {([
            ['red', '< 10 or > 90'],
            ['yellow', '10–20 or 80–90'],
            ['ok', '20–80'],
          ] as const).map(([alert, label]) => (
            <div key={alert} className="small">
              <span className="dot" style={{ background: ALERT_COLOR[alert] }} /> {label}
            </div>
          ))}
        </div>
      </div>

      <aside className="detail-pane" aria-live="polite">
        {selected ? (
          <>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h2 className="h4 mb-0">{selected.reservoir.name}</h2>
              <button type="button" className="btn-close" aria-label="Close details" onClick={() => setSelectedId(null)} />
            </div>
            <ReservoirDetail row={selected} setOverride={setOverride} />
          </>
        ) : (
          <div className="text-body-secondary text-center mt-5">
            <p className="fs-5 mb-1">Select a reservoir</p>
            <p className="small">Click a node on the map to see its storage, water balance, and notes.</p>
          </div>
        )}
      </aside>
    </div>
  )
}
