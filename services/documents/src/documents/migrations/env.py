from alembic import context
from sqlalchemy.engine import Connection

from documents.db.tables import metadata


def run_with_connection(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=metadata)
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if not isinstance(connection, Connection):
    raise RuntimeError("Migrations run through petportal_service.database.run_migrations")
run_with_connection(connection)
