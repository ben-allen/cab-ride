// Route data for the cab-ride map.
// Each route needs a YouTube video id and a list of stations.
// Times are seconds into the video: arr = train stops, dep = train starts moving.
//
// Map drawing, in order of preference:
//   1. `line` names a line in window.NETWORK below, and every station name is in NETWORK.coords:
//      the map is drawn from real station locations, with the rest of the network shown faintly.
//   2. Every station has `shape: [x, y, labelSide]` (labelSide: N, S, E, W, NE, NW, SE, SW): a hand-drawn shape.
//   3. Otherwise the map falls back to a straight strip.

// SkyTrain network. Coordinates are [latitude, longitude] from Wikipedia's station articles.
window.NETWORK = {
  colors: { expo: "#2f7be0", millennium: "#f2c200", canada: "#1aa3d1" },
  coords: {
    "Waterfront": [49.28583, -123.11167], "Burrard": [49.285616, -123.120157], "Granville": [49.28275, -123.116639],
    "Stadium–Chinatown": [49.27944, -123.10944], "Main Street–Science World": [49.273114, -123.100348],
    "Commercial–Broadway": [49.2625, -123.06889], "Nanaimo": [49.248184, -123.05564], "29th Avenue": [49.244084, -123.045931],
    "Joyce–Collingwood": [49.23835, -123.031704], "Patterson": [49.22967, -123.012376], "Metrotown": [49.225463, -123.003182],
    "Royal Oak": [49.220004, -122.988381], "Edmonds": [49.212054, -122.959226], "22nd Street": [49.2, -122.94917],
    "New Westminster": [49.201354, -122.912716], "Columbia": [49.20476, -122.906161], "Scott Road": [49.20444, -122.87417],
    "Gateway": [49.198945, -122.850559], "Surrey Central": [49.189473, -122.847871], "King George": [49.1827, -122.8446],
    "Sapperton": [49.22443, -122.88964], "Braid": [49.23322, -122.88283], "Lougheed Town Centre": [49.24846, -122.89702],
    "Production Way–University": [49.25337, -122.91815],
    "VCC–Clark": [49.265753, -123.078825], "Renfrew": [49.25889, -123.04528], "Rupert": [49.26083, -123.03278],
    "Gilmore": [49.26489, -123.01351], "Brentwood Town Centre": [49.26633, -123.00163], "Holdom": [49.26469, -122.98222],
    "Sperling–Burnaby Lake": [49.25914, -122.96391], "Lake City Way": [49.25458, -122.93903], "Burquitlam": [49.26139, -122.88972],
    "Moody Centre": [49.27806, -122.84579], "Inlet Centre": [49.27722, -122.82778], "Coquitlam Central": [49.27389, -122.8],
    "Lincoln": [49.280425, -122.793915], "Lafarge Lake–Douglas": [49.28556, -122.79167],
    "Vancouver City Centre": [49.28202, -123.11875], "Yaletown–Roundhouse": [49.27455, -123.1219], "Olympic Village": [49.26639, -123.11583],
    "Broadway–City Hall": [49.26278, -123.11444], "King Edward": [49.24917, -123.11583], "Oakridge–41st Avenue": [49.23306, -123.11667],
    "Langara–49th Avenue": [49.22639, -123.11611], "Marine Drive": [49.20972, -123.11694], "Bridgeport": [49.19556, -123.12611],
    "Aberdeen": [49.18389, -123.13639], "Lansdowne": [49.17472, -123.13639], "Richmond–Brighouse": [49.16806, -123.13639],
    "Templeton": [49.19667, -123.14639], "Sea Island Centre": [49.19306, -123.15806], "YVR–Airport": [49.19417, -123.17833]
  },
  // Each entry is one unbranched run of track, listed station by station.
  lines: [
    { line: "expo", stations: ["Waterfront", "Burrard", "Granville", "Stadium–Chinatown", "Main Street–Science World", "Commercial–Broadway", "Nanaimo", "29th Avenue", "Joyce–Collingwood", "Patterson", "Metrotown", "Royal Oak", "Edmonds", "22nd Street", "New Westminster", "Columbia", "Scott Road", "Gateway", "Surrey Central", "King George"] },
    { line: "expo", stations: ["Columbia", "Sapperton", "Braid", "Lougheed Town Centre", "Production Way–University"] },
    { line: "millennium", stations: ["VCC–Clark", "Commercial–Broadway", "Renfrew", "Rupert", "Gilmore", "Brentwood Town Centre", "Holdom", "Sperling–Burnaby Lake", "Lake City Way", "Production Way–University", "Lougheed Town Centre", "Burquitlam", "Moody Centre", "Inlet Centre", "Coquitlam Central", "Lincoln", "Lafarge Lake–Douglas"] },
    { line: "canada", stations: ["Waterfront", "Vancouver City Centre", "Yaletown–Roundhouse", "Olympic Village", "Broadway–City Hall", "King Edward", "Oakridge–41st Avenue", "Langara–49th Avenue", "Marine Drive", "Bridgeport", "Aberdeen", "Lansdowne", "Richmond–Brighouse"] },
    { line: "canada", stations: ["Bridgeport", "Templeton", "Sea Island Centre", "YVR–Airport"] }
  ]
};

