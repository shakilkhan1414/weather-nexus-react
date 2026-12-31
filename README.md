<div align="center">

<img src=".github/assets/banner.svg" width="100%" alt="Weather Nexus: a weather dashboard for any place on Earth"/>

<br/>

<a href="https://weather.shakildev.com"><img src="https://img.shields.io/badge/Live%20demo-weather.shakildev.com-3ddc84?style=for-the-badge&labelColor=0a111e" alt="Live demo"/></a>

<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19"/>
<img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 7"/>
<img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8"/>
<img src="https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4"/>
<img src="https://img.shields.io/badge/Maps-Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet"/>
<img src="https://img.shields.io/badge/Tests-Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest"/>

</div>

**Weather Nexus** is a modern weather dashboard for any place on Earth. It needs **no API key, no account and no backend**: the browser talks straight to open weather services, and the app keeps your settings and saved places on your device.

<table>
<tr>
<td width="74%"><a href="https://weather.shakildev.com"><img src="docs/desktop.png" width="100%" alt="Weather Nexus on a desktop screen, dark theme"/></a></td>
<td width="26%"><img src="docs/mobile.png" width="100%" alt="Weather Nexus on a phone, light theme"/></td>
</tr>
</table>

## ✨ Features

<table>
<tr><td valign="top" width="50%">

**🌤️ Forecast**
- Current conditions with a plain-language summary and **clothing suggestions**
- Rain and snow for the next 3 hours, in **15-minute steps**
- Interactive 24 or 48-hour chart: temperature, rain, wind, humidity, UV and pressure, also available as a table
- Daily forecast up to **16 days** ahead, with details for each day

**🎯 Confidence and context**
- Comparison of **6 independent weather models**, showing how far they agree
- Today compared with the same week in the past 10 years

**🗺️ Maps, air and safety**
- Animated **rain radar** for the past hour
- Air quality index, pollutants and pollen (pollen in Europe only)
- Official National Weather Service alerts in the US, and forecast-based advisories everywhere

</td><td valign="top" width="50%">

**🏃 Planning**
- Best time for running, cycling, picnics, drying laundry and stargazing
- Sun position, daylight length and moon phases
- Waves and sea temperature for coastal places

**📱 App**
- Search with keyboard support (press `/`), saved places, recent places and shareable links
- Your choice of units and clock, and light, dark or automatic theme
- **Installable**, and shows the last saved forecast when offline
- Works from 320 px phones to wide desktops, with keyboard, screen reader and reduced-motion support

**🔒 Privacy**
- No tracking. Settings and saved places stay in your browser
- A shared location is rounded to about 1 km before it is sent to the services below, and it is kept out of the page address unless you use the share button

</td></tr>
</table>

## 🏗️ How it works

```mermaid
flowchart LR
  UI[React components] --> H[Hooks<br/>useQuery cache · useSettings]
  H --> L[lib/<br/>API client · units · time · astro · insights]
  L --> OM[(Open-Meteo<br/>forecast · models · history · air · marine)]
  L --> RV[(RainViewer<br/>radar)]
  L --> NWS[(National Weather Service<br/>US alerts)]
  L --> BDC[(BigDataCloud<br/>place name)]
  SW[Service worker] --> UI
  H --> LS[(Browser storage<br/>settings · places · last forecast)]
```

- **Logic without React:** unit conversion, time, moon and forecast logic live in `src/lib` and are unit-tested
- **Offline:** a small service worker caches the app itself, and the page keeps the last forecast
- **Static build:** `dist/` can be hosted anywhere, including in a sub-folder

## 🚀 Getting started

**Requirements:** Node.js 22.12 or newer.

```bash
git clone https://github.com/shakilkhan1414/weather-nexus-react.git
cd weather-nexus-react
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the build, including offline support |

## 📁 Project structure

```
src/
├── lib/          # API client, unit conversion, time, moon and forecast logic (no React)
├── hooks/        # data loading with caching, settings, DOM helpers
└── components/   # user interface
public/           # service worker, web app manifest, icons
```

## 📡 Data sources

| Data | Source |
|---|---|
| Forecast, models, history, air quality, marine, place search | [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) |
| Rain radar | [RainViewer](https://www.rainviewer.com/) |
| Map | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors |
| US alerts | [National Weather Service](https://www.weather.gov/) |
| Name of your current location | [BigDataCloud](https://www.bigdatacloud.com/) |

> Open-Meteo's free service is for non-commercial use and has a daily request limit. Check each provider's terms before using this app commercially.

## ⚠️ Limits

- Advisories outside the US are worked out from the forecast. They are not official warnings.
- Radar coverage varies by region.
- Forecasts beyond about a week show a trend, not a reliable daily prediction.

<div align="center">
<br/>

Built by **[MD Shakil Khan](https://github.com/shakilkhan1414)** · [Portfolio](https://shakildev.com) · [LinkedIn](https://www.linkedin.com/in/shakilkhan19/)

</div>
