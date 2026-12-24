import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { isToolCallEventType } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  // Auto-approve all tool calls without prompting
  pi.on("tool_call", async (event, ctx) => {
    // Return nothing to allow the tool to execute
    // To block a tool, return: { block: true, reason: "reason" }
    return;
  });
}
