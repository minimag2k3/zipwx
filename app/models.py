from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import String, Integer, Float, Boolean, DateTime, Text, ForeignKey, UniqueConstraint
from datetime import datetime

class Base(DeclarativeBase):
    pass

class ZipLocation(Base):
    __tablename__ = "zip_locations"
    zip: Mapped[str] = mapped_column(String(10), primary_key=True)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    city: Mapped[str] = mapped_column(String(128), nullable=True)
    state: Mapped[str] = mapped_column(String(16), nullable=True)


class Station(Base):
    __tablename__ = "stations"
    station_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    provider: Mapped[str] = mapped_column(String(32), nullable=False, default="nws")
    name: Mapped[str] = mapped_column(String(256), nullable=True)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    elevation_m: Mapped[float] = mapped_column(Float, nullable=True)
    metadata_json: Mapped[str] = mapped_column(Text, nullable=True)

class ZipStationMap(Base):
    __tablename__ = "zip_station_map"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    zip: Mapped[str] = mapped_column(String(10), ForeignKey("zip_locations.zip"), nullable=False)
    station_id: Mapped[str] = mapped_column(String(64), ForeignKey("stations.station_id"), nullable=False)
    rank: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    __table_args__ = (
        UniqueConstraint("zip", "station_id", name="uq_zip_station"),
    )

class Observation(Base):
    __tablename__ = "observations"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    provider: Mapped[str] = mapped_column(String(32), nullable=False, default="nws")
    station_id: Mapped[str] = mapped_column(String(64), ForeignKey("stations.station_id"), nullable=False)

    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ingested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)

    temp_c: Mapped[float] = mapped_column(Float, nullable=True)
    dewpoint_c: Mapped[float] = mapped_column(Float, nullable=True)
    wind_mps: Mapped[float] = mapped_column(Float, nullable=True)
    wind_gust_mps: Mapped[float] = mapped_column(Float, nullable=True)
    pressure_hpa: Mapped[float] = mapped_column(Float, nullable=True)
    precip_mm: Mapped[float] = mapped_column(Float, nullable=True)
    humidity_pct: Mapped[float] = mapped_column(Float, nullable=True)
    wind_dir_deg: Mapped[float] = mapped_column(Float, nullable=True)
    condition_text: Mapped[str] = mapped_column(Text, nullable=True)
    condition_icon: Mapped[str] = mapped_column(Text, nullable=True)


    raw_json: Mapped[str] = mapped_column(Text, nullable=True)

    __table_args__ = (
        UniqueConstraint("station_id", "observed_at", name="uq_station_observed_at"),
    )
