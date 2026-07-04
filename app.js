const $ = (selector) => document.querySelector(selector);
const state = { latitude: 35.6762, longitude: 139.6503, name: "東京", country: "日本", unit: "celsius" };

const weatherMap = {
  0: ["快晴", "☀️"], 1: ["晴れ", "🌤️"], 2: ["一部曇り", "⛅"], 3: ["曇り", "☁️"],
  45: ["霧", "🌫️"], 48: ["霧氷", "🌫️"], 51: ["弱い霧雨", "🌦️"], 53: ["霧雨", "🌦️"], 55: ["強い霧雨", "🌧️"],
  56: ["凍る霧雨", "🌧️"], 57: ["強い凍る霧雨", "🌧️"], 61: ["小雨", "🌦️"], 63: ["雨", "🌧️"], 65: ["強い雨", "🌧️"],
  66: ["凍る雨", "🌧️"], 67: ["強い凍る雨", "🌧️"], 71: ["小雪", "🌨️"], 73: ["雪", "🌨️"], 75: ["大雪", "❄️"],
  77: ["雪あられ", "❄️"], 80: ["にわか雨", "🌦️"], 81: ["にわか雨", "🌧️"], 82: ["激しいにわか雨", "⛈️"],
  85: ["にわか雪", "🌨️"], 86: ["激しいにわか雪", "❄️"], 95: ["雷雨", "⛈️"], 96: ["ひょうを伴う雷雨", "⛈️"], 99: ["激しい雷雨", "⛈️"]
};

function weather(code) { return weatherMap[code] || ["天気不明", "🌡️"]; }
function temp(value) { return `${Math.round(value)}°`; }
function setStatus(message = "", type = "") {
  const el = $("#status"); el.textContent = message; el.className = `status ${type}`; el.hidden = !message;
}
function dayLabel(dateString, index) {
  if (index === 0) return "今日"; if (index === 1) return "明日";
  return new Intl.DateTimeFormat("ja-JP", { weekday: "short" }).format(new Date(`${dateString}T12:00`));
}

async function loadWeather() {
  setStatus("最新の天気を取得しています…", "loading");
  const params = new URLSearchParams({
    latitude: state.latitude, longitude: state.longitude, timezone: "auto", forecast_days: "7", temperature_unit: state.unit,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
    hourly: "temperature_2m,weather_code,precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset"
  });
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error("天気情報を取得できませんでした");
    render(await response.json()); setStatus();
  } catch (error) { setStatus(`${error.message}。通信環境を確認して再度お試しください。`, "error"); }
}

function render(data) {
  const current = data.current; const [summary, icon] = weather(current.weather_code);
  $("#place-name").textContent = state.name; $("#country-name").textContent = state.country;
  $("#current-date").textContent = new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric", weekday: "long" }).format(new Date());
  $("#weather-summary").textContent = summary; $("#current-icon").textContent = icon; $("#current-temp").textContent = temp(current.temperature_2m);
  $("#feels-like").textContent = `体感温度 ${temp(current.apparent_temperature)}`;
  $("#humidity").textContent = `${current.relative_humidity_2m}%`; $("#wind").textContent = `${Math.round(current.wind_speed_10m)} ${data.current_units.wind_speed_10m}`;
  $("#precipitation").textContent = `${current.precipitation} ${data.current_units.precipitation}`; $("#uv").textContent = uvLabel(data.daily.uv_index_max[0]);
  $("#updated-at").textContent = `${new Date(current.time).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })} 更新`;

  const now = new Date(current.time).getTime(); let start = data.hourly.time.findIndex((t) => new Date(t).getTime() >= now); if (start < 0) start = 0;
  $("#hourly-list").innerHTML = data.hourly.time.slice(start, start + 12).map((time, offset) => {
    const i = start + offset; const label = offset === 0 ? "現在" : new Date(time).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
    return `<article class="hour ${offset === 0 ? "current" : ""}"><span>${label}</span><b>${weather(data.hourly.weather_code[i])[1]}</b><strong>${temp(data.hourly.temperature_2m[i])}</strong><small>💧 ${data.hourly.precipitation_probability[i]}%</small></article>`;
  }).join("");

  $("#daily-list").innerHTML = data.daily.time.map((date, i) => `<article class="day-card card ${i === 0 ? "today" : ""}">
    <div class="day-top"><div><span>${dayLabel(date, i)}</span><small>${new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric" }).format(new Date(`${date}T12:00`))}</small></div><b>${weather(data.daily.weather_code[i])[1]}</b></div>
    <p>${weather(data.daily.weather_code[i])[0]}</p><div class="temps"><strong>${temp(data.daily.temperature_2m_max[i])}</strong><span>${temp(data.daily.temperature_2m_min[i])}</span></div>
    <div class="rain">💧 降水確率 <strong>${data.daily.precipitation_probability_max[i]}%</strong></div></article>`).join("");
}

function uvLabel(value) { if (value < 3) return `${value.toFixed(1)} 低い`; if (value < 6) return `${value.toFixed(1)} 中程度`; if (value < 8) return `${value.toFixed(1)} 強い`; return `${value.toFixed(1)} 非常に強い`; }

$("#search-form").addEventListener("submit", async (event) => {
  event.preventDefault(); const query = $("#city-input").value.trim(); if (query.length < 2) return setStatus("2文字以上の都市名を入力してください。", "error");
  setStatus("都市を検索しています…", "loading");
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=ja&format=json`);
    const data = await response.json(); if (!data.results?.length) throw new Error("該当する都市が見つかりませんでした");
    const city = data.results[0]; Object.assign(state, { latitude: city.latitude, longitude: city.longitude, name: city.name, country: city.country || "" });
    $("#city-input").value = ""; await loadWeather();
  } catch (error) { setStatus(error.message, "error"); }
});

$("#location-button").addEventListener("click", () => {
  if (!navigator.geolocation) return setStatus("このブラウザは位置情報に対応していません。", "error");
  setStatus("現在地を確認しています…", "loading");
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    Object.assign(state, { latitude: coords.latitude, longitude: coords.longitude, name: "現在地", country: "" }); await loadWeather();
  }, () => setStatus("位置情報を取得できませんでした。ブラウザの許可設定をご確認ください。", "error"), { timeout: 10000 });
});

document.querySelectorAll(".unit").forEach((button) => button.addEventListener("click", () => {
  state.unit = button.dataset.unit; document.querySelectorAll(".unit").forEach((el) => el.classList.toggle("active", el === button)); loadWeather();
}));

loadWeather();
