from alembic import context
from sqlalchemy.engine import Connection

connection = context.config.attributes.get("connection")
if not isinstance(connection, Connection):
    raise RuntimeError("Migrations run through petportal_service.database.run_migrations")
context.configure(connection=connection)
with context.begin_transaction():
    context.run_migrations()
