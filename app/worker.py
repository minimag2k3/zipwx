import os
import time
from sqlalchemy.orm import Session
from app.db import SessionLocal
from app.models import Base
from app.main import init_db, discover, ingest_once

def run_loop():
    interval_min = int(os.getenv("INGEST_INTERVAL_MINUTES", "5"))
    interval_sec = max(60, interval_min * 60)

    # Run a full discover on startup, then ingest every interval
    db: Session = SessionLocal()
    try:
        init_db(db)
        discover(db)
    except Exception as e:
        print(f"[worker] startup error: {e}")
    finally:
        db.close()

    while True:
        db = SessionLocal()
        try:
            ingest_once(db)
        except Exception as e:
            print(f"[worker] ingest error: {e}")
        finally:
            db.close()

        time.sleep(interval_sec)

if __name__ == "__main__":
    run_loop()
