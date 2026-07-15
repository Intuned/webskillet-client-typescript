import { describe, expect, test } from "vitest";
import { buildRunInput } from "../src/cli/runInput";

describe("buildRunInput", () => {
  test("passes through scalar options", async () => {
    const input = await buildRunInput("do the thing", {
      startUrl: "https://example.com",
      skilletId: "countries",
      model: "haiku",
    });

    expect(input).toEqual({
      task: "do the thing",
      startUrl: "https://example.com",
      skilletId: "countries",
      model: "haiku",
    });
  });

  test("parses inline JSON for --parameters and --output-schema", async () => {
    const input = await buildRunInput("task", {
      parameters: '{"query":"hello"}',
      outputSchema: '{"type":"object"}',
    });

    expect(input.parameters).toEqual({ query: "hello" });
    expect(input.outputSchema).toEqual({ type: "object" });
  });

  test("throws on malformed JSON", async () => {
    await expect(buildRunInput("task", { parameters: "not-json" })).rejects.toThrow(
      /--parameters must be a JSON object/
    );
  });

  test("throws when a JSON value is not an object", async () => {
    await expect(buildRunInput("task", { parameters: "[1, 2, 3]" })).rejects.toThrow(
      /--parameters must be a JSON object/
    );
  });
});
