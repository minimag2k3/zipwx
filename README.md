# zipwx

Zip-code based weather station aggregation (NWS) with Postgres/Timescale + Grafana.

## Environment variables
- DATABASE_URL=postgresql://zipwx:password@zipwx-db:5432/zipwx
- ZIP_CODES=08043,19103
- STATIONS_PER_ZIP=3
- INGEST_INTERVAL_MINUTES=5

## API endpoints
- GET /health
- POST /admin/init
- POST /admin/discover
- POST /admin/ingest-once
