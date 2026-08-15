# Weather Search App

Simple client-side app that fetches live weather from OpenWeatherMap and shows city, temperature, humidity, and icons.

Setup
- Get an API key from https://openweathermap.org/api
- Open `script.js` and set `API_KEY` value.

Run
- Use any static server (recommended). Examples:

```bash
# Python 3
python -m http.server 8000

# or using VSCode Live Server extension
```

Open http://localhost:8000/ in your browser.

Notes
- The app uses `fetch` with `async/await` and a 500ms debounce on input.
- Replace the API key before use. For production, never embed API keys in client-side code.
