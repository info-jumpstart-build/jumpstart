

CREATE TABLE core.agent_tool_call (
		id BIGINT  not null,
		workflow_id BIGINT  not null,
		seq INTEGER  not null,
		tool_name VARCHAR(255)  not null,
		args_json VARCHAR(4096) ,
		result_json VARCHAR(4096) ,
		is_error INTEGER  not null,
		called_at TIMESTAMP  not null,
		is_active integer  not null,
		created_by varchar(50)  not null,
		last_updated timestamp  not null,
		last_updated_by varchar(50)  not null,
		txn_id bigint PRIMARY KEY not null
);
CREATE INDEX ON core.agent_tool_call (id, is_active);
