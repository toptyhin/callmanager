"""Initial migration

Revision ID: 001_initial
Revises:
Create Date: 2025-02-12

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # users
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("password_hash", sa.String(length=255), nullable=True),
        sa.Column("role", sa.Enum("admin", "manager", "operator", name="userrole"), nullable=True),
        sa.Column("avatar", sa.String(length=255), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    op.create_index(op.f("ix_users_is_active"), "users", ["is_active"], unique=False)

    # refresh_tokens
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("user_agent", sa.String(length=255), nullable=True),
        sa.Column("ip_address", sa.String(length=45), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_refresh_tokens_token_hash"), "refresh_tokens", ["token_hash"], unique=True)
    op.create_index(op.f("ix_refresh_tokens_user_id"), "refresh_tokens", ["user_id"], unique=False)

    # contacts
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("first_name", sa.String(length=100), nullable=True),
        sa.Column("last_name", sa.String(length=100), nullable=True),
        sa.Column("middle_name", sa.String(length=100), nullable=True),
        sa.Column("company", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("phone_formatted", sa.String(length=30), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("site", sa.String(length=255), nullable=True),
        sa.Column("inn", sa.String(length=12), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("region", sa.String(length=100), nullable=True),
        sa.Column("role", sa.String(length=100), nullable=True),
        sa.Column("time", sa.String(length=50), nullable=True),
        sa.Column(
            "stage",
            sa.Enum(
                "order", "kp_sent", "lpr_found", "callback", "bad_number", "reject", "client", "new_lead",
                name="contactstage",
            ),
            nullable=True,
        ),
        sa.Column("responsible_id", sa.Integer(), nullable=True),
        sa.Column("last_call_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("comment", sa.Text(), nullable=True),
        sa.Column("urgent", sa.Boolean(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["responsible_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_contact_phone_inn", "contacts", ["phone", "inn"], unique=False)
    op.create_index(op.f("ix_contacts_inn"), "contacts", ["inn"], unique=False)
    op.create_index(op.f("ix_contacts_phone"), "contacts", ["phone"], unique=False)
    op.create_index(op.f("ix_contacts_responsible_id"), "contacts", ["responsible_id"], unique=False)
    op.create_index(op.f("ix_contacts_stage"), "contacts", ["stage"], unique=False)
    op.create_index(op.f("ix_contacts_urgent"), "contacts", ["urgent"], unique=False)
    op.create_index(op.f("ix_contacts_last_call_at"), "contacts", ["last_call_at"], unique=False)

    # contact_tags
    op.create_table(
        "contact_tags",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("contact_id", sa.Integer(), nullable=False),
        sa.Column("tag", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.ForeignKeyConstraint(["contact_id"], ["contacts.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_contact_tags_contact_id"), "contact_tags", ["contact_id"], unique=False)
    op.create_index(op.f("ix_contact_tags_tag"), "contact_tags", ["tag"], unique=False)
    op.create_index("uq_contact_tag", "contact_tags", ["contact_id", "tag"], unique=True)

    # call_pipeline_stages
    op.create_table(
        "call_pipeline_stages",
        sa.Column("code", sa.String(length=50), nullable=False),
        sa.Column("label", sa.String(length=100), nullable=False),
        sa.Column("dot_color", sa.String(length=20), nullable=True),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=True),
        sa.PrimaryKeyConstraint("code"),
    )

    # call_script_steps
    op.create_table(
        "call_script_steps",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("text", sa.String(), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )

    # calls
    op.create_table(
        "calls",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("contact_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("in_progress", "completed", "cancelled", name="callstatus"),
            nullable=True,
        ),
        sa.Column(
            "outcome",
            sa.Enum("success", "no_answer", "busy", "rejected", "wrong_number", name="calloutcome"),
            nullable=True,
        ),
        sa.Column("result_comment", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["contact_id"], ["contacts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_calls_contact_id"), "calls", ["contact_id"], unique=False)
    op.create_index(op.f("ix_calls_user_id"), "calls", ["user_id"], unique=False)

    # call_checklist
    op.create_table(
        "call_checklist",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("call_id", sa.Integer(), nullable=False),
        sa.Column("script_step_id", sa.Integer(), nullable=False),
        sa.Column("is_checked", sa.Boolean(), nullable=True),
        sa.Column("checked_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["call_id"], ["calls.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["script_step_id"], ["call_script_steps.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_call_checklist_call_id"), "call_checklist", ["call_id"], unique=False)
    op.create_index(op.f("ix_call_checklist_script_step_id"), "call_checklist", ["script_step_id"], unique=False)
    op.create_index("uq_call_step", "call_checklist", ["call_id", "script_step_id"], unique=True)

    # audit_logs
    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("entity_type", sa.String(length=50), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=False),
        sa.Column("action", sa.String(length=20), nullable=False),
        sa.Column("changes", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_audit_logs_entity_type"), "audit_logs", ["entity_type"], unique=False)
    op.create_index(op.f("ix_audit_logs_entity_id"), "audit_logs", ["entity_id"], unique=False)
    op.create_index(op.f("ix_audit_logs_created_at"), "audit_logs", ["created_at"], unique=False)
    op.create_index("ix_audit_entity", "audit_logs", ["entity_type", "entity_id"], unique=False)

    # user_daily_metrics
    op.create_table(
        "user_daily_metrics",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("calls_count", sa.Integer(), nullable=True),
        sa.Column("successful_results", sa.Integer(), nullable=True),
        sa.Column("talk_time_minutes", sa.Integer(), nullable=True),
        sa.Column("conversion_percent", sa.Integer(), nullable=True),
        sa.Column("kpi_percent", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_user_daily_metrics_date"), "user_daily_metrics", ["date"], unique=False)
    op.create_index(op.f("ix_user_daily_metrics_user_id"), "user_daily_metrics", ["user_id"], unique=False)
    op.create_index("uq_user_date_metric", "user_daily_metrics", ["user_id", "date"], unique=True)

    # timeline_events
    op.create_table(
        "timeline_events",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("contact_id", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(length=20), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("text", sa.Text(), nullable=True),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("entity_type", sa.String(length=50), nullable=True),
        sa.Column("entity_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["contact_id"], ["contacts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_timeline_events_contact_id"), "timeline_events", ["contact_id"], unique=False)
    op.create_index(op.f("ix_timeline_events_type"), "timeline_events", ["type"], unique=False)
    op.create_index(op.f("ix_timeline_events_created_at"), "timeline_events", ["created_at"], unique=False)
    op.create_index("ix_timeline_contact_created", "timeline_events", ["contact_id", "created_at"], unique=False)

    # tasks
    op.create_table(
        "tasks",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("contact_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("time", sa.Time(), nullable=True),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("done", sa.Boolean(), nullable=True),
        sa.Column("urgent", sa.Boolean(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.ForeignKeyConstraint(["contact_id"], ["contacts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_tasks_contact_id"), "tasks", ["contact_id"], unique=False)
    op.create_index(op.f("ix_tasks_date"), "tasks", ["date"], unique=False)
    op.create_index(op.f("ix_tasks_done"), "tasks", ["done"], unique=False)
    op.create_index(op.f("ix_tasks_urgent"), "tasks", ["urgent"], unique=False)
    op.create_index("ix_task_contact_done_date", "tasks", ["contact_id", "done", "date"], unique=False)


def downgrade() -> None:
    # tasks
    op.drop_index("ix_task_contact_done_date", table_name="tasks")
    op.drop_index(op.f("ix_tasks_urgent"), table_name="tasks")
    op.drop_index(op.f("ix_tasks_done"), table_name="tasks")
    op.drop_index(op.f("ix_tasks_date"), table_name="tasks")
    op.drop_index(op.f("ix_tasks_contact_id"), table_name="tasks")
    op.drop_table("tasks")

    # timeline_events
    op.drop_index("ix_timeline_contact_created", table_name="timeline_events")
    op.drop_index(op.f("ix_timeline_events_created_at"), table_name="timeline_events")
    op.drop_index(op.f("ix_timeline_events_type"), table_name="timeline_events")
    op.drop_index(op.f("ix_timeline_events_contact_id"), table_name="timeline_events")
    op.drop_table("timeline_events")

    # user_daily_metrics
    op.drop_index("uq_user_date_metric", table_name="user_daily_metrics")
    op.drop_index(op.f("ix_user_daily_metrics_user_id"), table_name="user_daily_metrics")
    op.drop_index(op.f("ix_user_daily_metrics_date"), table_name="user_daily_metrics")
    op.drop_table("user_daily_metrics")

    # audit_logs
    op.drop_index("ix_audit_entity", table_name="audit_logs")
    op.drop_index(op.f("ix_audit_logs_created_at"), table_name="audit_logs")
    op.drop_index(op.f("ix_audit_logs_entity_id"), table_name="audit_logs")
    op.drop_index(op.f("ix_audit_logs_entity_type"), table_name="audit_logs")
    op.drop_table("audit_logs")

    # call_checklist
    op.drop_index("uq_call_step", table_name="call_checklist")
    op.drop_index(op.f("ix_call_checklist_script_step_id"), table_name="call_checklist")
    op.drop_index(op.f("ix_call_checklist_call_id"), table_name="call_checklist")
    op.drop_table("call_checklist")

    # calls
    op.drop_index(op.f("ix_calls_user_id"), table_name="calls")
    op.drop_index(op.f("ix_calls_contact_id"), table_name="calls")
    op.drop_table("calls")

    # call_script_steps
    op.drop_table("call_script_steps")

    # call_pipeline_stages
    op.drop_table("call_pipeline_stages")

    # contact_tags
    op.drop_index("uq_contact_tag", table_name="contact_tags")
    op.drop_index(op.f("ix_contact_tags_tag"), table_name="contact_tags")
    op.drop_index(op.f("ix_contact_tags_contact_id"), table_name="contact_tags")
    op.drop_table("contact_tags")

    # contacts
    op.drop_index(op.f("ix_contacts_last_call_at"), table_name="contacts")
    op.drop_index(op.f("ix_contacts_urgent"), table_name="contacts")
    op.drop_index(op.f("ix_contacts_stage"), table_name="contacts")
    op.drop_index(op.f("ix_contacts_responsible_id"), table_name="contacts")
    op.drop_index(op.f("ix_contacts_phone"), table_name="contacts")
    op.drop_index(op.f("ix_contacts_inn"), table_name="contacts")
    op.drop_index("ix_contact_phone_inn", table_name="contacts")
    op.drop_table("contacts")

    # refresh_tokens
    op.drop_index(op.f("ix_refresh_tokens_user_id"), table_name="refresh_tokens")
    op.drop_index(op.f("ix_refresh_tokens_token_hash"), table_name="refresh_tokens")
    op.drop_table("refresh_tokens")

    # users
    op.drop_index(op.f("ix_users_is_active"), table_name="users")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")

    # Drop enums
    op.execute("DROP TYPE IF EXISTS calloutcome")
    op.execute("DROP TYPE IF EXISTS callstatus")
    op.execute("DROP TYPE IF EXISTS contactstage")
    op.execute("DROP TYPE IF EXISTS userrole")
