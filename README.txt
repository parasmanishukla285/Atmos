ATMOS | Weather, Beautifully Simple

Files
- index.html: dashboard structure and theme controls
- style.css: responsive styling, 12 biome palettes, effects and graph themes
- script.js: weather data, geolocation, city search, biome classification, forecasts, AQI, charts and controls

Run
1. Extract the ZIP.
2. Open the folder in VS Code.
3. Run index.html with Live Server (recommended).
4. Allow location access when the browser asks. Atmos uses your current location as the default and does not fall back to a preset city.

Notes
- Weather and air-quality data use Open-Meteo APIs.
- Browser geolocation generally requires HTTPS or localhost. Live Server uses localhost.
- First visit follows the operating system's Light/Dark preference. The new header toggle lets you switch manually; your choice is saved in browser local storage.
- Plains is the default palette and uses the approved teal colour scheme.
- City classification prioritizes physical geography (coast, river, desert, mountains, plateau, etc.). A city is not classified as Urban just because it is a city.
- Landscape illustration and biome palette update together after a location is loaded.
- 12h/24h and Celsius/Fahrenheit preferences are saved in browser local storage.
- Saved places are stored in browser local storage.
