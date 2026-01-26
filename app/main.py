import os
from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.db import get_db
from app.models import Base, ZipLocation, Station, ZipStationMap, Observation
from app.zipgeo import zip_to_geo
from app.nws import get_nearby_stations, haversine_km, get_latest_observation

app = FastAPI(title="zipwx")

def get_zip_list() -> list[str]:
    raw = os.getenv("ZIP_CODES", "")
    return [z.strip() for z in raw.split(",") if z.strip()]

@app.get("/health")
def health():
    return {"ok": True}

@app.post("/admin/init")
def init_db(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    return {"ok": True}

@app.post("/admin/discover")
def discover(db: Session = Depends(get_db)):
    zips = get_zip_list()
    if not zips:
        return {"ok": False, "error": "ZIP_CODES is empty"}

    stations_per_zip = int(os.getenv("STATIONS_PER_ZIP", "3"))

    zip_locations_created = 0
    mappings_created = 0

    for z in zips:
        lat, lon, city, state = zip_to_geo(z)

        existing = db.get(ZipLocation, z)
        if not existing:
            db.add(ZipLocation(zip=z, lat=lat, lon=lon, city=city, state=state))
            zip_locations_created += 1
            db.flush()
        else:
            existing.lat = lat
            existing.lon = lon
            existing.city = city
            existing.state = state

        nearby = get_nearby_stations(lat, lon, limit=max(10, stations_per_zip * 3))

        # Compute distance and take best N
        scored = []
        for st in nearby:
            dist = haversine_km(lat, lon, st["lat"], st["lon"])
            st["distance_km"] = dist
            scored.append(st)

        scored.sort(key=lambda x: x["distance_km"])
        chosen = scored[:stations_per_zip]

        for idx, st in enumerate(chosen, start=1):
            sid = st["station_id"]
            if not sid:
                continue

            srow = db.get(Station, sid)
            if not srow:
                db.add(Station(
                    station_id=sid,
                    provider="nws",
                    name=st.get("name"),
                    lat=st["lat"],
                    lon=st["lon"],
                    elevation_m=st.get("elevation_m"),
                    metadata_json=st.get("metadata_json"),
                ))
                db.flush()

            # Upsert mapping
            q = db.execute(select(ZipStationMap).where(ZipStationMap.zip == z, ZipStationMap.station_id == sid))
            m = q.scalar_one_or_none()
            if m:
                m.rank = idx
                m.distance_km = float(st["distance_km"])
                m.active = True
            else:
                db.add(ZipStationMap(zip=z, station_id=sid, rank=idx, distance_km=float(st["distance_km"]), active=True))
                mappings_created += 1

        db.commit()

    return {"ok": True, "zip_locations_created": zip_locations_created, "mappings_created": mappings_created}

@app.post("/admin/ingest-once")
def ingest_once(db: Session = Depends(get_db)):
    # Pull latest obs for all active mapped stations
    stations = db.execute(
        select(Station.station_id)
        .join(ZipStationMap, ZipStationMap.station_id == Station.station_id)
        .where(ZipStationMap.active == True)
        .distinct()
    ).scalars().all()

    inserted = 0

    for sid in stations:
        obs = get_latest_observation(sid)
        if not obs:
            continue

        # Avoid duplicates by checking unique constraint target
        existing_id = db.execute(
            select(Observation.id).where(Observation.station_id == sid, Observation.observed_at == obs["observed_at"])
        ).scalar_one_or_none()

        if existing_id:
            # Backfill new fields on the existing row if needed
            row = db.get(Observation, existing_id)
            if row:
                row.wind_dir_deg = row.wind_dir_deg if row.wind_dir_deg is not None else obs.get("wind_dir_deg")
                row.condition_text = row.condition_text if row.condition_text else obs.get("condition_text")
                row.condition_icon = row.condition_icon if row.condition_icon else obs.get("condition_icon")
            continue

        db.add(Observation(
            provider="nws",
            station_id=sid,
            observed_at=obs["observed_at"],
            temp_c=obs.get("temp_c"),
            dewpoint_c=obs.get("dewpoint_c"),
            wind_mps=obs.get("wind_mps"),
            wind_gust_mps=obs.get("wind_gust_mps"),
            pressure_hpa=obs.get("pressure_hpa"),
            precip_mm=obs.get("precip_mm"),
            humidity_pct=obs.get("humidity_pct"),
            raw_json=obs.get("raw_json"),
            wind_dir_deg=obs.get("wind_dir_deg"),
            condition_text=obs.get("condition_text"),
            condition_icon=obs.get("condition_icon"),
        ))
        inserted += 1

    db.commit()
    return {"ok": True, "stations_checked": len(stations), "observations_inserted": inserted}
