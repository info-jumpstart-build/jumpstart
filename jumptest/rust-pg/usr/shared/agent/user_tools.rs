// Hand-written custom agent tools, spliced into toolkit.generated.rs via
// `include!` -- add your own `ToolDef`s here alongside the generated
// list_/get_/create_/update_/delete_ tools for each domain object. This file
// is created once (FORCE=FALSE) and never overwritten by regeneration, so
// it's safe to edit.
//
// `user_tool_defs()` is appended to the generated tool catalog every caller
// (the chat sidebar, an autonomous agent) sees; `user_call_tool(name, args)`
// is tried whenever a call doesn't match a generated tool name. Both run in
// the caller's own thread, same as every generated tool -- see
// toolkit.generated.rs's module doc comment for what that means for identity.
//
// Example:
//
// fn user_tool_defs() -> Vec<ToolDef> {
//     vec![ToolDef {
//         name: "ping".into(),
//         description: "Health check -- always returns \"pong\".".into(),
//         input_schema: json!({ "type": "object", "properties": {} }),
//     }]
// }
//
// fn user_call_tool(name: &str, _args: Value) -> Option<Result<Value, String>> {
//     match name {
//         "ping" => Some(Ok(json!("pong"))),
//         _ => None,
//     }
// }

fn user_tool_defs() -> Vec<ToolDef> {
    Vec::new()
}

fn user_call_tool(_name: &str, _args: Value) -> Option<Result<Value, String>> {
    None
}