window.ROUTES = {
  expo: {
    name: "Expo Line",
    subtitle: "Waterfront to King George",
    line: "expo",
    color: "#2f7be0",
    videoId: "Xx7EQuxmh7A",
    credit: "Video: DJ Hammers Transport",
    landmarks: [{ text: "SkyBridge", between: [15, 16], dy: 30 }],
    stations: [
      { name: "Waterfront",                arr:   43.2, dep:   66.0 },
      { name: "Burrard",                   arr:  134.8, dep:  160.8 },
      { name: "Granville",                 arr:  201.8, dep:  231.0 },
      { name: "Stadium–Chinatown",         arr:  291.5, dep:  322.5 },
      { name: "Main Street–Science World", arr:  412.2, dep:  449.0 },
      { name: "Commercial–Broadway",       arr:  606.8, dep:  631.8 },
      { name: "Nanaimo",                   arr:  747.8, dep:  773.0 },
      { name: "29th Avenue",               arr:  839.8, dep:  867.8 },
      { name: "Joyce–Collingwood",         arr:  953.5, dep:  984.8 },
      { name: "Patterson",                 arr: 1088.0, dep: 1114.0 },
      { name: "Metrotown",                 arr: 1184.5, dep: 1220.0 },
      { name: "Royal Oak",                 arr: 1315.2, dep: 1335.8 },
      { name: "Edmonds",                   arr: 1496.8, dep: 1521.8 },
      { name: "22nd Street",               arr: 1665.0, dep: 1686.8 },
      { name: "New Westminster",           arr: 1837.8, dep: 1866.0 },
      { name: "Columbia",                  arr: 1921.8, dep: 1951.2 },
      { name: "Scott Road",                arr: 2125.0, dep: 2150.5 },
      { name: "Gateway",                   arr: 2280.2, dep: 2306.8 },
      { name: "Surrey Central",            arr: 2394.0, dep: 2424.2 },
      { name: "King George",               arr: 2495.0, dep: null   }
    ]
  },
  millennium: {
    name: "Millennium Line",
    subtitle: "VCC–Clark to Lafarge Lake–Douglas",
    line: "millennium",
    color: "#f2c200",
    trainColor: "#ffffff",   // the usual amber train marker is hard to see on a yellow line
    videoId: "zBh7cQ43MvE",
    credit: "Video: DJ Hammers Transport",
    landmarks: [{ text: "Tunnel", between: [11, 12], dy: -22 }],
    stations: [
      { name: "VCC–Clark",                 arr:   24.0, dep:  120.0 },
      { name: "Commercial–Broadway",       arr:  186.0, dep:  242.8 },
      { name: "Renfrew",                   arr:  353.0, dep:  376.5 },
      { name: "Rupert",                    arr:  454.5, dep:  476.5 },
      { name: "Gilmore",                   arr:  588.2, dep:  614.5 },
      { name: "Brentwood Town Centre",     arr:  685.0, dep:  713.8 },
      { name: "Holdom",                    arr:  812.0, dep:  836.2 },
      { name: "Sperling–Burnaby Lake",     arr:  935.8, dep:  962.2 },
      { name: "Lake City Way",             arr: 1080.2, dep: 1089.2 },
      { name: "Production Way–University", arr: 1196.2, dep: 1230.5 },
      { name: "Lougheed Town Centre",      arr: 1339.5, dep: 1375.0 },
      { name: "Burquitlam",                arr: 1529.8, dep: 1550.2 },
      { name: "Moody Centre",              arr: 1795.5, dep: 1814.8 },
      { name: "Inlet Centre",              arr: 1909.5, dep: 1936.0 },
      { name: "Coquitlam Central",         arr: 2087.2, dep: 2111.2 },
      { name: "Lincoln",                   arr: 2192.2, dep: 2215.8 },
      { name: "Lafarge Lake–Douglas",      arr: 2293.5, dep: null   }
    ]
  }
};
