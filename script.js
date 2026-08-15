// Replace with your OpenWeatherMap API key (or provide via URL `?key=YOUR_KEY` or sessionStorage 'owm_key')
let API_KEY = 'YOUR_API_KEY_HERE';

// allow overriding API key from URL or sessionStorage for easier testing
try{
  const params = new URLSearchParams(window.location.search);
  const keyFromUrl = params.get('key');
  if(keyFromUrl){
    API_KEY = keyFromUrl;
    sessionStorage.setItem('owm_key', keyFromUrl);
  } else if(sessionStorage.getItem('owm_key')){
    API_KEY = sessionStorage.getItem('owm_key');
  }
}catch(e){
  // ignore URL parsing errors
}

// default units: 'metric' or 'imperial'
let units = sessionStorage.getItem('units') || 'metric';

const $ = id => document.getElementById(id);
const form = document.getElementById('search-form');
const input = document.getElementById('search');
const loadingEl = document.getElementById('loading');
const locBtn = document.getElementById('loc-btn');
const unitToggle = document.getElementById('unit-toggle');
const unitLabel = document.getElementById('unit');
const lastUpdatedEl = document.getElementById('last-updated');
const result = document.getElementById('result');
const errorEl = document.getElementById('error');

let debounceTimer;

async function fetchWeather(city){
  if(!city) return;
  if(!API_KEY || API_KEY === 'YOUR_API_KEY_HERE'){
    showError('API key missing. Add ?key=YOUR_KEY to the URL or set API_KEY in script.js');
    return;
  }
  showError('');
  showLoading(true);
  try{
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${units}&appid=${API_KEY}`;
    const res = await fetch(url);
    if(!res.ok){
      const body = await res.json().catch(()=>({message:res.statusText}));
      throw new Error(body.message || 'Failed to fetch weather');
    }
    const data = await res.json();
    renderWeather(data);
    // cache last successful search by city name
    if(data && data.name){
      sessionStorage.setItem('lastSearch', `city:${data.name}`);
    }
  }catch(err){
    showError(err.message || 'Error fetching weather');
  }
  finally{
    showLoading(false);
  }
}

async function fetchWeatherByCoords(lat, lon){
  if(lat == null || lon == null) return;
  showError('');
  showLoading(true);
  try{
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`;
    const res = await fetch(url);
    if(!res.ok){
      const body = await res.json().catch(()=>({message:res.statusText}));
      throw new Error(body.message || 'Failed to fetch weather');
    }
    const data = await res.json();
    renderWeather(data);
    sessionStorage.setItem('lastSearch', `coords:${lat},${lon}`);
  }catch(err){
    showError(err.message || 'Error fetching weather');
  } finally {
    showLoading(false);
  }
}

function renderWeather(data){
  if(!data || !data.main) return;
  const city = `${data.name}${data.sys && data.sys.country ? ', '+data.sys.country : ''}`;
  $('city').textContent = city;
  const tempVal = Math.round(data.main.temp);
  $('temp').textContent = tempVal;
  unitLabel.textContent = units === 'metric' ? '°C' : '°F';
  $('humidity').textContent = data.main.humidity;
  $('desc').textContent = data.weather && data.weather[0] ? data.weather[0].description : '';
  const iconCode = data.weather && data.weather[0] ? data.weather[0].icon : null;
  const icon = $('icon');
  if(iconCode){
    icon.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
    icon.alt = data.weather[0].description || 'weather icon';
    icon.classList.remove('hidden');
  } else {
    icon.classList.add('hidden');
  }
  result.classList.remove('hidden');
  // show last-updated timestamp
  if(lastUpdatedEl) lastUpdatedEl.textContent = `Updated: ${new Date().toLocaleTimeString()}`;
  // fetch short-term forecast (hourly) for rain chance and heat percent
  if(data.coord && data.coord.lat != null && data.coord.lon != null){
    fetchForecast(data.coord.lat, data.coord.lon);
  }
}

