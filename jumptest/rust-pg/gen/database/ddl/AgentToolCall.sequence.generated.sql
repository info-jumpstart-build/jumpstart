CREATE SEQUENCE core.agent_tool_call_identity AS BIGINT START WITH 1000 INCREMENT BY 1;
GRANT USAGE, SELECT ON SEQUENCE core.agent_tool_call_identity TO jumptest;
