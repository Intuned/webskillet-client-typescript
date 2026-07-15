// Root program — imported first so commands can register on it.
export { program } from "./command";

// Auth commands
import "./auth.command";
import "./auth_login.command";
import "./auth_logout.command";

// Run commands.
import "./start.command";
import "./result.command";
import "./run.command";
import "./list.command";
