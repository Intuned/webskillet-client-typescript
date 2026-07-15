/**
 * Process-wide CLI output state, set by the command wrapper from parsed flags.
 */
class CLIGlobals {
  private _quiet = false;
  private _json: string | boolean = false;
  private _jsonOutput: unknown = undefined;

  set quiet(value: boolean) {
    this._quiet = value;
  }
  get quiet(): boolean {
    return this._quiet;
  }

  /** `false` → not requested, `true` → stdout, string → write to that file. */
  set json(value: string | boolean) {
    this._json = value;
  }
  get json(): string | boolean {
    return this._json;
  }

  set jsonOutput(value: unknown) {
    this._jsonOutput = value;
  }
  get jsonOutput(): unknown {
    return this._jsonOutput;
  }
}

export const globals = new CLIGlobals();
