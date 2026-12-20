
import uuid
from sqlalchemy import Column, String, DateTime
from datetime import datetime, timezone
from backend.app.database import Base


class IncidentDB(Base):
    __tablename__ = "incidents"

    event_id = Column(
        String,
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )

    incident_id = Column(String, nullable=False, index=True)
    service = Column(String, nullable=False)
    event = Column(String, nullable=False)
    severity = Column(String, nullable=False)
    message = Column(String, nullable=False)

    timestamp = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
