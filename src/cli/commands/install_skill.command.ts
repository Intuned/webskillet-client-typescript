import { spawnSync } from "node:child_process";
import chalk from "chalk";
import { consola } from "consola";
import { z } from "zod";
import { cliCommandWrapper } from "../commandWrapper";
import { CLIExitError } from "../errors";
import { program } from "./command";

const SKILL_INSTALL_ARGS = ["skills@latest", "add", "Intuned/skills", "--skill", "webskillet"];

const argsSchema = z.tuple([]);
const optionsSchema = z.object({});

/**
 * Install the webskillet agent skill via the `skills` CLI.
 */
export const installSkillCommand = program
  .command("install-skill")
  .description("Install the webskillet agent skill (npx skills add Intuned/skills)")
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async () => {
      consola.info(`Running ${chalk.cyan(`npx ${SKILL_INSTALL_ARGS.join(" ")}`)}`);

      const result = spawnSync("npx", SKILL_INSTALL_ARGS, {
        stdio: "inherit",
        // npx is a .cmd shim on Windows and needs a shell to resolve.
        shell: process.platform === "win32",
      });

      if (result.error) {
        throw result.error;
      }
      if (result.status !== 0) {
        throw new CLIExitError(result.status ?? 1);
      }

      consola.success("webskillet skill installed.");
    })
  );
