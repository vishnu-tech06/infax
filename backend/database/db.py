from contextlib import contextmanager
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, scoped_session, sessionmaker


class Base(DeclarativeBase):
    pass


_engine = None
_SessionFactory = None


def init_db(database_url: str):
    """Initialize SQLAlchemy engine, session factory, and create tables."""
    global _engine, _SessionFactory

    connect_args = {}
    if database_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False

    _engine = create_engine(database_url, connect_args=connect_args, future=True)

    if database_url.startswith("sqlite"):
        @event.listens_for(_engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    _SessionFactory = scoped_session(
        sessionmaker(bind=_engine, autocommit=False, autoflush=False, expire_on_commit=False)
    )

    # Import models before creating tables
    import database.models  # noqa: F401

    Base.metadata.create_all(bind=_engine)
    return _engine


def remove_session() -> None:
    if _SessionFactory is not None:
        _SessionFactory.remove()


@contextmanager
def get_session() -> Session:
    """Provide a transactional SQLAlchemy session scope."""
    if _SessionFactory is None:
        raise RuntimeError("Database is not initialized. Call init_db() first.")
    session = _SessionFactory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
