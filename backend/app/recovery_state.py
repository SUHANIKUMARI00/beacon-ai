
from enum import Enum


class RecoveryStatus(str, Enum):

    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    NEEDS_INVESTIGATION = "NEEDS_INVESTIGATION"


def update_recovery_status(current_status, new_status):

    allowed_transitions = {
        "PENDING": ["APPROVED", "REJECTED", "NEEDS_INVESTIGATION"],
        "APPROVED": ["RUNNING"],
        "RUNNING": ["COMPLETED", "FAILED"],
        "FAILED": ["RUNNING"],
        "REJECTED": [],
        "COMPLETED": [],
        "NEEDS_INVESTIGATION": []
    }

    # Correctly handle both Enum objects and strings
    current = (
        current_status.value
        if isinstance(current_status, RecoveryStatus)
        else str(current_status).upper()
    )

    new = (
        new_status.value
        if isinstance(new_status, RecoveryStatus)
        else str(new_status).upper()
    )

    if new not in allowed_transitions.get(current, []):

        raise ValueError(
            f"Invalid recovery transition: {current} -> {new}"
        )

    return RecoveryStatus(new)
