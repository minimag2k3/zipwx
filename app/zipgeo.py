import pgeocode

_nom = pgeocode.Nominatim("us")

def zip_to_geo(zip_code: str) -> tuple[float, float, str, str]:
    z = str(zip_code).strip()
    row = _nom.query_postal_code(z)
    if row is None or row.latitude is None or row.longitude is None:
        raise ValueError(f"Could not geocode zip: {z}")

    city = (row.place_name or "").strip()
    state = (row.state_code or "").strip()

    return float(row.latitude), float(row.longitude), city, state
