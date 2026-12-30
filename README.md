# Weather Nexus React

A modern weather dashboard for any place on Earth. It needs no API key, no account and no backend.

![Weather Nexus on a desktop screen, dark theme](docs/desktop.png)

<img src="docs/mobile.png" alt="Weather Nexus on a phone, light theme" width="280">

## Features

**Forecast**
- Current conditions, with a plain-language summary and clothing suggestions
- Rain and snow for the next 3 hours, in 15-minute steps
- Interactive 24 or 48-hour chart: temperature, rain, wind, humidity, UV and pressure, also available as a table
- Daily forecast up to 16 days ahead, with details for each day

**Confidence and context**
- Comparison of 6 independent weather models, showing how far they agree
- Today compared with the same week in the past 10 years

**Maps, air and safety**
- Animated rain radar for the past hour
- Air quality index, pollutants and pollen (pollen in Europe only)
- Official National Weather Service alerts in the US, and forecast-based advisories everywhere

**Planning**
- Best time for running, cycling, picnics, drying laundry and stargazing
- Sun position, daylight length and moon phases
- Waves and sea temperature for coastal places

**App**
- Search with keyboard support (press `/`), saved places, recent places and shareable links
- Your choice of units and clock, and light, dark or automatic theme
- Installable, and shows the last saved forecast when offline
- Works from 320 px phones to wide desktops, with keyboard, screen reader and reduced-motion support

## Run it

Needs Node.js 22.12 or newer.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app at http://localhost:3000 |
| `npm test` | Runs the unit tests |
| `npm run build` | Type-checks and builds to `dist/` |
| `npm run preview` | Serves the build, including offline support |

`dist/` is a static site. It can be hosted anywhere, including in a sub-folder.

## Project structure

```
src/
  lib/         API client, unit conversion, time, moon and forecast logic (no React)
  hooks/       Data loading with caching, settings, DOM helpers
  components/  User interface
public/        Service worker, web app manifest, icons
```

## Data sources

| Data | Source |
| --- | --- |
| Forecast, models, history, air quality, marine, place search | [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) |
| Rain radar | [RainViewer](https://www.rainviewer.com/) |
| Map | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors |
| US alerts | [National Weather Service](https://www.weather.gov/) |
| Name of your current location | [BigDataCloud](https://www.bigdatacloud.com/) |

Open-Meteo's free service is for non-commercial use and has a daily request limit. Check each provider's terms before using this app commercially.

## Privacy

There is no tracking. Settings and saved places stay in your browser. If you share your location, it is rounded to about 1 km before it is sent to the services above, and it is kept out of the page address unless you use the share button.

## Limits

- Advisories outside the US are worked out from the forecast. They are not official warnings.
- Radar coverage varies by region.
- Forecasts beyond about a week show a trend, not a reliable daily prediction.
