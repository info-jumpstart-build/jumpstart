-- =====================================
-- Generate SELECT queries for all objects
-- =====================================


-- =====================================
-- Query for AgentToolCall (core.agent_tool_call)
-- =====================================


INSERT INTO core.sql (id, txn_id, name, sql_text, description, created_by, last_updated, last_updated_by, is_active, data_source_id)
SELECT n, n,
    'core.agent_tool_call-select',
    'SELECT
        core.agent_tool_call.id,
            agent_tool_call.workflow_id,
            agent_tool_call.seq,
            agent_tool_call.tool_name,
            agent_tool_call.args_json,
            agent_tool_call.result_json,
            agent_tool_call.is_error,
            agent_tool_call.called_at,
            agent_tool_call.is_active,
            agent_tool_call.created_by,
            agent_tool_call.last_updated,
            agent_tool_call.last_updated_by,
            agent_tool_call.txn_id,
            workflow.parent_id AS workflow_parent_id,
            workflow.name AS workflow_name
    FROM core.agent_tool_call
        LEFT JOIN core.workflow workflow ON agent_tool_call.workflow_id = workflow.id AND workflow.is_active = 1
    WHERE core.agent_tool_call.is_active = 1
    ORDER BY core.agent_tool_call.id;',
    'Select all AgentToolCall records with related Workflow information',
    CURRENT_USER,
    NOW(),
    CURRENT_USER,
    1,
    (SELECT id FROM core.data_source WHERE name = 'default' AND is_active = 1)
FROM (SELECT nextval('core.sql_identity') n) t;

INSERT INTO core.sql (id, txn_id, name, sql_text, description, created_by, last_updated, last_updated_by, is_active, data_source_id)
SELECT n, n,
    'core.agent_tool_call-get',
    'SELECT
        core.agent_tool_call.id,
            agent_tool_call.workflow_id,
            agent_tool_call.seq,
            agent_tool_call.tool_name,
            agent_tool_call.args_json,
            agent_tool_call.result_json,
            agent_tool_call.is_error,
            agent_tool_call.called_at,
            agent_tool_call.is_active,
            agent_tool_call.created_by,
            agent_tool_call.last_updated,
            agent_tool_call.last_updated_by,
            agent_tool_call.txn_id,
            workflow.parent_id AS workflow_parent_id,
            workflow.name AS workflow_name
    FROM core.agent_tool_call
        LEFT JOIN core.workflow workflow ON agent_tool_call.workflow_id = workflow.id AND workflow.is_active = 1
    WHERE core.agent_tool_call.id = ^(id) AND core.agent_tool_call.is_active = 1;',
    'Select single AgentToolCall record by ID with related Workflow information',
    CURRENT_USER,
    NOW(),
    CURRENT_USER,
    1,
    (SELECT id FROM core.data_source WHERE name = 'default' AND is_active = 1)
FROM (SELECT nextval('core.sql_identity') n) t;

INSERT INTO core.sql (id, txn_id, name, sql_text, description, created_by, last_updated, last_updated_by, is_active, data_source_id)
SELECT n, n,
    'core.agent_tool_call-get-by-rwk',
    'SELECT
        core.agent_tool_call.id,
            agent_tool_call.workflow_id,
            agent_tool_call.seq,
            agent_tool_call.tool_name,
            agent_tool_call.args_json,
            agent_tool_call.result_json,
            agent_tool_call.is_error,
            agent_tool_call.called_at,
            agent_tool_call.is_active,
            agent_tool_call.created_by,
            agent_tool_call.last_updated,
            agent_tool_call.last_updated_by,
            agent_tool_call.txn_id,
            workflow.parent_id AS workflow_parent_id,
            workflow.name AS workflow_name
    FROM core.agent_tool_call
        LEFT JOIN core.workflow workflow ON agent_tool_call.workflow_id = workflow.id AND workflow.is_active = 1
    WHERE agent_tool_call.tool_name = ^(tool_name) AND core.agent_tool_call.is_active = 1;',
    'Select single AgentToolCall record by RWK columns with related Workflow information',
    CURRENT_USER,
    NOW(),
    CURRENT_USER,
    1,
    (SELECT id FROM core.data_source WHERE name = 'default' AND is_active = 1)
FROM (SELECT nextval('core.sql_identity') n) t;

INSERT INTO core.sql (id, txn_id, name, sql_text, description, created_by, last_updated, last_updated_by, is_active, data_source_id)
SELECT n, n,
    'core.agent_tool_call-get-history',
    'SELECT
        core.agent_tool_call.id,
            agent_tool_call.workflow_id,
            agent_tool_call.seq,
            agent_tool_call.tool_name,
            agent_tool_call.args_json,
            agent_tool_call.result_json,
            agent_tool_call.is_error,
            agent_tool_call.called_at,
            agent_tool_call.is_active,
            agent_tool_call.created_by,
            agent_tool_call.last_updated,
            agent_tool_call.last_updated_by,
            agent_tool_call.txn_id
    FROM core.agent_tool_call
    WHERE core.agent_tool_call.id = ^(id)
    ORDER BY core.agent_tool_call.txn_id DESC;',
    'Select all history records for AgentToolCall by id, ordered newest first',
    CURRENT_USER,
    NOW(),
    CURRENT_USER,
    1,
    (SELECT id FROM core.data_source WHERE name = 'default' AND is_active = 1)
FROM (SELECT nextval('core.sql_identity') n) t;


        