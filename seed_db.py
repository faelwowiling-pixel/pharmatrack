"""Standalone script to initialize and re-seed the PharmaTrack SQLite database."""
from app.database import Base, SessionLocal, engine
from app.seed import seed_database


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db, force=True)
        print("Database PharmaTrack berhasil di-reset dan di-seed ulang.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
