/** A base map without any network: a background and one label layer, like the real style has. */
export const offlineMapStyle = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: { places: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#f0f0ee" } },
    { id: "places", type: "symbol", source: "places" },
  ],
};
