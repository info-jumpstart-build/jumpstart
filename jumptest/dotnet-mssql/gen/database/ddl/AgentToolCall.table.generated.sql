
SET NOCOUNT ON;
SET ANSI_WARNINGS OFF;
SET ANSI_PADDING OFF;
SET QUOTED_IDENTIFIER OFF;

USE [jumptest];
GO
create table core.agent_tool_call (
		id BIGINT  not null,
		workflow_id BIGINT  not null,
		seq INT  not null,
		tool_name VARCHAR(255)  not null,
		args_json VARCHAR(4096) ,
		result_json VARCHAR(4096) ,
		is_error INT  not null,
		called_at DATETIME2  not null,
		is_active INT  not null,
		created_by VARCHAR(50)  not null,
		last_updated DATETIME2  not null,
		last_updated_by VARCHAR(50)  not null,
		txn_id BIGINT PRIMARY KEY not null
);
CREATE INDEX IX_core_agent_tool_call_id_is_active ON core.agent_tool_call (id, is_active);
