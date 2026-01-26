import pgeocode

_nom = pgeocode.Nominatim("us")

def zip_to_latlon(zip_code: str) -> tuple[float, float]:
    z = str(zip_code).strip()
    row = _nom.query_postal_code(z)
    if row is None or row.latitude is None or row.longitude is None:
        raise ValueError(f"Could not geocode zip: {z}")
    return float(row.latitude), float(row.longitude)
