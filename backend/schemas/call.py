from datetime import datetime
from typing import List, Optional
from backend.models.call import CallStatus, CallOutcome
from pydantic import BaseModel

class ChecklistItem(BaseModel):
    script_step_id: int
    is_checked: bool

class CallStart(BaseModel):
    contact_id: int

class CallUpdate(BaseModel):
    checklist: List[ChecklistItem]
    result_comment: Optional[str] = None

class CallFinish(BaseModel):
    outcome: CallOutcome
    result_comment: Optional[str] = None

class CallResponse(BaseModel):
    id: int
    contact_id: int
    user_id: int
    started_at: datetime
    finished_at: Optional[datetime]
    status: CallStatus
    outcome: Optional[CallOutcome]
    result_comment: Optional[str]

    class Config:
        from_attributes = True