import requests
from datetime import datetime
from math import radians, cos, sin, asin, sqrt
import json

NWS_BASE = "https://api.weather.gov"

def haversine_km(lat1, lon1, lat2, lon2) -> float:
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat/2)**2 + cos(lat1)*cos(lat2)*sin(dlon/2)**2
    c = 2 * asin(sqrt(a))
    return 6371.0 * c

def _headers():
    # NWS asks for a User-Agent that identifies your app/contact
    # You can customize this later.
    ua = "zipwx (Unraid) contact: you@example.com"
    return {"User-Agent": ua, "Accept": "application/geo+json"}

def get_nearby_stations(lat: float, lon: float, limit: int = 10) -> list[dict]:
    url = f"{NWS_BASE}/points/{lat},{lon}/stations"
    r = requests.get(url, headers=_headers(), timeout=20)
    r.raise_for_status()
    data = r.json()
    features = data.get("features", [])[:limit]
    out = []
    for f in features:
        props = f.get("properties", {})
        coords = f.get("geometry", {}).get("coordinates", [None, None])
        if coords and len(coords) == 2 and coords[0] is not None and coords[1] is not None:
            st_lon, st_lat = float(coords[0]), float(coords[1])
        else:
            continue

        station_id = props.get("stationIdentifier")
        if not station_id:
            # Fallbacks
            station_id = props.get("id") or props.get("@id", "").split("/")[-1]

        out.append({
            "station_id": station_id,
            "name": props.get("name"),
            "lat": st_lat,
            "lon": st_lon,
            "elevation_m": (props.get("elevation") or {}).get("value"),
            "metadata_json": json.dumps(props) if props else None
        })
    return out

def get_latest_observation(station_id: str) -> dict | None:
    url = f"{NWS_BASE}/stations/{station_id}/observations/latest"
    r = requests.get(url, headers=_headers(), timeout=20)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    data = r.json()
    props = data.get("properties", {})
    observed = props.get("timestamp")
    if not observed:
        return None
    observed_at = datetime.fromisoformat(observed.replace("Z", "+00:00"))

    def val(path):
        obj = props.get(path)
        if isinstance(obj, dict):
            return obj.get("value")
        return None

    return {
        "station_id": station_id,
        "observed_at": observed_at,
        "temp_c": val("temperature"),
        "dewpoint_c": val("dewpoint"),
        "wind_mps": val("windSpeed"),
        "wind_gust_mps": val("windGust"),
        "pressure_hpa": val("barometricPressure"),
        "precip_mm": val("precipitationLastHour"),
        "humidity_pct": val("relativeHumidity"),
        "raw_json": json.dumps(props) if props else None,
        "wind_dir_deg": val("windDirection"),
        "condition_text": props.get("textDescription"),
        "condition_icon": props.get("icon"),
    }
