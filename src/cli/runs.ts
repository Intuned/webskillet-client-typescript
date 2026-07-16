import chalk from "chalk";
import { type Run } from "../lib/contract";
import { displaySectionHeader } from "./display";
import { formatDate, formatJSON } from "./formatting";

export function getRunStatusColor(status: string): typeof chalk.green {
  switch (status) {
    case "completed":
      return chalk.green;
    case "started":
    case "pending":
      return chalk.yellow;
    case "canceled":
      return chalk.gray;
    default:
      return chalk.white;
  }
}

export function formatRunError(error: unknown): string {
  if (!error) {
    return "Run failed.";
  }
  if (typeof error === "string") {
    return error;
  }
  if (typeof error === "object" && error !== null) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }
  return JSON.stringify(error, null, 2);
}

/** Print a run and its result. */
export function displayRun(result: Run): void {
  const statusColor = getRunStatusColor(result.status);

  console.log();
  displaySectionHeader("Run result");
  console.log();
  console.log(`${chalk.dim("Run ID:")}    ${chalk.cyan(result.id)}`);
  if (result.title !== undefined) {
    console.log(`${chalk.dim("Title:")}     ${result.title}`);
  }
  if (result.model !== undefined) {
    console.log(`${chalk.dim("Model:")}     ${result.model}`);
  }
  console.log(`${chalk.dim("Status:")}    ${statusColor(result.status)}`);
  console.log(`${chalk.dim("Created:")}   ${formatDate(result.createdAt)}`);

  if (result.status !== "pending") {
    console.log(`${chalk.dim("Started:")}   ${formatDate(result.startedAt)}`);
  }
  if (result.status === "completed" || result.status === "canceled") {
    console.log(`${chalk.dim("Completed:")} ${formatDate(result.completedAt)}`);
  }

  if (result.status === "pending" || result.status === "started") {
    displayInput(result.input);
    console.log();
    console.log(chalk.yellow("The run is still in progress."));
    return;
  }

  if (result.status === "canceled") {
    displayInput(result.input);
    console.log();
    console.log(chalk.gray("The run was canceled."));
    return;
  }

  console.log(`${chalk.dim("Outcome:")}   ${formatOutcome(result.outcome)}`);
  displayCost(result.cost);
  displayInput(result.input);

  if (result.skillet !== undefined) {
    console.log();
    console.log(chalk.dim("Skillet:"));
    console.log(formatJSON(result.skillet, 20));
  }

  if (result.outcome === "failed") {
    console.log();
    console.log(chalk.dim("Error:"));
    console.log(chalk.red(formatRunError(result.error)));
    return;
  }

  if (result.result === undefined || result.result === null) {
    console.log();
    console.log(chalk.dim("No result returned."));
    return;
  }

  console.log();
  console.log(chalk.dim("Result:"));
  console.log(formatJSON(result.result, 80));
}

function displayInput(input: Run["input"]): void {
  if (input === undefined) {
    return;
  }
  console.log();
  console.log(chalk.dim("Input:"));
  console.log(formatJSON(input, 20));
}

function formatOutcome(outcome: "success" | "failed"): string {
  return outcome === "success" ? chalk.green(outcome) : chalk.red(outcome);
}

function displayCost(cost: unknown): void {
  if (!cost || typeof cost !== "object") {
    return;
  }

  const typed = cost as { aiUsd?: unknown; compute?: { unit?: unknown; amount?: unknown } };
  const lines: string[] = [];

  if (typeof typed.aiUsd === "number") {
    lines.push(`AI $${typed.aiUsd.toFixed(2)}`);
  }
  if (
    typed.compute &&
    typeof typed.compute.amount === "number" &&
    typeof typed.compute.unit === "string"
  ) {
    lines.push(`compute ${typed.compute.amount} ${typed.compute.unit}`);
  }

  if (lines.length > 0) {
    console.log(`${chalk.dim("Cost:")}      ${lines.join(", ")}`);
  }
}