async function fetchForecast(lat, lon){
  if(!lat || !lon) return;
  try{
    const url = `https://api.openweathermap.org/data/2.5/onecall?lat=${lat}&lon=${lon}&exclude=minutely,current,daily,alerts&units=${units}&appid=${API_KEY}`;
    const res = await fetch(url);
    if(!res.ok) return;
    const f = await res.json();
    if(!f || !f.hourly) return;
    const next = f.hourly.slice(0,12);
    // probability of precipitation: use max pop (0-1) expressed as percent
    const maxPop = Math.max(...next.map(h=> (h.pop != null ? h.pop : 0)));
    const rainChanceEl = document.getElementById('rain-chance');
    if(rainChanceEl) rainChanceEl.textContent = Math.round(maxPop*100);
    // hot percent: percent of hours >= threshold (30C or 86F)
    const threshold = units === 'metric' ? 30 : 86;
    const hotCount = next.filter(h => (h.temp != null ? h.temp : -999) >= threshold).length;
    const hotPercent = Math.round((hotCount / next.length) * 100);
    const hotEl = document.getElementById('hot-percent');
    if(hotEl) hotEl.textContent = `${hotPercent}% (${hotCount}/${next.length})`;
  }catch(e){
    // silently ignore forecast errors
  }
}

function showError(msg){
  if(!msg){
    errorEl.classList.add('hidden');
    errorEl.textContent = '';
    return;
  }
  errorEl.textContent = msg;
  errorEl.classList.remove('hidden');
  result.classList.add('hidden');
}

function showLoading(on){
  if(!loadingEl) return;
  if(on){
    loadingEl.classList.remove('hidden');
    input.setAttribute('disabled','');
  } else {
    loadingEl.classList.add('hidden');
    input.removeAttribute('disabled');
  }
}

// debounce input for dynamic search
input.addEventListener('input', (e)=>{
  clearTimeout(debounceTimer);
  const q = e.target.value.trim();
  if(!q){
    result.classList.add('hidden');
    showError('');
    return;
  }
  // faster debounce for more responsive search
  debounceTimer = setTimeout(()=> fetchWeather(q), 300);
});

form.addEventListener('submit',(e)=>{
  e.preventDefault();
  const q = input.value.trim();
  fetchWeather(q);
});

// current location button
if(locBtn){
  locBtn.addEventListener('click', ()=>{
    if(!navigator.geolocation){
      showError('Geolocation not supported');
      return;
    }
    showLoading(true);
    navigator.geolocation.getCurrentPosition(pos=>{
      fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
    }, err=>{
      showLoading(false);
      showError('Unable to retrieve location');
    }, {timeout:8000});
  });
}

// unit toggle
if(unitToggle){
  unitToggle.addEventListener('click', ()=>{
    units = units === 'metric' ? 'imperial' : 'metric';
    sessionStorage.setItem('units', units);
    // re-fetch last search with new units
    const last = sessionStorage.getItem('lastSearch');
    if(last){
      if(last.startsWith('city:')){
        fetchWeather(last.slice(5));
      } else if(last.startsWith('coords:')){
        const [,coords]=last.split(':');
        const [lat,lon]=coords.split(',');
        fetchWeatherByCoords(lat,lon);
      }
    }
  });
}

// restore last search on load
window.addEventListener('DOMContentLoaded', ()=>{
  // set unit label
  unitLabel.textContent = units === 'metric' ? '°C' : '°F';
  const last = sessionStorage.getItem('lastSearch');
  if(last){
    if(last.startsWith('city:')){
      fetchWeather(last.slice(5));
    } else if(last.startsWith('coords:')){
      const [,coords]=last.split(':');
      const [lat,lon]=coords.split(',');
      fetchWeatherByCoords(lat,lon);
    }
  }
});

// Optionally load a default city
// fetchWeather('New York');
